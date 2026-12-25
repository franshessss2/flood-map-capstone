package com.ppfm.floodmap.operator

import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsetsController
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Private phone-only PPFM controller.
 *
 * It has no browser intent, WebView, deployment URL picker, local database, or embedded
 * provider credential. A mode button calls the protected server contract directly.
 */
class OperatorActivity : android.app.Activity() {
    // Defer endpoint validation until the first network action so a bad build-time
    // configuration can become an in-app error instead of terminating the launcher.
    private val client by lazy(LazyThreadSafetyMode.NONE) { OperatorClient() }
    private val executor: ExecutorService = Executors.newSingleThreadExecutor()
    private val main = android.os.Handler(android.os.Looper.getMainLooper())

    private lateinit var loginPanel: LinearLayout
    private lateinit var mfaPanel: LinearLayout
    private lateinit var controllerPanel: LinearLayout
    private lateinit var status: TextView
    private lateinit var emailInput: EditText
    private lateinit var passwordInput: EditText
    private lateinit var signInButton: Button
    private lateinit var mfaTitle: TextView
    private lateinit var mfaHelp: TextView
    private lateinit var mfaSetupPanel: LinearLayout
    private lateinit var mfaSetupSecret: TextView
    private lateinit var mfaSetupUri: TextView
    private lateinit var mfaFactorInput: Spinner
    private lateinit var mfaCodeInput: EditText
    private lateinit var mfaVerifyButton: Button
    private lateinit var mfaCancelButton: Button
    private lateinit var maintenanceButton: Button
    private lateinit var deployedButton: Button
    private lateinit var signOutButton: Button

