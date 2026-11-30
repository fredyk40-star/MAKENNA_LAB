import UIKit
import WebKit

/// Locked-down WebView host for the bundles in public/webview-assets/.
///
/// Offline: add public/webview-assets/ to the app bundle as a folder reference
///          and pass baseURL: nil.
/// Online:  pass your deployed origin, e.g. "https://makenna-lab.vercel.app".
///
/// Every navigation is checked. External links are cancelled, not opened in Safari.
final class WebViewController: UIViewController, WKNavigationDelegate {
    private let webView = WKWebView(frame: .zero)
    private let target: String
    private let baseURL: String?

    init(target: String = "index.html?lang=en", baseURL: String? = nil) {
        self.target = target
        self.baseURL = baseURL
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func viewDidLoad() {
        super.viewDidLoad()

        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])

        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        if #available(iOS 14.0, *) {
            webView.configuration.defaultWebpagePreferences.allowsContentJavaScript = true
        } else {
            webView.configuration.preferences.javaScriptEnabled = true
        }

        let safe = safeTarget(target)
        if let baseURL, let url = URL(string: "\(baseURL)/webview-assets/\(safe)") {
            webView.load(URLRequest(url: url))
        } else if let root = Bundle.main.url(forResource: "webview-assets", withExtension: nil) {
            webView.loadFileURL(root.appendingPathComponent(safe), allowingReadAccessTo: root)
        } else {
            webView.load(URLRequest(url: URL(string: "about:blank")!))
        }
    }

    // MARK: - WKNavigationDelegate

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        decisionHandler(isAllowed(url) ? .allow : .cancel)
    }

    private func safeTarget(_ target: String) -> String {
        let parts = target.replacingOccurrences(of: "\\", with: "/")
            .split(separator: "/")
            .map(String.init)
        guard !parts.isEmpty, !parts.contains(".."), !parts.contains(".") else {
            return "index.html?lang=en"
        }
        return parts.joined(separator: "/")
    }

    private func isAllowed(_ url: URL) -> Bool {
        if url.absoluteString == "about:blank" { return true }
        guard let scheme = url.scheme?.lowercased() else { return false }

        // Inline resources used by the bundled games.
        if scheme == "data" || scheme == "blob" || scheme == "assets" { return true }

        if baseURL == nil {
            return scheme == "file" && url.path.contains("/webview-assets/")
        }

        guard let allowed = URL(string: baseURL!),
              let allowedScheme = allowed.scheme?.lowercased(),
              let allowedHost = allowed.host?.lowercased(),
              let host = url.host?.lowercased() else { return false }

        let path = url.path.removingPercentEncoding ?? url.path
        let assetPath = path.hasPrefix("/webview-assets/")
        let ownOrigin = scheme == allowedScheme && host == allowedHost && assetPath
        let localhost = scheme == "http" && (host == "localhost" || host == "127.0.0.1") && assetPath
        return ownOrigin || localhost
    }
}
