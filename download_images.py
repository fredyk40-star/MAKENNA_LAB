import os
import urllib.request

# Maps each word filename to its Unicode codepoint on Google's open-source Noto Emoji PNG CDN
WORD_ICONS = {
    "apple": "1f34e",
    "ant": "1f41c",
    "ball": "26bd",
    "banana": "1f34c",
    "cat": "1f431",
    "car": "1f697",
    "dog": "1f436",
    "drum": "1f941",
    "elephant": "1f418",
    "egg": "1f95a",
    "fish": "1f41f",
    "frog": "1f438",
    "goat": "1f410",
    "grapes": "1f347",
    "hat": "1f452",
    "house": "1f3e0",
    "igloo": "1f3d4",
    "insect": "1f41b",
    "jar": "1fad9",
    "juice": "1f9c3",
    "kite": "1fa81",
    "key": "1f511",
    "lion": "1f981",
    "leaf": "1f343",
    "mango": "1f96d",
    "moon": "1f319",
    "nest": "1fab9",
    "net": "1f945",
    "orange": "1f34a",
    "owl": "1f989",
    "pencil": "270f",
    "pig": "1f437",
    "queen": "1f478",
    "quilt": "1f6cf",
    "rabbit": "1f430",
    "rainbow": "1f308",
    "sun": "2600",
    "star": "2b50",
    "tree": "1f333",
    "tiger": "1f42f",
    "umbrella": "2602",
    "uniform": "1f455",
    "van": "1f690",
    "violin": "1f3bb",
    "water": "1f4a7",
    "whale": "1f433",
    "xylophone": "1f3b6",
    "xray": "1fa7b",
    "yam": "1f360",
    "yoyo": "1fa80",
    "zebra": "1f993",
    "zipper": "1f910",
}

BASE_URL = "https://raw.githubusercontent.com/googlefonts/noto-emoji/main/2D/png/128/emoji_u{code}.png"

def main():
    os.makedirs("public/images", exist_ok=True)
    for name, code in WORD_ICONS.items():
        url = BASE_URL.format(code=code)
        dest = os.path.join("public/images", f"{name}.png")
        try:
            urllib.request.urlretrieve(url, dest)
            print(f"Downloaded {dest}")
        except Exception as e:
            print(f"Skipped {name} ({url}): {e}")

if __name__ == "__main__":
    main()