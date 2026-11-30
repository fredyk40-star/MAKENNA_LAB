# Kid-safe WebView apps (ages 6–8)

Self-hosted, ad-free, no-login HTML apps for embedding in a locked-down WebView.
They are **separate** from MAKENNA LAB's own KG activities.

## Bundles

| Bundle | Source | License | Path |
|---|---|---|---|
| Blockly Games | https://github.com/blockly-games/blockly-games | Apache-2.0 | `blockly-games/index.html` |
| Fraction Matcher | https://phet.colorado.edu/en/simulation/fraction-matcher | CC BY-NC 4.0 | `phet/fraction-matcher/index.html` |
| Energy Forms and Changes | https://phet.colorado.edu/en/simulation/energy-forms-and-changes | CC BY-NC 4.0 | `phet/energy-forms-and-changes/index.html` |
| Wave Interference | https://phet.colorado.edu/en/simulation/wave-interference | CC BY-NC 4.0 | `phet/wave-interference/index.html` |
| Song Maker | https://github.com/googlecreativelab/chrome-music-lab | Apache-2.0 | `chrome-music-lab/song-maker/index.html` |

`public/webview-assets/` is generated. Do not edit it by hand. `vendor/` is
ignored by git and holds only the downloaded source bundles.

> **PhET licensing:** PhET simulations are CC BY-NC 4.0. They may be used and
> redistributed for **non-commercial** purposes with the required attribution.
> Confirm permissions before shipping them in a paid product. Attribution is
> included at `public/webview-assets/phet/ATTRIBUTION.txt` and in the launcher's
> "Attribution & licenses" page.

Chrome Music Lab's public repository does not include a self-contained `rhythm`
client, so only Song Maker is bundled. The local page strips the upstream
analytics, Google Fonts, and cookie-consent scripts; the game itself is the
official built client.

## 1. Fetch the sources

The Blockly Games repository is ~836 MB and shallow clones often fail with
`RPC failed; curl 56 Recv failure`. Use the ZIP instead.

```powershell
New-Item -ItemType Directory -Force vendor | Out-Null

# Blockly Games
Remove-Item -Recurse -Force vendor\blockly-games -ErrorAction SilentlyContinue
Invoke-WebRequest `
  -Uri "https://github.com/blockly-games/blockly-games/archive/refs/heads/master.zip" `
  -OutFile "vendor\blockly-games-master.zip"
Expand-Archive -Path "vendor\blockly-games-master.zip" -DestinationPath vendor -Force
Rename-Item -LiteralPath "vendor\blockly-games-master" -NewName "blockly-games" -Force

# Blockly Games generated bundles (not included in the source ZIP).
# The launcher forces ?lang=en, so only the English pack is needed.
$apps = @("index", "maze", "puzzle", "bird", "movie", "music", "pond/duck", "pond/tutor", "turtle", "gallery")
foreach ($app in $apps) {
  $dir = "vendor\blockly-games\appengine\$app\generated"
  New-Item -ItemType Directory -Force "$dir\msg" | Out-Null
  Invoke-WebRequest -Uri "https://blockly-games.appspot.com/$app/generated/compressed.js" -OutFile "$dir\compressed.js"
  Invoke-WebRequest -Uri "https://blockly-games.appspot.com/$app/generated/msg/en.js" -OutFile "$dir\msg\en.js"
}

# The ZIP also omits appengine/third-party/blockly/media. The generated bundles
# request click.mp3, disconnect.wav, delete.mp3, sprites.png, and related files.
$media = @("handclosed.cur", "handdelete.cur", "handopen.cur", "click.mp3", "click.ogg", "click.wav", "delete.mp3", "delete.ogg", "delete.wav", "disconnect.mp3", "disconnect.ogg", "disconnect.wav", "quote0.png", "quote1.png", "sprites.png")
$mediaDir = "vendor\blockly-games\appengine\third-party\blockly\media"
New-Item -ItemType Directory -Force -Path $mediaDir | Out-Null
foreach ($file in $media) {
  Invoke-WebRequest -Uri "https://blockly-games.appspot.com/third-party/blockly/media/$file" -OutFile "$mediaDir\$file"
}

# PhET single-file HTML5 sims
$sims = @("fraction-matcher", "energy-forms-and-changes", "wave-interference")
foreach ($sim in $sims) {
  New-Item -ItemType Directory -Force "vendor\phet\$sim" | Out-Null
  Invoke-WebRequest `
    -Uri "https://phet.colorado.edu/sims/html/$sim/latest/${sim}_all.html" `
    -OutFile "vendor\phet\$sim\index.html"
}

# Chrome Music Lab Song Maker built client
New-Item -ItemType Directory -Force "vendor\chrome-music-lab\song-maker\build" | Out-Null
Invoke-WebRequest `
  -Uri "https://musiclab.chromeexperiments.com/Song-Maker/client/build/Main.js" `
  -OutFile "vendor\chrome-music-lab\song-maker\build\Main.js"
Invoke-WebRequest `
  -Uri "https://raw.githubusercontent.com/googlecreativelab/chrome-music-lab/master/LICENSE" `
  -OutFile "vendor\chrome-music-lab\LICENSE"
```

