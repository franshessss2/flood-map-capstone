package com.ppfm.floodmap.operator

import android.util.Patterns
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import java.net.UnknownHostException
import java.util.UUID
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLException

internal enum class LiveMode(val wireValue: String) {
    MAINTENANCE("maintenance"),
    DEPLOYED("deployed"),
}

internal class OperatorSession internal constructor(internal var accessToken: String)

internal data class MfaFactor(internal val id: String, internal val label: String)

internal data class MfaEnrollment(
    internal val factor: MfaFactor,
    internal val secret: String,
    internal val uri: String,
)

internal class OperatorSignInResult(
    internal val session: OperatorSession,
    internal val factors: List<MfaFactor>,
    internal val enrollment: MfaEnrollment? = null,
)

internal open class OperatorClientException(message: String) : Exception(message)

internal class SessionExpiredException : OperatorClientException("Your operator session expired. Sign in again.")

internal class MfaEnrollmentException : OperatorClientException(
    "Authenticator setup could not be started. Ask the project administrator to check MFA enrollment.",
)

internal class MfaCodeException : OperatorClientException("That authenticator code was not accepted. Check the code and try again.")

private class ResponseTooLargeException : IOException()

/**
 * Small HTTPS client for the private control contract.
 *
 * The publishable Supabase key is public client configuration. Access and MFA tokens exist only
 * in memory after sign-in; deployment credentials are never part of this class or the APK.
 */
internal class OperatorClient {
    private companion object {
        // Supabase MFA enrollment includes an inline QR-code SVG that can exceed the
        // small limit used by the other JSON responses. Keep a bound, but do not turn
        // a successful enrollment into a misleading connection error.
        const val MAX_RESPONSE_BYTES = 128 * 1024
        const val MAX_ENROLLMENT_RESPONSE_BYTES = 1024 * 1024
    }

    private val supabaseUrl = BuildConfig.SUPABASE_URL.trimEnd('/')
    private val authUrl = URL("$supabaseUrl/auth/v1/token?grant_type=password")
    private val authUserUrl = URL("$supabaseUrl/auth/v1/user")
    private val authFactorsUrl = URL("$supabaseUrl/auth/v1/factors")
    private val operatorUrl = URL(BuildConfig.OPERATOR_FUNCTION_URL)
    private val uuidPattern = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$")

    init {
        requireSecureOrigin(authUrl, expectedPath = "/auth/v1/token", allowQuery = true)
        requireSecureOrigin(authUserUrl, expectedPath = "/auth/v1/user", allowQuery = false)
        requireSecureOrigin(authFactorsUrl, expectedPath = "/auth/v1/factors", allowQuery = false)
        requireSecureOrigin(operatorUrl, expectedPath = "/functions/v1/operator-control", allowQuery = false)
    }

    fun signIn(email: String, password: String): OperatorSignInResult {
        if (!Patterns.EMAIL_ADDRESS.matcher(email).matches() || password.isEmpty()) {
            throw OperatorClientException("Enter a valid operator email and password.")
        }

        val body = JSONObject()
            .put("email", email)
            .put("password", password)
            .toString()
        val response = post(authUrl, body, accessToken = null, service = "Sign-in service")
        if (response.status !in 200..299) {
            throw signInError(response.status)
        }

        val token = runCatching { JSONObject(response.body).optString("access_token") }.getOrNull()
        if (token.isNullOrBlank()) {
            throw OperatorClientException("Sign-in could not be completed. Try again.")
        }
        val session = OperatorSession(token)
        val factors = listVerifiedTotpFactors(session)
        if (factors.isNotEmpty()) return OperatorSignInResult(session, factors)
        val enrollment = enrollTotp(session)
        return OperatorSignInResult(session, listOf(enrollment.factor), enrollment)
    }

