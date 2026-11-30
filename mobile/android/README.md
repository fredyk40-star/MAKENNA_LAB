# Android WebView wiring

There is no native Android module in this repository. These files are
drop-in sources for an existing Android app.

## 1. Copy the files

| File | Destination |
|---|---|
| `WebActivity.kt` | `app/src/main/java/com/makenna/lab/webview/WebActivity.kt` |
| `activity_web.xml` | `app/src/main/res/layout/activity_web.xml` |
| `network_security_config.xml` | `app/src/main/res/xml/network_security_config.xml` |

Merge `AndroidManifest.snippet.xml` into `app/src/main/AndroidManifest.xml`.

## 2. Choose a mode

### Offline (recommended for kiosk/child devices)

```powershell
Copy-Item -Recurse public\webview-assets app\src\main\assets\webview-assets
```

Start with no base URL:

```kotlin
val intent = Intent(this, WebActivity::class.java)
intent.putExtra(WebActivity.EXTRA_TARGET, "index.html?lang=en")
startActivity(intent)
```

### Online

```kotlin
val intent = Intent(this, WebActivity::class.java)
intent.putExtra(WebActivity.EXTRA_BASE_URL, "https://makenna-lab.vercel.app")
intent.putExtra(WebActivity.EXTRA_TARGET, "phet/fraction-matcher/index.html")
startActivity(intent)
```

You can also hard-code `BASE_URL` in `WebActivity.kt`. Keep it HTTPS-only in
production; the included network security config permits cleartext only for
`localhost` and `127.0.0.1`.

## 3. What the guard blocks

`WebActivity` checks both navigations and resource requests. Allowed targets are:

- `file:///android_asset/webview-assets/...` in offline mode
- `assets://...` inline resources in offline mode
- `data:` / `blob:` inline resources
- `https://<your origin>/webview-assets/...` in online mode
- `http://localhost/...` and `http://127.0.0.1/...` on the asset path

Everything else — including store badges, privacy links, social links, and
`tel:` / `mailto:` — is cancelled.
