# iOS WKWebView wiring

There is no native iOS project in this repository. This file is a drop-in
source for an existing app.

## 1. Add the file

Copy `WebViewController.swift` into your app target.

## 2. Add the assets

In Xcode, choose **Add Files to "<App>"**, select `public/webview-assets/`, and
tick **Create folder references** (blue folder). The folder must be named
`webview-assets` at the bundle root.

## 3. Present the controller

Offline:

```swift
let vc = WebViewController(target: "index.html?lang=en", baseURL: nil)
present(vc, animated: true)
```

Online:

```swift
let vc = WebViewController(
    target: "phet/fraction-matcher/index.html",
    baseURL: "https://makenna-lab.vercel.app"
)
present(vc, animated: true)
```

Merge `Info.plist.snippet` into `Info.plist` only if you need the localhost
development mode. Production HTTPS needs no ATS exceptions.

## 4. What the guard allows

- `file://.../webview-assets/...` in offline mode
- `data:`, `blob:`, and `assets://` inline resources
- `https://<your origin>/webview-assets/...` in online mode
- `http://localhost/...` and `http://127.0.0.1/...` on the asset path

All other navigation is cancelled, so external links cannot open Safari.
