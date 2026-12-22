package com.ppfm.floodmap.operator

import android.util.Patterns
import org.json.JSONObject
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import javax.net.ssl.HttpsURLConnection

internal enum class LiveMode(val wireValue: String) {
    MAINTENANCE("maintenance"),
    DEPLOYED("deployed"),
}

internal class OperatorSession internal constructor(internal val accessToken: String)

internal open class OperatorClientException(message: String) : Exception(message)

internal class SessionExpiredException : OperatorClientException("Your operator session expired. Sign in again.")

/**
 * Small HTTPS client for the private control contract.
 *
 * The publishable Supabase key is public client configuration. The access token exists only
 * in memory after sign-in; deployment credentials are never part of this class or the APK.
 */
internal class OperatorClient {
    private val supabaseUrl = BuildConfig.SUPABASE_URL.trimEnd('/')
    private val authUrl = URL("$supabaseUrl/auth/v1/token?grant_type=password")
    private val operatorUrl = URL(BuildConfig.OPERATOR_FUNCTION_URL)

    init {
        requireSecureOrigin(authUrl, expectedPath = "/auth/v1/token", allowQuery = true)
        requireSecureOrigin(operatorUrl, expectedPath = "/functions/v1/operator-control", allowQuery = false)
    }

    fun signIn(email: String, password: String): OperatorSession {
        if (!Patterns.EMAIL_ADDRESS.matcher(email).matches() || password.isEmpty()) {
            throw OperatorClientException("Enter a valid operator email and password.")
        }

        val body = JSONObject()
            .put("email", email)
            .put("password", password)
            .toString()
        val response = post(authUrl, body, accessToken = null)
        if (response.status !in 200..299) {
            throw signInError(response.status)
        }

        val token = runCatching { JSONObject(response.body).optString("access_token") }.getOrNull()
        if (token.isNullOrBlank()) {
            throw OperatorClientException("Sign-in could not be completed. Try again.")
        }
        return OperatorSession(token)
    }

    fun requestMode(session: OperatorSession, mode: LiveMode): String {
        val requestId = UUID.randomUUID().toString()
        val body = JSONObject()
            .put("mode", mode.wireValue)
            .put("request_id", requestId)
            .toString()
        val response = post(operatorUrl, body, session.accessToken)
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

    private fun post(url: URL, body: String, accessToken: String?): HttpResponse {
        val connection = try {
            url.openConnection() as? HttpsURLConnection
                ?: throw OperatorClientException("The control service must use HTTPS.")
        } catch (error: OperatorClientException) {
            throw error
        } catch (_: IOException) {
            throw OperatorClientException("The control service could not be reached. Check your connection.")
        }

        return try {
            val bytes = body.toByteArray(Charsets.UTF_8)
            connection.requestMethod = "POST"
            connection.connectTimeout = 12_000
            connection.readTimeout = 20_000
            connection.instanceFollowRedirects = false
            connection.useCaches = false
            connection.doInput = true
            connection.doOutput = true
            connection.setFixedLengthStreamingMode(bytes.size)
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Cache-Control", "no-store")
            connection.setRequestProperty("Content-Type", "application/json")
            connection.setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            if (accessToken != null) connection.setRequestProperty("Authorization", "Bearer $accessToken")
            connection.outputStream.use { it.write(bytes) }

            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            HttpResponse(status, stream?.use { readLimited(it) } ?: "")
        } catch (_: IOException) {
            throw OperatorClientException("The control service could not be reached. Check your connection.")
        } finally {
            connection.disconnect()
        }
    }

    private fun signInError(status: Int): OperatorClientException = when (status) {
        HttpURLConnection.HTTP_BAD_REQUEST, HttpURLConnection.HTTP_UNAUTHORIZED ->
            OperatorClientException("Sign-in failed. Check the operator email and password.")
        429 -> OperatorClientException("Too many sign-in attempts. Wait a moment and try again.")
        else -> OperatorClientException("The sign-in service is unavailable. Try again later.")
    }

    private fun controlError(status: Int): OperatorClientException = when {
        status == HttpURLConnection.HTTP_NOT_FOUND ->
            OperatorClientException("The protected operator service is not deployed yet. Ask the administrator to deploy it.")
        status in 500..599 ->
            OperatorClientException("The protected operator service is unavailable. Try again later.")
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

    private fun readLimited(stream: InputStream): String {
        val buffer = ByteArray(16 * 1024)
        val output = java.io.ByteArrayOutputStream()
        var total = 0
        while (true) {
            val read = stream.read(buffer)
            if (read < 0) break
            total += read
            if (total > buffer.size) throw IOException("Response too large")
            output.write(buffer, 0, read)
        }
        return output.toString(Charsets.UTF_8.name())
    }

    private data class HttpResponse(val status: Int, val body: String)
}
