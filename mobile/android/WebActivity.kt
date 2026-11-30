package com.makenna.lab.webview

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import java.io.ByteArrayInputStream
import java.nio.charset.StandardCharsets

/**
 * Locked-down WebView host for the bundles in public/webview-assets/.
 *
 * Offline: leave BASE_URL empty and copy public/webview-assets/ into
 *          app/src/main/assets/webview-assets/.
 * Online:  pass EXTRA_BASE_URL (or set BASE_URL) to your deployed origin;
 *          bundles are then served from /webview-assets/ by Next.js.
 *
 * Every navigation and every resource request is checked against the same
 * allow-list. External links are cancelled, not opened in a browser.
 */
class WebActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var baseUrl: String

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_web)

        baseUrl = intent.getStringExtra(EXTRA_BASE_URL)?.trim().orEmpty().ifBlank { BASE_URL }
        webView = findViewById(R.id.webview)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            allowFileAccess = baseUrl.isBlank()
            allowContentAccess = false
            setGeolocationEnabled(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                // Returning true cancels the navigation.
                return !isAllowed(request.url)
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                if (!isAllowed(request.url, allowInline = true)) {
                    return WebResourceResponse(
                        "text/plain",
                        StandardCharsets.UTF_8.name(),
                        ByteArrayInputStream("Blocked".toByteArray(StandardCharsets.UTF_8)),
                    )
                }
                return super.shouldInterceptRequest(view, request)
            }
        }

        val target = safeTarget(intent.getStringExtra(EXTRA_TARGET) ?: DEFAULT_TARGET)
        webView.loadUrl(resolveUrl(target))
    }

    private fun safeTarget(target: String): String {
        val normalized = target.replace("\\", "/").removePrefix("./").removePrefix("/")
        val segments = normalized.split("/")
        return if (normalized.isBlank() || segments.any { it == ".." || it == "." }) {
            DEFAULT_TARGET
        } else {
            normalized
        }
    }

    private fun resolveUrl(target: String): String =
        if (baseUrl.isBlank()) {
            "file:///android_asset/webview-assets/$target"
        } else {
            "${baseUrl.trimEnd('/')}/webview-assets/$target"
        }

    private fun isAllowed(uri: Uri, allowInline: Boolean = false): Boolean {
        val scheme = uri.scheme?.lowercase(java.util.Locale.ROOT) ?: return false
        if (scheme == "about") return uri.schemeSpecificPart == "blank"
        if (scheme == "data" || scheme == "blob" || scheme == "assets") {
            return allowInline || baseUrl.isBlank()
        }

        val path = uri.path.orEmpty()
        if (baseUrl.isBlank()) {
            return scheme == "file" && path.startsWith("/android_asset/webview-assets/")
        }

        val host = uri.host?.lowercase(java.util.Locale.ROOT) ?: return false
        val allowedHost = Uri.parse(baseUrl).host?.lowercase(java.util.Locale.ROOT)
        val assetPath = path.startsWith("/webview-assets/")
        val ownOrigin = scheme == "https" && host == allowedHost && assetPath
        val localhost = scheme == "http" && (host == "localhost" || host == "127.0.0.1") && assetPath
        return ownOrigin || localhost
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    companion object {
        const val EXTRA_TARGET = "webview_target"
        const val EXTRA_BASE_URL = "webview_base_url"
        const val DEFAULT_TARGET = "index.html?lang=en"

        // Leave empty for offline assets. Override per intent with EXTRA_BASE_URL.
        private const val BASE_URL = ""
    }
}
