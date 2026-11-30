# Native WebView hosts

This repository does not contain Android or iOS projects. These folders hold
drop-in host code for apps that want to embed the self-hosted bundles in
`public/webview-assets/`.

- [Android](android/README.md) — `WebActivity.kt`, layout, manifest snippet, network security config
- [iOS](ios/README.md) — `WebViewController.swift`, Info.plist snippet

Both hosts:

- load the local `index.html` launcher by default;
- allow only the asset origin (plus localhost for development);
- cancel external links and block non-allow-listed resource requests;
- reject `..` path traversal in the target string;
- keep JavaScript on, but disable geolocation, content access, and auto-opened windows.

Generate the bundles with:

```powershell
npm run webview:assets
```
