package com.ppfm.floodmap

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsetsController
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.ValueCallback
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

private const val APP_ORIGIN = "https://flood-map-capstone.pages.dev"
private val APP_PATH = if (BuildConfig.PPFM_MODE == "deployed") "/index.html#map" else "/maintenance.html"
private val APP_URL = "$APP_ORIGIN$APP_PATH"
private const val LOCATION_REQUEST = 614
private const val FILE_CHOOSER_REQUEST = 615

/**
 * A thin, hardened wrapper for the shared HTTPS PPFM application. It deliberately
 * contains no flood records, draft queue, local reviewer workflow, or native data store.
 */
class MainActivity : Activity() {
    private var webView: WebView? = null
    private var pendingGeolocation: GeolocationPermissions.Callback? = null
    private var pendingGeolocationOrigin: String? = null
    private var pendingFileChooser: ValueCallback<Array<Uri>>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Affected Android 16 builds on this device family terminate the host before
        // WebView can report a renderer failure. Use the same approved HTTPS portal
        // through the platform browser instead of creating an embedded renderer.
        if (Build.VERSION.SDK_INT >= 36) showAndroid16BrowserFallback() else startHostedPortal()
    }

    private fun showAndroid16BrowserFallback() {
        WindowCompat.setDecorFitsSystemWindows(window, true)
        val padding = (24 * resources.displayMetrics.density).toInt()
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(padding, padding, padding, padding)
            setBackgroundColor(Color.rgb(245, 247, 246))
        }
        val title = TextView(this).apply {
            text = "Opening Puerto Princesa Flood Map"
            setTextColor(Color.rgb(16, 43, 34))
            textSize = 24f
        }
        val message = TextView(this).apply {
            text = "This Android 16 device cannot safely start its embedded WebView. The same secure shared map will open in your browser instead."
            setTextColor(Color.rgb(38, 73, 61))
            textSize = 16f
            setPadding(0, padding / 2, 0, padding)
        }
        val open = Button(this).apply {
            text = "Open flood map"
            setOnClickListener { openApprovedPortalInBrowser() }
        }
        content.addView(title)
        content.addView(message)
        content.addView(open)
        setContentView(content)
        content.post { openApprovedPortalInBrowser() }
    }

    private fun openApprovedPortalInBrowser() {
        val portal = Intent(Intent.ACTION_VIEW, Uri.parse(APP_URL)).addCategory(Intent.CATEGORY_BROWSABLE)
        if (portal.resolveActivity(packageManager) != null) runCatching { startActivity(portal) }
    }

    /**
     * Build a fresh WebView for each native launch. A broken or disabled Android
     * WebView provider must show a recoverable native screen, never terminate PPFM.
     */
    private fun startHostedPortal() {
        disposeWebView()
        try {
            applySystemBarStyle(APP_URL)
            WebView.setWebContentsDebuggingEnabled(false)
            val hostedWebView = buildWebView()
            webView = hostedWebView
            setContentView(hostedWebView)
            applyWebViewInsets(hostedWebView)
            // Every native launch deliberately returns to the selected hosted build-mode URL
            // rather than reviving an arbitrary old WebView page or stale scroll position.
            hostedWebView.clearHistory()
            hostedWebView.loadUrl(APP_URL)
        } catch (_: RuntimeException) {
            disposeWebView()
            showWebViewUnavailable()
        }
    }

    /**
     * Keep browser content out of the status/navigation-bar regions even on Android
     * releases where target SDK 35 forces edge-to-edge drawing. The explicit inset
     * padding avoids page headings being hidden behind the status bar on real phones.
     */
    private fun applyWebViewInsets(hostedWebView: WebView) {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ViewCompat.setOnApplyWindowInsetsListener(hostedWebView) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(hostedWebView)
    }

    private fun cancelPendingFileChooser() {
        val callback = pendingFileChooser ?: return
        pendingFileChooser = null
        runCatching { callback.onReceiveValue(null) }
    }

    private fun disposeWebView(view: WebView? = webView) {
        if (view === webView) {
            cancelPendingFileChooser()
            webView = null
        }
        runCatching {
            view?.apply {
                stopLoading()
                clearHistory()
                removeAllViews()
                destroy()
            }
        }
    }

    private fun showWebViewUnavailable() {
        WindowCompat.setDecorFitsSystemWindows(window, true)
        applySystemBarStyle(APP_ORIGIN)
        val padding = (24 * resources.displayMetrics.density).toInt()
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(padding, padding, padding, padding)
            setBackgroundColor(Color.rgb(245, 247, 246))
        }
        val title = TextView(this).apply {
            text = "WebView required"
            setTextColor(Color.rgb(16, 43, 34))
            textSize = 24f
        }
        val message = TextView(this).apply {
            text = "Puerto Princesa Flood Map needs Android System WebView or Chrome. Update or enable it, then try again."
            setTextColor(Color.rgb(38, 73, 61))
            textSize = 16f
            setPadding(0, padding / 2, 0, padding)
        }
        val retry = Button(this).apply {
            text = "Try again"
            setOnClickListener { startHostedPortal() }
        }
        content.addView(title)
        content.addView(message)
        content.addView(retry)
        setContentView(content)
    }

    /**
     * Android 15 enforces edge-to-edge rendering for target SDK 35 by default. The
     * hosted public pages are regular documents, so keep their system chrome legible
     * and make the status/navigation chrome match the active hosted route.
     */
    private fun applySystemBarStyle(url: String?) {
        val isWalkthrough = Uri.parse(url ?: APP_URL).path == "/intro.html"
        val barColor = if (isWalkthrough) Color.rgb(6, 37, 28) else Color.rgb(239, 247, 242)
        window.statusBarColor = barColor
        window.navigationBarColor = barColor

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val lightBars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(
                if (isWalkthrough) 0 else lightBars,
                lightBars
            )
        } else {
            val lightBars = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or
                View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            window.decorView.systemUiVisibility = if (isWalkthrough) {
                window.decorView.systemUiVisibility and lightBars.inv()
            } else {
                window.decorView.systemUiVisibility or lightBars
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun buildWebView(): WebView = WebView(this).apply {
        setBackgroundColor(Color.rgb(245, 247, 246))
        // Prevent Android's edge-effect glow from painting a coloured horizontal
        // band across the hosted page during a fast scroll.
        overScrollMode = View.OVER_SCROLL_NEVER
        layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            allowFileAccess = false
            // Content URIs remain unavailable until the approved page explicitly opens
            // the system photo picker. The app has no broad media/storage permission.
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            setGeolocationEnabled(true)
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
        }
        clearCache(true)
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
        webViewClient = PpfmClient()
        webChromeClient = PpfmChromeClient()
    }

    private fun isApprovedPpfmUri(uri: Uri?): Boolean {
        val candidate = uri ?: return false
        val approved = Uri.parse(APP_ORIGIN)
        return candidate.scheme == "https" &&
            candidate.host == approved.host &&
            candidate.port == approved.port &&
            candidate.userInfo == null
    }

    private fun isSafeExternalUri(uri: Uri): Boolean {
        if (uri.scheme !in setOf("https", "mailto", "tel")) return false
        // Credentials have no legitimate use in a public contact link. Reject them
        // rather than opening a deceptive URL such as trusted.example@other.example.
        return uri.scheme != "https" || (uri.userInfo == null && uri.host != null)
    }

    private fun openExternal(uri: Uri) {
        if (!isSafeExternalUri(uri)) return
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
    }

    private fun showConnectionRequired() {
        applySystemBarStyle(APP_ORIGIN)
        val hostedWebView = webView ?: run {
            showWebViewUnavailable()
            return
        }
        hostedWebView.loadDataWithBaseURL(
            APP_ORIGIN,
            """
            <!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">
            <title>Connection required</title><body style="margin:0;display:grid;min-height:100vh;place-items:center;background:#f5f7f6;color:#102b22;font-family:sans-serif">
            <main style="max-width:32rem;padding:2rem;text-align:center;line-height:1.55"><h1>Connection required</h1>
            <p>Puerto Princesa Flood Map uses the shared secure online service. Reconnect and try again.</p>
            <button onclick="location.href='$APP_URL'" style="padding:.8rem 1rem">Try again</button></main></body></html>
            """.trimIndent(),
            "text/html",
            "UTF-8",
            null
        )
    }

    private inner class PpfmClient : WebViewClient() {
        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            // A picked content URI belongs only to its current document. Do not leave a
            // chooser callback or temporary content access alive across navigation.
            cancelPendingFileChooser()
            view.settings.allowContentAccess = false
        }

        override fun onPageCommitVisible(view: WebView, url: String) {
            super.onPageCommitVisible(view, url)
            applySystemBarStyle(url)
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val uri = request.url
            if (isApprovedPpfmUri(uri)) return false
            // Only a deliberate user tap may leave the single approved hosted origin.
            // Redirects, popups, and script-initiated top-level navigations are blocked.
            if (request.isForMainFrame && request.hasGesture()) openExternal(uri)
            return true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) showConnectionRequired()
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame && response.statusCode >= 500) showConnectionRequired()
        }

        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            handler.cancel()
            showConnectionRequired()
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // Returning true tells Android that this wrapper handled a crashed/killed
            // WebView renderer. Without this callback, the default behaviour kills
            // the entire Activity and appears to residents as “PPRM keeps stopping”.
            if (view === webView) {
                pendingGeolocation = null
                pendingGeolocationOrigin = null
                disposeWebView(view)
                showWebViewUnavailable()
            } else {
                disposeWebView(view)
            }
            return true
        }
    }

    private inner class PpfmChromeClient : WebChromeClient() {
        // Geolocation is handled by the narrower origin-checked callback below. The
        // portal has no camera, microphone, or protected-media feature, so deny every
        // other WebView permission request rather than inheriting a future default.
        override fun onPermissionRequest(request: PermissionRequest) {
            request.deny()
        }

        override fun onShowFileChooser(
            view: WebView,
            filePathCallback: ValueCallback<Array<Uri>>,
            fileChooserParams: WebChromeClient.FileChooserParams
        ): Boolean {
            // File input is allowed only for the hosted PPFM page currently held by
            // this Activity. No local page or external navigation can obtain a URI.
            if (view !== webView || !isApprovedPpfmUri(Uri.parse(view.url ?: ""))) {
                filePathCallback.onReceiveValue(null)
                return true
            }

            // WebView permits only one active chooser callback. Resolve an abandoned
            // request before replacing it so a second tap cannot leave the page stuck.
            cancelPendingFileChooser()
            // The current approved document can now receive only the URI returned by
            // this user-initiated system picker; navigation resets this access above.
            view.settings.allowContentAccess = true
            pendingFileChooser = filePathCallback
            val picker = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "image/*"
                putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg", "image/png", "image/webp"))
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }

            return try {
                startActivityForResult(Intent.createChooser(picker, "Choose a flood photo"), FILE_CHOOSER_REQUEST)
                true
            } catch (_: ActivityNotFoundException) {
                cancelPendingFileChooser()
                view.settings.allowContentAccess = false
                Toast.makeText(
                    this@MainActivity,
                    "Photo picker is unavailable. Update or enable Files or Photos, then try again.",
                    Toast.LENGTH_LONG
                ).show()
                true
            }
        }

        override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
            if (!isApprovedPpfmUri(Uri.parse(origin))) {
                callback.invoke(origin, false, false)
                return
            }
            val fine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            val coarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
            if (fine || coarse) {
                callback.invoke(origin, true, false)
                return
            }
            pendingGeolocation = callback
            pendingGeolocationOrigin = origin
            requestPermissions(
                arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
                LOCATION_REQUEST
            )
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != FILE_CHOOSER_REQUEST) return

        val callback = pendingFileChooser ?: return
        pendingFileChooser = null
        val uri = if (resultCode == RESULT_OK) {
            data?.data ?: data?.clipData?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.uri
        } else {
            null
        }
        // ACTION_OPEN_DOCUMENT returns a temporary content URI. Reject other schemes
        // rather than passing a file URL or an arbitrary network URL into WebView.
        callback.onReceiveValue(uri?.takeIf { it.scheme == "content" }?.let { arrayOf(it) })
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != LOCATION_REQUEST) return
        val granted = grantResults.any { it == PackageManager.PERMISSION_GRANTED }
        val callback = pendingGeolocation
        val origin = pendingGeolocationOrigin
        if (callback != null && origin != null) callback.invoke(origin, granted, false)
        pendingGeolocation = null
        pendingGeolocationOrigin = null
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val hostedWebView = webView
        if (hostedWebView?.canGoBack() == true) hostedWebView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        pendingGeolocation = null
        pendingGeolocationOrigin = null
        disposeWebView()
        super.onDestroy()
    }
}