    private var session: OperatorSession? = null
    private var pendingMfa: OperatorSignInResult? = null
    private var requestInFlight = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Support/debug builds remain capturable for installation and support diagnostics.
        // Keep the protection on non-debug builds so a release controller does not expose
        // operator status, account details, or deployment request identifiers in screenshots
        // or the recent-apps preview.
        if (!BuildConfig.DEBUG) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
        val root = buildScreen()
        setContentView(root)
        applyWindowInsetsAndBars(root)
    }

    private fun applyWindowInsetsAndBars(root: View) {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(root)
        // Defer system-bar icon appearance until the root is attached so
        // WindowInsetsController is non-null on Android 11–16 (and guard
        // against null instead of allowing a startup NullPointerException).
        root.post {
            if (!isUsable()) return@post
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val lightBars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                window.insetsController?.setSystemBarsAppearance(lightBars, lightBars)
            } else {
                val lightBars = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or
                    View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                @Suppress("DEPRECATION")
                window.decorView.systemUiVisibility = window.decorView.systemUiVisibility or lightBars
            }
        }
    }

    override fun onDestroy() {
        session = null
        pendingMfa = null
        executor.shutdownNow()
        super.onDestroy()
    }

    private fun buildScreen(): View {
        val root = ScrollView(this).apply {
            isFillViewport = true
            clipToPadding = false
            setBackgroundColor(getColor(R.color.ppfm_background))
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(28), dp(24), dp(32))
        }
        root.addView(content, ViewGroup.LayoutParams(-1, -2))

        content.addView(buildHeader())
        status = buildStatus()
        content.addView(status, marginParams(top = 20))
        loginPanel = buildLoginPanel()
        mfaPanel = buildMfaPanel()
        controllerPanel = buildControllerPanel()
        content.addView(loginPanel, marginParams(top = 16))
        content.addView(mfaPanel, marginParams(top = 16))
        content.addView(controllerPanel, marginParams(top = 16))
        mfaPanel.visibility = View.GONE
        controllerPanel.visibility = View.GONE
        return root
    }

    private fun buildHeader(): View {
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val icon = ImageView(this).apply {
            // Use the exact square PPFM artwork served by the public site so the
            // private controller feels like the same product at first glance.
            setImageResource(R.drawable.ic_launcher)
            contentDescription = getString(R.string.app_name)
            scaleType = ImageView.ScaleType.CENTER_CROP
        }
        header.addView(icon, LinearLayout.LayoutParams(dp(52), dp(52)))

        val copy = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), 0, 0, 0)
        }
        copy.addView(TextView(this).apply {
            text = getString(R.string.app_name)
            setTextColor(getColor(R.color.ppfm_ink))
            textSize = 30f
            typeface = Typeface.DEFAULT_BOLD
        })
        copy.addView(TextView(this).apply {
            text = getString(R.string.app_subtitle)
            setTextColor(getColor(R.color.ppfm_muted))
            textSize = 15f
        })
        header.addView(copy, LinearLayout.LayoutParams(0, -2, 1f))
        return header
    }

    private fun buildStatus(): TextView = TextView(this).apply {
        setTextColor(getColor(R.color.ppfm_ink))
        textSize = 14f
        setLineSpacing(0f, 1.15f)
        setPadding(dp(16), dp(13), dp(16), dp(13))
        setBackground(cardBackground(getColor(R.color.ppfm_success_background), getColor(R.color.ppfm_border)))
        setText(R.string.login_help)
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
    }

    private fun buildLoginPanel(): LinearLayout {
        val panel = card()
        panel.addView(sectionTitle(getString(R.string.login_title)))
        panel.addView(bodyText(getString(R.string.login_help)), marginParams(top = 8))

        emailInput = field(getString(R.string.email_hint), InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
        emailInput.imeOptions = EditorInfo.IME_ACTION_NEXT
        panel.addView(emailInput, marginParams(top = 18))

        passwordInput = field(getString(R.string.password_hint), InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        passwordInput.importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        passwordInput.imeOptions = EditorInfo.IME_ACTION_DONE
        passwordInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                signIn()
                true
            } else {
                false
            }
        }
        panel.addView(passwordInput, marginParams(top = 10))

        signInButton = actionButton(getString(R.string.sign_in), getColor(R.color.ppfm_primary))
        signInButton.setOnClickListener { signIn() }
        panel.addView(signInButton, marginParams(top = 16))
        return panel
    }

    private fun buildMfaPanel(): LinearLayout {
        val panel = card()
        mfaTitle = sectionTitle("Verify operator sign-in")
        panel.addView(mfaTitle)
        mfaHelp = bodyText("Enter the current code from your verified authenticator app. PPFM controls require multi-factor authentication.")
        panel.addView(mfaHelp, marginParams(top = 8))

        mfaSetupPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
            setBackground(cardBackground(getColor(R.color.ppfm_success_background), getColor(R.color.ppfm_border), radius = 10f))
        }
        mfaSetupPanel.addView(bodyText("First-time setup: install Google Authenticator, tap +, choose Enter setup key, and enter this secret. Choose Time based if the app asks."))
        mfaSetupPanel.addView(bodyText("Setup key").apply {
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(getColor(R.color.ppfm_ink))
        }, marginParams(top = 12))
        mfaSetupSecret = bodyText("").apply {
            setTextIsSelectable(true)
            typeface = Typeface.MONOSPACE
            setTextColor(getColor(R.color.ppfm_ink))
        }
        mfaSetupPanel.addView(mfaSetupSecret, marginParams(top = 4))
        mfaSetupPanel.addView(bodyText("Advanced: otpauth URI").apply {
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(getColor(R.color.ppfm_ink))
        }, marginParams(top = 12))
        mfaSetupUri = bodyText("").apply {
            setTextIsSelectable(true)
            typeface = Typeface.MONOSPACE
            setTextColor(getColor(R.color.ppfm_ink))
        }
        mfaSetupPanel.addView(mfaSetupUri, marginParams(top = 4))
        panel.addView(mfaSetupPanel, marginParams(top = 16))

        mfaFactorInput = Spinner(this).apply {
            contentDescription = "Authenticator app"
            minimumHeight = dp(52)
        }
        panel.addView(mfaFactorInput, marginParams(top = 16))

        mfaCodeInput = field("Authenticator code", InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_NORMAL)
        mfaCodeInput.imeOptions = EditorInfo.IME_ACTION_DONE
        mfaCodeInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                verifyMfa()
                true
            } else {
                false
            }
        }
        panel.addView(mfaCodeInput, marginParams(top = 10))

        mfaVerifyButton = actionButton("Verify code", getColor(R.color.ppfm_primary))
        mfaVerifyButton.setOnClickListener { verifyMfa() }
        panel.addView(mfaVerifyButton, marginParams(top = 16))

        mfaCancelButton = Button(this).apply {
            text = "Cancel"
            isAllCaps = false
            setTextColor(getColor(R.color.ppfm_primary_dark))
            setBackgroundColor(Color.TRANSPARENT)
            setOnClickListener { cancelMfa() }
        }
        panel.addView(mfaCancelButton, marginParams(top = 8))
        mfaSetupPanel.visibility = View.GONE
        return panel
    }

    private fun buildControllerPanel(): LinearLayout {
        val panel = card()
        panel.addView(sectionTitle(getString(R.string.controller_title)))
        panel.addView(bodyText(getString(R.string.controller_help)), marginParams(top = 8))

        val maintenance = modeBlock(
            getString(R.string.maintenance_button),
            getString(R.string.maintenance_description),
            getColor(R.color.ppfm_maintenance),
        )
        maintenanceButton = maintenance.second
        maintenanceButton.setOnClickListener { requestMode(LiveMode.MAINTENANCE) }
        panel.addView(maintenance.first, marginParams(top = 18))

        val deployed = modeBlock(
            getString(R.string.deployed_button),
            getString(R.string.deployed_description),
            getColor(R.color.ppfm_deployed),
        )
        deployedButton = deployed.second
        deployedButton.setOnClickListener { requestMode(LiveMode.DEPLOYED) }
        panel.addView(deployed.first, marginParams(top = 12))

        signOutButton = Button(this).apply {
            text = getString(R.string.sign_out)
            isAllCaps = false
            setTextColor(getColor(R.color.ppfm_primary_dark))
            setBackgroundColor(Color.TRANSPARENT)
            setOnClickListener { signOut() }
        }
        panel.addView(signOutButton, marginParams(top = 10))
        return panel
    }

    private fun modeBlock(title: String, description: String, color: Int): Pair<LinearLayout, Button> {
        val block = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
            setBackground(cardBackground(getColor(R.color.ppfm_surface), getColor(R.color.ppfm_border)))
        }
        block.addView(bodyText(title).apply {
            setTextColor(getColor(R.color.ppfm_ink))
            typeface = Typeface.DEFAULT_BOLD
        })
        block.addView(bodyText(description), marginParams(top = 4))
        val button = actionButton(title, color)
        block.addView(button, marginParams(top = 11))
        return block to button
    }

    private fun signIn() {
        if (requestInFlight) return
        val email = emailInput.text.toString().trim()
        val password = passwordInput.text.toString()
        requestInFlight = true
        signInButton.isEnabled = false
        showStatus("Signing in…", error = false)
        executor.execute {
            try {
                val signIn = client.signIn(email, password)
                main.post {
                    if (!isUsable()) return@post
                    pendingMfa = signIn
                    val enrollment = signIn.enrollment
                    val labels = signIn.factors.map { it.label }
                    mfaFactorInput.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, labels).apply {
                        setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
                    }
                    mfaFactorInput.visibility = if (enrollment == null && signIn.factors.size > 1) View.VISIBLE else View.GONE
                    mfaSetupPanel.visibility = if (enrollment == null) View.GONE else View.VISIBLE
                    if (enrollment != null) {
                        // The enrollment secret is equivalent to a password for the TOTP factor.
                        // Protect the setup screen even in debug builds; release builds remain
                        // protected for the whole controller session.
                        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        mfaTitle.text = "Set up operator MFA"
                        mfaHelp.text = "Your account has no verified authenticator yet. Set it up once, then enter the current code below to finish enrollment."
                        mfaSetupSecret.text = enrollment.secret
                        mfaSetupUri.text = enrollment.uri
                        mfaVerifyButton.text = "Finish setup"
                        showStatus("Set up Google Authenticator, then enter its current code.", error = false)
                    } else {
                        mfaTitle.text = "Verify operator sign-in"
                        mfaHelp.text = "Enter the current code from your verified authenticator app. PPFM controls require multi-factor authentication."
                        mfaSetupSecret.text = ""
                        mfaSetupUri.text = ""
                        mfaVerifyButton.text = "Verify code"
                        showStatus("Enter your MFA code to continue.", error = false)
                    }
                    passwordInput.text?.clear()
                    loginPanel.visibility = View.GONE
                    mfaPanel.visibility = View.VISIBLE
                    controllerPanel.visibility = View.GONE
                    mfaCodeInput.text?.clear()
                    mfaCodeInput.requestFocus()
                }
            } catch (error: OperatorClientException) {
                main.post { if (isUsable()) showStatus(error.message ?: "Sign-in failed.", error = true) }
            } catch (_: RuntimeException) {
                main.post { if (isUsable()) showStatus("Sign-in could not be completed. Try again.", error = true) }
            } finally {
                main.post {
                    if (isUsable()) {
                        requestInFlight = false
                        signInButton.isEnabled = true
                        mfaVerifyButton.isEnabled = pendingMfa != null
                        mfaCancelButton.isEnabled = pendingMfa != null
                    }
                }
            }
        }
    }

    private fun verifyMfa() {
        val signIn = pendingMfa ?: run {
            showLogin()
            return
        }
        if (requestInFlight) return
        val factorIndex = if (mfaFactorInput.visibility == View.VISIBLE) mfaFactorInput.selectedItemPosition else 0
        val factor = signIn.factors.getOrNull(factorIndex) ?: run {
            showStatus("Choose an authenticator app.", error = true)
            return
        }
        val code = mfaCodeInput.text.toString().trim()
        if (!code.matches(Regex("^\\d{6,8}$"))) {
            showStatus("Enter the current 6 to 8 digit authenticator code.", error = true)
            mfaCodeInput.requestFocus()
            return
        }
        requestInFlight = true
        mfaVerifyButton.isEnabled = false
        mfaCancelButton.isEnabled = false
        showStatus("Verifying MFA…", error = false)
        executor.execute {
            try {
                val nextSession = client.verifyMfa(signIn, factor.id, code)
                main.post {
                    if (!isUsable()) return@post
                    session = nextSession
                    val wasEnrollment = signIn.enrollment != null
                    pendingMfa = null
                    mfaCodeInput.text?.clear()
                    if (wasEnrollment && BuildConfig.DEBUG) {
                        window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                    }
                    mfaPanel.visibility = View.GONE
                    controllerPanel.visibility = View.VISIBLE
                    showStatus(getString(R.string.ready_status), error = false)
                }
            } catch (error: SessionExpiredException) {
                main.post {
                    if (isUsable()) {
                        pendingMfa = null
                        showLogin()
                        showStatus(getString(R.string.expired_status), error = true)
                    }
                }
            } catch (error: OperatorClientException) {
                main.post { if (isUsable()) showStatus(error.message ?: "MFA verification failed.", error = true) }
            } catch (_: RuntimeException) {
                main.post { if (isUsable()) showStatus("MFA verification could not be completed.", error = true) }
            } finally {
                main.post {
                    if (isUsable()) {
                        requestInFlight = false
                        mfaVerifyButton.isEnabled = pendingMfa != null
                        mfaCancelButton.isEnabled = pendingMfa != null
                    }
                }
            }
        }
    }

    private fun cancelMfa() {
        if (requestInFlight) return
        val setup = pendingMfa
        if (setup == null || setup.enrollment == null) {
            pendingMfa = null
            if (BuildConfig.DEBUG) window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            showLogin()
            showStatus("MFA verification canceled. Sign in again when needed.", error = false)
            return
        }

        requestInFlight = true
        mfaVerifyButton.isEnabled = false
        mfaCancelButton.isEnabled = false
        showStatus("Canceling MFA setup…", error = false)
        executor.execute {
            try {
                client.cancelMfaEnrollment(setup)
                main.post {
                    if (!isUsable()) return@post
                    requestInFlight = false
                    if (BuildConfig.DEBUG) window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                    showLogin()
                    showStatus("MFA setup canceled. Sign in again when ready.", error = false)
                }
            } catch (error: SessionExpiredException) {
                main.post {
                    if (isUsable()) {
                        requestInFlight = false
                        session = null
                        showLogin()
                        showStatus(getString(R.string.expired_status), error = true)
                    }
                }
            } catch (error: OperatorClientException) {
                main.post {
                    if (isUsable()) {
                        requestInFlight = false
                        mfaVerifyButton.isEnabled = pendingMfa != null
                        mfaCancelButton.isEnabled = pendingMfa != null
                        showStatus(error.message ?: "MFA setup could not be canceled.", error = true)
                    }
                }
            } catch (_: RuntimeException) {
                main.post {
                    if (isUsable()) {
                        requestInFlight = false
                        mfaVerifyButton.isEnabled = pendingMfa != null
                        mfaCancelButton.isEnabled = pendingMfa != null
                        showStatus("MFA setup could not be canceled. Try again.", error = true)
                    }
                }
            }
        }
    }

    private fun requestMode(mode: LiveMode) {
        val activeSession = session ?: run {
            showStatus(getString(R.string.expired_status), error = true)
            showLogin()
            return
        }
        if (requestInFlight) return

        requestInFlight = true
        maintenanceButton.isEnabled = false
        deployedButton.isEnabled = false
        signOutButton.isEnabled = false
        showStatus(getString(R.string.working_status), error = false)
        executor.execute {
            try {
                client.requestMode(activeSession, mode)
                main.post {
                    if (!isUsable()) return@post
                    val message = if (mode == LiveMode.MAINTENANCE) {
                        getString(R.string.maintenance_success)
                    } else {
                        getString(R.string.deployed_success)
                    }
                    showStatus(message, error = false)
                }
            } catch (error: SessionExpiredException) {
                main.post {
                    if (isUsable()) {
                        session = null
                        showLogin()
                        showStatus(getString(R.string.expired_status), error = true)
                    }
                }
            } catch (error: OperatorClientException) {
                main.post { if (isUsable()) showStatus(error.message ?: "Deployment request failed.", error = true) }
            } catch (_: RuntimeException) {
                main.post { if (isUsable()) showStatus("Deployment request could not be completed.", error = true) }
            } finally {
                main.post {
                    if (isUsable()) {
                        requestInFlight = false
                        maintenanceButton.isEnabled = true
                        deployedButton.isEnabled = true
                        signOutButton.isEnabled = true
                    }
                }
            }
        }
    }

    private fun signOut() {
        if (requestInFlight) return
        session = null
        pendingMfa = null
        showLogin()
        showStatus("Signed out. Sign in when an authorized deployment is needed.", error = false)
    }

    private fun showLogin() {
        loginPanel.visibility = View.VISIBLE
        mfaPanel.visibility = View.GONE
        controllerPanel.visibility = View.GONE
        pendingMfa = null
        mfaSetupPanel.visibility = View.GONE
        mfaFactorInput.visibility = View.GONE
        mfaSetupSecret.text = ""
        mfaSetupUri.text = ""
        mfaTitle.text = "Verify operator sign-in"
        mfaHelp.text = "Enter the current code from your verified authenticator app. PPFM controls require multi-factor authentication."
        mfaVerifyButton.text = "Verify code"
        passwordInput.text?.clear()
        mfaCodeInput.text?.clear()
        emailInput.requestFocus()
    }

    private fun showStatus(message: String, error: Boolean) {
        status.text = message
        val background = if (error) R.color.ppfm_error_background else R.color.ppfm_success_background
        val foreground = if (error) R.color.ppfm_error else R.color.ppfm_ink
        status.setTextColor(getColor(foreground))
        status.setBackground(cardBackground(getColor(background), getColor(R.color.ppfm_border)))
    }

    private fun isUsable(): Boolean = !isFinishing && !isDestroyed

    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(18), dp(18), dp(18), dp(18))
        setBackground(cardBackground(getColor(R.color.ppfm_surface), getColor(R.color.ppfm_border)))
    }

    private fun sectionTitle(value: String): TextView = TextView(this).apply {
        text = value
        setTextColor(getColor(R.color.ppfm_ink))
        textSize = 21f
        typeface = Typeface.DEFAULT_BOLD
    }

    private fun bodyText(value: String): TextView = TextView(this).apply {
        text = value
        setTextColor(getColor(R.color.ppfm_muted))
        textSize = 15f
        setLineSpacing(0f, 1.18f)
    }

    private fun field(hintText: String, type: Int): EditText = EditText(this).apply {
        hint = hintText
        inputType = type
        textSize = 16f
        setSingleLine(true)
        setPadding(dp(14), 0, dp(14), 0)
        setTextColor(getColor(R.color.ppfm_ink))
        setHintTextColor(getColor(R.color.ppfm_muted))
        background = cardBackground(getColor(R.color.ppfm_surface), getColor(R.color.ppfm_border), radius = 10f)
        minHeight = dp(52)
    }

    private fun actionButton(label: String, color: Int): Button = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 15f
        minHeight = dp(50)
        setTextColor(Color.WHITE)
        setPadding(dp(12), 0, dp(12), 0)
        background = cardBackground(color, color, radius = 10f)
        stateListAnimator = null
    }

    private fun cardBackground(fill: Int, stroke: Int, radius: Float = 14f): android.graphics.drawable.GradientDrawable =
        android.graphics.drawable.GradientDrawable().apply {
            setColor(fill)
            setStroke(dp(1), stroke)
            cornerRadius = dp(radius.toInt()).toFloat()
        }

    private fun marginParams(top: Int = 0): LinearLayout.LayoutParams =
        LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(top) }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