    fun verifyMfa(signIn: OperatorSignInResult, factorId: String, code: String): OperatorSession {
        if (!uuidPattern.matches(factorId) || signIn.factors.none { it.id == factorId } || !code.matches(Regex("^\\d{6,8}$"))) {
            throw MfaCodeException()
        }

        val session = signIn.session
        val challengeUrl = authFactorUrl(factorId, "challenge")
        val challenge = post(
            challengeUrl,
            JSONObject().put("factorId", factorId).toString(),
            session.accessToken,
            service = "MFA service",
        )
        if (challenge.status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SessionExpiredException()
        if (challenge.status !in 200..299) throw mfaError(challenge.status)
        val challengeId = runCatching { JSONObject(challenge.body).optString("id") }.getOrNull()
        if (challengeId.isNullOrBlank() || !uuidPattern.matches(challengeId)) throw MfaCodeException()

        val verifyUrl = authFactorUrl(factorId, "verify")
        val verification = post(
            verifyUrl,
            JSONObject().put("challenge_id", challengeId).put("code", code).toString(),
            session.accessToken,
            service = "MFA service",
        )
        if (verification.status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SessionExpiredException()
        if (verification.status !in 200..299) throw mfaError(verification.status)
        val nextToken = runCatching { JSONObject(verification.body).optString("access_token") }.getOrNull()
        if (nextToken.isNullOrBlank()) throw MfaCodeException()
        session.accessToken = nextToken
        return session
    }

    fun cancelMfaEnrollment(signIn: OperatorSignInResult) {
        val enrollment = signIn.enrollment ?: return
        val response = delete(
            authFactorUrl(enrollment.factor.id),
            signIn.session.accessToken,
            service = "MFA enrollment service",
        )
        if (response.status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SessionExpiredException()
        if (response.status !in 200..299) throw MfaEnrollmentException()
    }

    fun requestMode(session: OperatorSession, mode: LiveMode): String {
        val requestId = UUID.randomUUID().toString()
        val body = JSONObject()
            .put("mode", mode.wireValue)
            .put("request_id", requestId)
            .toString()
        val response = post(operatorUrl, body, session.accessToken, service = "Control service")
        if (response.status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SessionExpiredException()
        if (response.status == HttpURLConnection.HTTP_FORBIDDEN) {
            throw OperatorClientException("This account is not authorized to control PPFM.")
        }
        if (response.status !in 200..299) {
            throw controlError(response.status)
        }

        val result = runCatching { JSONObject(response.body) }.getOrNull()
        if (result == null || result.optString("status") != "accepted" || result.optString("mode") != mode.wireValue) {
            throw OperatorClientException("The protected deployment service returned an invalid response.")
        }
        return result.optString("request_id").ifBlank { requestId }
    }

    private fun enrollTotp(session: OperatorSession): MfaEnrollment {
        val body = JSONObject()
            .put("factor_type", "totp")
            .put("friendly_name", "PPFM operator authenticator")
            .toString()
        val response = post(
            authFactorsUrl,
            body,
            session.accessToken,
            service = "MFA enrollment service",
            maxResponseBytes = MAX_ENROLLMENT_RESPONSE_BYTES,
        )
        if (response.status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SessionExpiredException()
        if (response.status !in 200..299) throw MfaEnrollmentException()

        val payload = runCatching { JSONObject(response.body) }.getOrNull() ?: throw MfaEnrollmentException()
        val factorId = payload.optString("id")
        val totp = payload.optJSONObject("totp")
        val secret = totp?.optString("secret").orEmpty()
        val uri = totp?.optString("uri").orEmpty()
        if (!uuidPattern.matches(factorId) || secret.isBlank() || !uri.startsWith("otpauth://totp/")) {
            throw MfaEnrollmentException()
        }
        return MfaEnrollment(
            factor = MfaFactor(factorId, "PPFM operator authenticator"),
            secret = secret,
            uri = uri,
        )
    }

    private fun listVerifiedTotpFactors(session: OperatorSession): List<MfaFactor> {
        val response = get(authUserUrl, session.accessToken, service = "MFA status service")
        if (response.status == HttpURLConnection.HTTP_UNAUTHORIZED) throw SessionExpiredException()
        if (response.status !in 200..299) throw OperatorClientException("MFA status could not be checked. Try again later.")
        val factors = runCatching { JSONObject(response.body).optJSONArray("factors") ?: JSONArray() }.getOrElse {
            throw OperatorClientException("MFA status could not be checked. Try again later.")
        }
        return buildList {
            for (index in 0 until factors.length()) {
                val factor = factors.optJSONObject(index) ?: continue
                val id = factor.optString("id")
                if (factor.optString("factor_type") != "totp" || factor.optString("status") != "verified" || !uuidPattern.matches(id)) continue
                add(MfaFactor(id, factor.optString("friendly_name").ifBlank { "Authenticator app" }))
            }
        }
    }

    private fun authFactorUrl(factorId: String, action: String? = null): URL {
        val path = "/auth/v1/factors/$factorId" + if (action == null) "" else "/$action"
        val url = URL("$supabaseUrl$path")
        requireSecureOrigin(url, expectedPath = path, allowQuery = false)
        return url
    }

    private fun get(url: URL, accessToken: String, service: String): HttpResponse =
        request(url, "GET", null, accessToken, service)

    private fun post(
        url: URL,
        body: String,
        accessToken: String?,
        service: String,
        maxResponseBytes: Int = MAX_RESPONSE_BYTES,
    ): HttpResponse = request(url, "POST", body, accessToken, service, maxResponseBytes)

    private fun delete(url: URL, accessToken: String, service: String): HttpResponse =
        request(url, "DELETE", null, accessToken, service)

    private fun request(
        url: URL,
        method: String,
        body: String?,
        accessToken: String?,
        service: String,
        maxResponseBytes: Int = MAX_RESPONSE_BYTES,
    ): HttpResponse {
        val connection = try {
            url.openConnection() as? HttpsURLConnection
                ?: throw OperatorClientException("The control service must use HTTPS.")
        } catch (error: OperatorClientException) {
            throw error
        } catch (error: IOException) {
            throw networkError(error, service)
        }

        return try {
            val bytes = body?.toByteArray(Charsets.UTF_8)
            connection.requestMethod = method
            connection.connectTimeout = 12_000
            connection.readTimeout = 20_000
            connection.instanceFollowRedirects = false
            connection.useCaches = false
            connection.doInput = true
            connection.doOutput = bytes != null
            if (bytes != null) connection.setFixedLengthStreamingMode(bytes.size)
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Cache-Control", "no-store")
            connection.setRequestProperty("Content-Type", "application/json")
            connection.setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            if (accessToken != null) connection.setRequestProperty("Authorization", "Bearer $accessToken")
            if (bytes != null) connection.outputStream.use { it.write(bytes) }

            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            HttpResponse(status, stream?.use { readLimited(it, maxResponseBytes) } ?: "")
        } catch (error: IOException) {
            throw networkError(error, service)
        } finally {
            connection.disconnect()
        }
    }

    private fun networkError(error: IOException, service: String): OperatorClientException = when (error) {
        is ResponseTooLargeException -> OperatorClientException("$service returned an unexpectedly large response. Try again with the latest controller.")
        is UnknownHostException -> OperatorClientException("$service host could not be resolved. Check your internet connection and try again.")
        is SocketTimeoutException -> OperatorClientException("$service timed out. Try again in a moment.")
        is SSLException -> OperatorClientException("The secure connection to $service failed. Check your device date and time, then try again.")
        else -> OperatorClientException("$service could not be reached. Check your connection and try again.")
    }

    private fun signInError(status: Int): OperatorClientException = when (status) {
        HttpURLConnection.HTTP_BAD_REQUEST, HttpURLConnection.HTTP_UNAUTHORIZED, HttpURLConnection.HTTP_FORBIDDEN ->
            OperatorClientException("Sign-in failed. Check the operator email and password.")
        429 -> OperatorClientException("Too many sign-in attempts. Wait a moment and try again.")
        else -> OperatorClientException("The sign-in service is unavailable. Try again later.")
    }

    private fun mfaError(status: Int): OperatorClientException = when {
        status in 400..499 -> MfaCodeException()
        status in 500..599 -> OperatorClientException("The MFA service is unavailable. Try again later.")
        else -> OperatorClientException("The MFA service rejected the request. Try again later.")
    }

    private fun controlError(status: Int): OperatorClientException = when {
        status == HttpURLConnection.HTTP_NOT_FOUND ->
            OperatorClientException("The protected operator service is not deployed yet. Ask the administrator to deploy it.")
        status == HttpURLConnection.HTTP_TOO_MANY_REQUESTS ->
            OperatorClientException("Too many deployment requests. Wait a minute and try again.")
        status in 500..599 ->
            OperatorClientException("The protected operator service is unavailable. Check the Actions run before retrying.")
        else -> OperatorClientException("The protected operator service rejected the request. Try again later.")
    }

    private fun requireSecureOrigin(url: URL, expectedPath: String, allowQuery: Boolean) {
        if (
            url.protocol != "https" ||
            url.host != "lhpshpcdoxcaxpmanosr.supabase.co" ||
            url.port != -1 ||
            url.userInfo != null ||
            url.path != expectedPath ||
            (!allowQuery && url.query != null)
        ) {
            throw IllegalStateException("PPFM operator endpoint is not an approved HTTPS destination.")
        }
    }

    private fun readLimited(stream: InputStream, maxBytes: Int): String {
        val buffer = ByteArray(16 * 1024)
        val output = java.io.ByteArrayOutputStream()
        var total = 0
        while (true) {
            val read = stream.read(buffer)
            if (read < 0) break
            total += read
            if (total > maxBytes) throw ResponseTooLargeException()
            output.write(buffer, 0, read)
        }
        return output.toString(Charsets.UTF_8.name())
    }

    private data class HttpResponse(val status: Int, val body: String)
}