`Rename-Item` needs `-LiteralPath` for the source path and only a **name** for
`-NewName`. Passing a full path is what caused the earlier rename error.

For bash/macOS, the Blockly step is:

```bash
mkdir -p vendor
curl -L -o vendor/blockly-games-master.zip \
  https://github.com/blockly-games/blockly-games/archive/refs/heads/master.zip
unzip -q vendor/blockly-games-master.zip -d vendor
mv vendor/blockly-games-master vendor/blockly-games

for app in index maze puzzle bird movie music pond/duck pond/tutor turtle gallery; do
  mkdir -p "vendor/blockly-games/appengine/$app/generated/msg"
  curl -L -o "vendor/blockly-games/appengine/$app/generated/compressed.js" \
    "https://blockly-games.appspot.com/$app/generated/compressed.js"
  curl -L -o "vendor/blockly-games/appengine/$app/generated/msg/en.js" \
    "https://blockly-games.appspot.com/$app/generated/msg/en.js"
done

media="handclosed.cur handdelete.cur handopen.cur click.mp3 click.ogg click.wav delete.mp3 delete.ogg delete.wav disconnect.mp3 disconnect.ogg disconnect.wav quote0.png quote1.png sprites.png"
mkdir -p vendor/blockly-games/appengine/third-party/blockly/media
for file in $media; do
  curl -L -o "vendor/blockly-games/appengine/third-party/blockly/media/$file" \
    "https://blockly-games.appspot.com/third-party/blockly/media/$file"
done
```

Nothing is downloaded automatically by the copy script.

## 2. Generate the public bundles

```powershell
npm run webview:assets
```

Optional overrides:

```powershell
$env:BLOCKLY_GAMES_DIR = "C:\path\to\blockly-games"
$env:PHET_DIR = "C:\path\to\phet"
$env:PHET_SIMS = "fraction-matcher,wave-interference"
$env:MUSIC_LAB_DIR = "C:\path\to\chrome-music-lab"
$env:WEBVIEW_PATCH_CSP = "0"   # disable CSP injection (on by default)
npm run webview:assets
```

Result:

```text
public/webview-assets/
  index.html                  <- launcher
  manifest.json
  ATTRIBUTION.html
  licenses/
  phet/ATTRIBUTION.txt
  blockly-games/...
  phet/<sim>/index.html
  chrome-music-lab/song-maker/index.html
```

CSP meta tags are applied by default. If a bundle misbehaves, start with
`WEBVIEW_PATCH_CSP=0` to confirm the CSP is the cause, then loosen only the
failing directive rather than disabling it permanently.

The generated pages are also sanitized:

- `frame-ancestors` is **not** put in a CSP `<meta>` tag because browsers ignore
  it there. Framing is controlled by the native WebView host and the app's HTTP
  headers instead.
- Blockly's unsupported `target-densitydpi` viewport key is removed.
- Blockly launcher links and native default targets use `?lang=en` so the
  bundled English message pack is used instead of requesting a missing language.

## 3. Native WebView hosts

There is no native project in this repo. Use the drop-in files in `mobile/`.

### Android

See [`mobile/android/README.md`](../mobile/android/README.md).

- Copy `WebActivity.kt` into `app/src/main/java/com/makenna/lab/webview/`.
- Copy `activity_web.xml` into `res/layout/`.
- Copy `network_security_config.xml` into `res/xml/` and merge the manifest snippet.
- Offline: copy `public/webview-assets/` into `app/src/main/assets/webview-assets/`.
- Online: pass `EXTRA_BASE_URL` with your deployed origin (HTTPS in production).

### iOS

See [`mobile/ios/README.md`](../mobile/ios/README.md).

- Copy `WebViewController.swift` into the app target.
- Add `public/webview-assets/` as a blue folder reference named `webview-assets`.
- Present `WebViewController(target: "index.html", baseURL: nil)` for offline.
- For online, pass your deployed origin as `baseURL`.

Both hosts allow only:

- asset files (`file://` / `assets://`) in offline mode;
- `data:` and `blob:` inline resources;
- `https://<your origin>/webview-assets/...` in online mode;
- `http://localhost/...` and `http://127.0.0.1/...` for development.

Everything else is cancelled; external links never open a browser.

## 4. Verification checklist

| Test | Expected |
|---|---|
| Launcher loads | `index.html` shows five bundle cards |
| Each bundle opens | Game renders; no network-error dialog |
| Offline | Airplane mode on; game still works |
| External link tap | Nothing happens; kid stays inside WebView |
| Path traversal intent | Falls back to `index.html` |
| CSP | No console errors about blocked script sources |
| Touch targets | Buttons at least 44 pt / 48 dp |

After regenerating assets, serve them once and smoke-test:

```powershell
npm run start -- -p 3202
curl.exe -s -o NUL -w "%{http_code}\n" http://localhost:3202/webview-assets/index.html
curl.exe -s -o NUL -w "%{http_code}\n" http://localhost:3202/webview-assets/manifest.json
```

## 5. Notes

- Keep third-party bundles unmodified except for the generated CSP meta tag and
  the local Song Maker wrapper page.
- Re-run `npm run webview:assets` after updating anything in `vendor/`.
- Licensing/attribution must still be reviewed by the project owner before a
  production release, especially the non-commercial PhET restriction.
