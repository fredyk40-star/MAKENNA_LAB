from __future__ import annotations

import argparse
import html
import json
import posixpath
import re
import shutil
import subprocess
import tempfile
import unicodedata
import zipfile
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from typing import Any
from xml.etree import ElementTree

import cv2
import numpy as np
import pypdfium2 as pdfium
from pypdf import PdfReader
from rapidocr import RapidOCR


ROOT = Path(__file__).resolve().parents[1]
STORIES_DIR = ROOT / "public" / "stories"
MAX_ARCHIVE_MEMBERS = 2_000
MAX_ARCHIVE_BYTES = 100 * 1024 * 1024
MIN_STORY_PAGES = 3
SUPPORTED_IMAGES = {".jpg", ".jpeg", ".png"}
LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/"
LICENSE_URL_IGO = "https://creativecommons.org/licenses/by/4.0/igo/"

QUIZZES: dict[str, list[dict[str, Any]]] = {
    "the-lost-doll-with-audio-1": [
        {
            "question": "What is Abi looking for?",
            "options": ["Her doll", "A book", "Her shoes", "A ball"],
            "answer": "Her doll",
        },
        {
            "question": "Where does Abi look inside the house?",
            "options": ["The kitchen", "The garden", "The school", "The bus"],
            "answer": "The kitchen",
        },
        {
            "question": "Which animal says “Meow”?",
            "options": ["The cat", "The dog", "The chicken", "The goat"],
            "answer": "The cat",
        },
    ],
    "rain": [
        {
            "question": "What gives us water?",
            "options": ["Rain", "The sun", "The wind", "A fire"],
            "answer": "Rain",
        },
        {
            "question": "What does the narrator enjoy doing with water?",
            "options": [
                "Playing with water",
                "Sleeping indoors",
                "Eating lunch",
                "Reading a book",
            ],
            "answer": "Playing with water",
        },
        {
            "question": "What is the father doing?",
            "options": [
                "Fixing the narrator’s hair",
                "Cooking dinner",
                "Washing the car",
                "Planting a tree",
            ],
            "answer": "Fixing the narrator’s hair",
        },
    ],
}

ADAPTED_PDF_STORIES: dict[str, dict[str, Any]] = {
    "everyone-eats": {
        "title": "Everyone Eats",
        "credit": (
            "Everyone Eats, written by All Children Reading Cambodia. Illustrations "
            "by Chhuon Sambte; The Asia Foundation, 2018. Published on StoryWeaver "
            "by Asia Foundation. CC BY 4.0."
        ),
        "adaptationNote": (
            "The supplied PDF contains illustrations and credits but no readable "
            "page narration. Page narration and quiz added by Makenna Lab, based "
            "on the illustrations and printed image captions; this is an adaptation."
        ),
        "pages": [
            {"sourcePageNumber": 3, "text": "A cow stands in a sunny field. It is time for a meal."},
            {"sourcePageNumber": 4, "text": "The cow chews hay. Hay is food for this cow."},
            {"sourcePageNumber": 5, "text": "A rooster walks through the field, looking for food."},
            {"sourcePageNumber": 6, "text": "The rooster pecks at corn scattered on the ground."},
            {"sourcePageNumber": 7, "text": "A horse waits beside a fence in the grassy field."},
            {"sourcePageNumber": 8, "text": "The horse eats a banana stem."},
            {"sourcePageNumber": 9, "text": "An elephant stands among the fields and trees."},
            {"sourcePageNumber": 10, "text": "The elephant munches on sugarcane."},
            {"sourcePageNumber": 11, "text": "A lion rests in the grass."},
            {"sourcePageNumber": 12, "text": "The lion eats meat. Lions are carnivores."},
            {"sourcePageNumber": 13, "text": "The animals eat different kinds of food."},
            {"sourcePageNumber": 14, "text": "The lion is shown with its meal. It is a meat-eating animal."},
            {"sourcePageNumber": 15, "text": "Animals stand together in the field, with their shadows beside them."},
        ],
        "questions": [
            {
                "question": "What does the cow chew?",
                "options": ["Hay", "Corn", "Meat", "Sugarcane"],
                "answer": "Hay",
            },
            {
                "question": "What does the rooster peck at?",
                "options": ["Corn", "Banana stem", "Hay", "Meat"],
                "answer": "Corn",
            },
            {
                "question": "Which animal eats a banana stem?",
                "options": ["The horse", "The lion", "The cow", "The rooster"],
                "answer": "The horse",
            },
            {
                "question": "What does the elephant munch on?",
                "options": ["Sugarcane", "Corn", "Hay", "Meat"],
                "answer": "Sugarcane",
            },
            {
                "question": "Which animal is a carnivore?",
                "options": ["The lion", "The cow", "The horse", "The rooster"],
                "answer": "The lion",
            },
        ],
    },
    "my-home": {
        "title": "My Home",
        "credit": (
            "My Home, original story by Rukmini Banerji; English translation by "
            "Manisha Chaudhry; illustrations by Rajeev Verma 'Banjara'. Pratham "
            "Books, 2007. CC BY 4.0."
        ),
        "adaptationNote": (
            "The supplied PDF contains illustrations and credits but no readable "
            "page narration. Page narration and quiz added by Makenna Lab, based "
            "on the illustrations and printed image captions; this is an adaptation."
        ),
        "pages": [
            {"sourcePageNumber": 4, "text": "A girl smiles at the entrance to her home. Trees and plants grow around the yard."},
            {"sourcePageNumber": 5, "text": "Inside, a man reads while a woman watches the baby play."},
            {"sourcePageNumber": 6, "text": "Shoes and sandals are lined up neatly near the door."},
            {"sourcePageNumber": 7, "text": "Buckets and pots sit near a water tap."},
            {"sourcePageNumber": 8, "text": "Clothes hang beside a cupboard, ready to wear."},
            {"sourcePageNumber": 9, "text": "A sofa makes a place for people to sit and rest."},
            {"sourcePageNumber": 10, "text": "Mats are kept beside a cupboard."},
            {"sourcePageNumber": 11, "text": "A motorcycle is parked outside the house."},
            {"sourcePageNumber": 12, "text": "A helmet rests on top of a cupboard."},
            {"sourcePageNumber": 13, "text": "An older woman opens a trunk."},
            {"sourcePageNumber": 14, "text": "Pots and food are ready in the kitchen."},
            {"sourcePageNumber": 15, "text": "Blankets cover the bed."},
            {"sourcePageNumber": 16, "text": "An older woman rests on the floor."},
            {"sourcePageNumber": 17, "text": "People sit together and share a meal at the table."},
            {"sourcePageNumber": 18, "text": "The family enjoys flying a kite together."},
        ],
        "questions": [
            {
                "question": "What is lined up near the door?",
                "options": ["Shoes and sandals", "Pots and pans", "Books and paper", "Blankets and pillows"],
                "answer": "Shoes and sandals",
            },
            {
                "question": "What is beside the water tap?",
                "options": ["Buckets and pots", "A sofa", "A motorcycle", "A kite"],
                "answer": "Buckets and pots",
            },
            {
                "question": "What does the older woman open?",
                "options": ["A trunk", "A window", "A cupboard door", "A gate"],
                "answer": "A trunk",
            },
            {
                "question": "Where do people share a meal?",
                "options": ["At the table", "On the roof", "Beside the tap", "On the road"],
                "answer": "At the table",
            },
            {
                "question": "What does the family fly together?",
                "options": ["A kite", "A balloon", "A paper plane", "A flag"],
                "answer": "A kite",
            },
        ],
    },
    "the-little-goat": {
        "title": "The Little Goat",
        "credit": (
            "The Little Goat, written by Kaithong Mavongsa. Published by Room to "
            "Read / Let's Read; The Asia Foundation, 2021. The supplied PDF does "
            "not identify the illustrator. CC BY 4.0 IGO."
        ),
        "adaptationNote": (
            "The supplied PDF contains one printed narration line. Other page "
            "narration and quiz added by Makenna Lab from the illustrations; "
            "this is an adaptation, not an official translation."
        ),
        "pages": [
            {"sourcePageNumber": 3, "text": "A little white goat runs along a path near the houses. It has wandered away from home."},
            {"sourcePageNumber": 4, "text": "The goat reaches a quiet woodland place and rests on the grass."},
            {"sourcePageNumber": 5, "text": "By a fence, the little goat meets a large cow."},
            {"sourcePageNumber": 6, "text": "Under a leafy tree, the goat looks up at a bright bird."},
            {"sourcePageNumber": 7, "text": "The goat reaches a pond with lily pads and bends near the water."},
            {"sourcePageNumber": 8, "text": "Near a thatched home, the goat sees a rooster and hens."},
            {"sourcePageNumber": 9, "text": "At last, the little goat finds its mother. \"Baa, baa, baa! I am so happy to see my mom.\""},
        ],
        "questions": [
            {
                "question": "Which animal is the main character?",
                "options": ["A little goat", "A little cow", "A white hen", "A brown horse"],
                "answer": "A little goat",
            },
            {
                "question": "Which animal does the goat meet by a fence?",
                "options": ["A cow", "A lion", "A horse", "An elephant"],
                "answer": "A cow",
            },
            {
                "question": "Where does the goat bend near the water?",
                "options": ["At a pond", "In a kitchen", "On a bridge", "Beside a school"],
                "answer": "At a pond",
            },
            {
                "question": "Who does the little goat find at the end?",
                "options": ["Its mother", "A farmer", "A rooster", "A bird"],
                "answer": "Its mother",
            },
        ],
    },
}


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.text: list[str] = []
        self.images: list[str] = []
        self.ignored_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = dict(attrs)
        if tag in {"head", "script", "style"}:
            self.ignored_depth += 1
        if tag == "img" and attributes.get("src"):
            self.images.append(attributes["src"] or "")

    def handle_endtag(self, tag: str) -> None:
        if tag in {"head", "script", "style"} and self.ignored_depth:
            self.ignored_depth -= 1

    def handle_data(self, data: str) -> None:
        if not self.ignored_depth and data.strip():
            self.text.append(" ".join(data.split()))


def safe_member_path(name: str) -> PurePosixPath:
    normalized = name.replace("\\", "/")
    if normalized.endswith("/"):
        normalized = normalized[:-1]
    member = PurePosixPath(normalized)
    if (
        not normalized
        or normalized.startswith("/")
        or re.match(r"^[A-Za-z]:", normalized)
        or any(part in {"", ".", ".."} for part in normalized.split("/"))
    ):
        raise ValueError(f"Unsafe archive path: {name!r}")
    return member


def validate_tree(directory: Path) -> None:
    members = list(directory.rglob("*"))
    if len(members) > MAX_ARCHIVE_MEMBERS:
        raise ValueError(f"Archive contains more than {MAX_ARCHIVE_MEMBERS} entries.")
    total_bytes = 0
    for member in members:
        if member.is_symlink():
            raise ValueError(f"Archive contains a symbolic link: {member}")
        if member.is_file():
            total_bytes += member.stat().st_size
            if total_bytes > MAX_ARCHIVE_BYTES:
                raise ValueError(f"Extracted archive exceeds {MAX_ARCHIVE_BYTES} bytes.")


def extract_epub(archive: Path, destination: Path) -> None:
    destination.mkdir(parents=True, exist_ok=True)
    try:
        with zipfile.ZipFile(archive) as source:
            members = source.infolist()
            if len(members) > MAX_ARCHIVE_MEMBERS:
                raise ValueError(f"{archive.name} has too many archive entries.")
            if sum(member.file_size for member in members) > MAX_ARCHIVE_BYTES:
                raise ValueError(f"{archive.name} exceeds the extraction size limit.")
            for member in members:
                safe_member_path(member.filename)
                mode = member.external_attr >> 16
                if mode & 0o170000 == 0o120000:
                    raise ValueError(f"Archive contains a symbolic link: {member.filename}")
            bad_member = source.testzip()
            if bad_member:
                raise ValueError(f"Archive checksum failed for {bad_member}.")
            source.extractall(destination)
    except zipfile.BadZipFile:
        listing = subprocess.run(
            ["tar", "-tf", str(archive)],
            capture_output=True,
            check=True,
            text=True,
        ).stdout.splitlines()
        if len(listing) > MAX_ARCHIVE_MEMBERS:
            raise ValueError(f"{archive.name} has too many archive entries.")
        for name in listing:
            safe_member_path(name.rstrip("/"))
        details = subprocess.run(
            ["tar", "-tvf", str(archive)],
            capture_output=True,
            check=True,
            text=True,
        ).stdout.splitlines()
        if any(line[:1] in {"l", "h"} for line in details):
            raise ValueError(f"{archive.name} contains a link entry.")
        total_bytes = 0
        for line in details:
            fields = line.split(maxsplit=5)
            if len(fields) < 5 or not fields[4].isdigit():
                raise ValueError(f"Could not validate an entry size in {archive.name}.")
            total_bytes += int(fields[4])
        if total_bytes > MAX_ARCHIVE_BYTES:
            raise ValueError(f"{archive.name} exceeds the extraction size limit.")
        subprocess.run(
            ["tar", "-xf", str(archive), "-C", str(destination)],
            check=True,
        )
    validate_tree(destination)


def local_name(element: ElementTree.Element) -> str:
    return element.tag.rsplit("}", 1)[-1]


def read_epub_text(
    source: Path,
) -> tuple[str, str, str, list[dict[str, str]], str]:
    container_path = source / "META-INF" / "container.xml"
    container = ElementTree.fromstring(container_path.read_bytes())
    rootfile = next(
        element for element in container.iter() if local_name(element) == "rootfile"
    )
    opf_path = (source / rootfile.attrib["full-path"]).resolve()
    if source.resolve() not in opf_path.parents:
        raise ValueError("The EPUB package path escapes the extracted story folder.")
    package = ElementTree.fromstring(opf_path.read_bytes())
    metadata = next(
        element for element in package if local_name(element) == "metadata"
    )
    fields: dict[str, list[str]] = {}
    manifest: dict[str, str] = {}
    for element in metadata.iter():
        if element.text and element.text.strip():
            fields.setdefault(local_name(element), []).append(element.text.strip())
    for element in package.iter():
        if local_name(element) == "item":
            href = element.attrib.get("href")
            item_id = element.attrib.get("id")
            if href and item_id:
                item_path = posixpath.normpath(
                    posixpath.join(posixpath.dirname(rootfile.attrib["full-path"]), href)
                )
                if item_path.startswith("../") or item_path == "..":
                    raise ValueError(f"Unsafe EPUB manifest path: {href}")
                manifest[item_id] = item_path

    spine = [
        manifest[element.attrib["idref"]]
        for element in package.iter()
        if local_name(element) == "itemref"
        and element.attrib.get("idref") in manifest
    ]
    title = fields.get("title", [source.parent.name])[0]
    creator = ", ".join(fields.get("creator", []))
    publisher = ", ".join(fields.get("publisher", []))
    pages: list[dict[str, str]] = []
    for item_path in spine:
        page_file = source / Path(*PurePosixPath(item_path).parts)
        if not page_file.is_file() or page_file.suffix.lower() not in {".xhtml", ".html", ".htm"}:
            continue
        markup = page_file.read_text(encoding="utf-8", errors="replace")
        markup = re.sub(
            r"<!DOCTYPE\s+html\s*\[.*?\]\s*>|<!DOCTYPE[^>]*>",
            "",
            markup,
            flags=re.IGNORECASE | re.DOTALL,
        )
        parser = PageParser()
        parser.feed(markup)
        text = clean_text(" ".join(parser.text))
        image_path = ""
        if parser.images:
            relative_image = posixpath.normpath(
                posixpath.join(posixpath.dirname(item_path), parser.images[0])
            )
            if relative_image.startswith("../") or relative_image == "..":
                raise ValueError(f"Unsafe EPUB image path: {parser.images[0]}")
            image_file = source / Path(*PurePosixPath(relative_image).parts)
            if image_file.suffix.lower() in SUPPORTED_IMAGES and image_file.is_file():
                image_path = image_file.relative_to(source).as_posix()
        if image_path or text:
            pages.append({"text": text, "image": image_path})
    if not creator:
        for page in pages:
            creator_parts = re.findall(
                r"\b(Author|Illustrator|Translator):\s*(.+?)(?=\s+(?:Author|Illustrator|Translator):|$)",
                page["text"],
                flags=re.IGNORECASE,
            )
            if creator_parts:
                creator = "; ".join(
                    f"{role}: {name}" for role, name in creator_parts
                )
                break
    rights = " ".join(
        clean_text(" ".join(page_parser_text(page_file)))
        for page_file in source.rglob("*")
        if page_file.is_file() and page_file.suffix.lower() in {".xhtml", ".html", ".htm"}
    )
    return title, creator, publisher, pages, rights


def page_parser_text(page_file: Path) -> list[str]:
    markup = page_file.read_text(encoding="utf-8", errors="replace")
    markup = re.sub(
        r"<!DOCTYPE\s+html\s*\[.*?\]\s*>|<!DOCTYPE[^>]*>",
        "",
        markup,
        flags=re.IGNORECASE | re.DOTALL,
    )
    parser = PageParser()
    parser.feed(markup)
    return parser.text


def clean_text(text: str) -> str:
    text = html.unescape(text).replace("\xad", " ")
    text = text.replace("\ufffd", '"')
    text = re.sub(r"(?<=[.!?])\s+\d{1,2}\s*$", "", text)
    return re.sub(r"\s+", " ", text).strip(" \t\r\n-")


def resolve_pdf_title(metadata_title: str | None, cover_text: str, fallback: str) -> str:
    title = clean_text(metadata_title or "")
    if title:
        return title
    for line in cover_text.splitlines():
        candidate = clean_text(line)
        if candidate and not re.fullmatch(r"\d+\s*/\s*\d+", candidate):
            return candidate
    return clean_text(fallback)


def is_story_text(text: str, title: str = "") -> bool:
    normalized = (
        unicodedata.normalize("NFKD", text)
        .encode("ascii", "ignore")
        .decode("ascii")
        .casefold()
    )
    title_words = set(re.findall(r"[a-z0-9]+", title.casefold()))
    text_words = set(re.findall(r"[a-z0-9]+", normalized))
    if (
        len(text) < 6
        or (title and normalized.strip(" .!?") == title.casefold().strip(" .!?"))
        or (
            title_words
            and title_words.issubset(text_words)
            and not re.search(r"[.!?]", text)
            and len(text_words) <= len(title_words) + 3
        )
    ):
        return False
    if re.search(r"\b(author|illustrator|translator|level)\s*:", normalized):
        return False
    excluded = (
        "license",
        "creative commons",
        "released under",
        "story attribution",
        "images attributions",
        "illustration attributions",
        "this book was made possible",
        "this storybook received assistance",
        "brought to you by",
        "for more information",
        "contributing translators",
        "copyright",
        "original story",
        "wordless book",
        "level 1 book",
        "emergent reader",
        "eager to begin reading",
        "pratham books goes digital",
        "pratham books",
        "the asia foundation",
        "room to read",
        "african storybook",
        "let's read",
        "www.",
    )
    if any(marker in normalized for marker in excluded):
        return False
    return len(re.findall(r"[A-Za-z]{2,}", text)) >= 3


def recognized_license(text: str) -> str | None:
    normalized = text.replace("\xad", " ").replace("\u2011", "-")
    match = re.search(
        r"CC[\s-]*BY[\s-]*4(?:\s*\.\s*0)?(?:\s+IGO)?",
        normalized,
        flags=re.IGNORECASE,
    )
    if not match:
        return None
    return "CC BY 4.0 IGO" if "IGO" in match.group(0).upper() else "CC BY 4.0"


def license_url(license_name: str) -> str:
    return LICENSE_URL_IGO if license_name.endswith("IGO") else LICENSE_URL


def make_credit(text: str, title: str, creator: str, publisher: str, license_name: str) -> str:
    excerpt = ""
    for marker in ("Story Attribution:", "Original Story"):
        start = text.find(marker)
        if start >= 0:
            end_positions = [
                text.find(end_marker, start + len(marker))
                for end_marker in (
                    "Other Credits:",
                    "Images Attributions:",
                    "Illustration Attributions:",
                    "For full terms of use",
                )
            ]
            end = min(
                (position for position in end_positions if position >= 0),
                default=start + 650,
            )
            excerpt = clean_text(text[start:end])
            if len(excerpt) < len(marker) + 10:
                excerpt = ""
            break
    parts = [part for part in (creator, publisher, license_name) if part]
    credit = f"{title}. " + "; ".join(parts) + "."
    if excerpt:
        credit += f" Attribution: {excerpt}"
    return credit[:2_000]


def slugify(value: str) -> str:
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    value = value.casefold().replace("'", "").replace("’", "")
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", value)).strip("-")


def run_ocr(engine: RapidOCR, image: np.ndarray) -> str:
    result = engine(image)
    return clean_text(" ".join(result.txts or []))


def ocr_epub_pages(
    source: Path,
    pages: list[dict[str, str]],
    engine: RapidOCR,
    title: str,
) -> list[dict[str, str]]:
    result: list[dict[str, str]] = []
    for page in pages:
        text = page["text"]
        if not is_story_text(text, title) and page["image"]:
            raw = (source / Path(*PurePosixPath(page["image"]).parts)).read_bytes()
            if not raw:
                print(f"SKIP PAGE {page['image']}: the archive contains an empty image.")
                continue
            image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
            if image is None:
                raise ValueError(f"Could not decode story image {page['image']}.")
            text = run_ocr(engine, image)
        if is_story_text(text, title) and page["image"]:
            result.append({"text": text, "image": page["image"]})
    return result


def ocr_pdf(
    pdf_path: Path,
    slug: str,
    engine: RapidOCR | None,
    destination: Path,
    image_only_page_numbers: set[int] | None = None,
) -> tuple[str, str, str, list[dict[str, Any]], str]:
    reader = PdfReader(pdf_path)
    cover = reader.pages[0].extract_text() or ""
    metadata = reader.metadata
    metadata_title = str(metadata.title) if metadata and metadata.title else None
    title = resolve_pdf_title(
        metadata_title,
        cover,
        pdf_path.stem.replace("-", " ").title(),
    )
    creator = clean_text(str(metadata.author)) if metadata and metadata.author else ""
    publisher = ""
    document = pdfium.PdfDocument(pdf_path)
    pages: list[dict[str, Any]] = []
    rights_text: list[str] = []
    image_directory = destination / "images"
    for page_index in range(len(document)):
        page_number = page_index + 1
        is_adapted_image_page = (
            image_only_page_numbers is not None
            and page_number in image_only_page_numbers
        )
        pdf_page = document[page_index]
        pil_image = None
        recognized = ""
        if (engine is not None and not is_adapted_image_page) or is_adapted_image_page:
            bitmap = pdf_page.render(scale=1.5)
            pil_image = bitmap.to_pil().convert("RGB")
            if engine is not None and not is_adapted_image_page:
                image = np.asarray(pil_image)[:, :, ::-1].copy()
                recognized = run_ocr(engine, image)
        extracted = clean_text(reader.pages[page_index].extract_text() or "")
        if extracted:
            rights_text.append(extracted)
        if recognized:
            rights_text.append(recognized)
        text = extracted if is_story_text(extracted, title) else recognized
        in_story_region = page_index > 1 and page_index < len(document) - 3
        should_save_page = is_adapted_image_page or (
            image_only_page_numbers is None
            and in_story_region
            and is_story_text(text, title)
        )
        if should_save_page:
            if pil_image is None:
                bitmap = pdf_page.render(scale=1.5)
                pil_image = bitmap.to_pil().convert("RGB")
            image_directory.mkdir(parents=True, exist_ok=True)
            image_name = f"page-{page_number:02d}.png"
            pil_image.save(image_directory / image_name, format="PNG")
            pages.append(
                {
                    "text": text,
                    "image": f"/stories/{slug}/images/{image_name}",
                    "sourcePageNumber": page_number,
                }
            )
    return title, creator, publisher, pages, clean_text(" ".join(rights_text))


def archive_sources() -> list[Path]:
    return sorted(
        source
        for source in STORIES_DIR.iterdir()
        if source.is_file() and source.suffix.lower() in {".zip", ".epub", ".pdf"}
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Extract GDL books, recognize page text locally, and create story JSON."
    )
    parser.add_argument(
        "--no-ocr",
        action="store_true",
        help="Skip OCR and use embedded text plus any curated picture-story pages.",
    )
    parser.add_argument(
        "--only-pdf",
        action="store_true",
        help="Process only PDF books in public/stories.",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Replace story JSON files generated by an earlier import run.",
    )
    args = parser.parse_args()
    engine = None if args.no_ocr else RapidOCR()
    pending: list[dict[str, Any]] = []

    sources = archive_sources()
    if args.only_pdf:
        sources = [source for source in sources if source.suffix.lower() == ".pdf"]

    for source_file in sources:
        slug = slugify(source_file.stem)
        if not slug:
            raise ValueError(f"Could not create a story ID from {source_file.name}.")
        story_folder = STORIES_DIR / slug
        json_path = STORIES_DIR / f"{slug}.json"
        if json_path.exists() and not args.overwrite:
            print(f"SKIP {source_file.name}: {json_path.name} already exists.")
            continue

        with tempfile.TemporaryDirectory(prefix="makenna-story-") as temporary:
            staging = Path(temporary)
            try:
                adaptation = None
                if source_file.suffix.lower() == ".pdf":
                    adaptation = ADAPTED_PDF_STORIES.get(slug)
                    image_page_numbers = (
                        {page["sourcePageNumber"] for page in adaptation["pages"]}
                        if adaptation
                        else None
                    )
                    title, creator, publisher, pages, rights = ocr_pdf(
                        source_file,
                        slug,
                        engine,
                        staging,
                        image_only_page_numbers=image_page_numbers,
                    )
                    if adaptation:
                        title = adaptation["title"]
                        rendered_pages = {
                            page["sourcePageNumber"]: page for page in pages
                        }
                        expected_page_numbers = {
                            page["sourcePageNumber"] for page in adaptation["pages"]
                        }
                        missing_pages = expected_page_numbers - rendered_pages.keys()
                        if missing_pages:
                            missing = ", ".join(str(number) for number in sorted(missing_pages))
                            raise ValueError(
                                f"{source_file.name} is missing adapted image pages: {missing}."
                            )
                        pages = [
                            {
                                "text": page["text"],
                                "image": rendered_pages[page["sourcePageNumber"]]["image"],
                            }
                            for page in adaptation["pages"]
                        ]
                else:
                    existing_epub = story_folder / "source"
                    if (
                        existing_epub.is_dir()
                        and (existing_epub / "META-INF" / "container.xml").is_file()
                    ):
                        validate_tree(existing_epub)
                        epub_root = existing_epub
                    elif story_folder.exists():
                        print(
                            f"SKIP {source_file.name}: {story_folder} exists but is not "
                            "a complete extracted EPUB."
                        )
                        continue
                    else:
                        epub_root = staging / "epub"
                        extract_epub(source_file, epub_root)
                    title, creator, publisher, pages, rights = read_epub_text(epub_root)
                    if engine is not None:
                        pages = ocr_epub_pages(epub_root, pages, engine, title)

                license_name = recognized_license(rights)
                if not license_name:
                    print(f"SKIP {source_file.name}: no explicit CC BY 4.0 notice found.")
                    continue
                valid_pages = [
                    page
                    for page in pages
                    if page["image"] and is_story_text(page["text"], title)
                ]
                if len(valid_pages) < MIN_STORY_PAGES:
                    print(
                        f"EXTRACT ONLY {source_file.name}: found {len(valid_pages)} "
                        f"readable story pages; {MIN_STORY_PAGES} required for a reader."
                    )
                if source_file.suffix.lower() == ".pdf":
                    if len(valid_pages) >= MIN_STORY_PAGES:
                        shutil.copytree(staging, story_folder, dirs_exist_ok=True)
                else:
                    if not (story_folder / "source").exists():
                        story_folder.mkdir(parents=True, exist_ok=True)
                        shutil.copytree(epub_root, story_folder / "source")
                    valid_pages = [
                        {
                            "text": page["text"],
                            "image": f"/stories/{slug}/source/{page['image']}",
                        }
                        for page in valid_pages
                    ]
                if len(valid_pages) < MIN_STORY_PAGES:
                    continue
                questions = (
                    adaptation["questions"]
                    if source_file.suffix.lower() == ".pdf" and adaptation
                    else QUIZZES.get(slug)
                )
                if not questions:
                    print(
                        f"EXTRACT ONLY {source_file.name}: story text is available, "
                        "but a verified comprehension quiz has not been authored."
                    )
                    continue
                pending.append(
                    {
                        "id": slug,
                        "title": title,
                        "level": "Early Reader",
                        "pages": [
                            {
                                "pageNumber": index + 1,
                                "image": page["image"],
                                "text": page["text"][:1_000],
                            }
                            for index, page in enumerate(valid_pages[:30])
                        ],
                        "questions": questions,
                        "creator": creator,
                        "publisher": publisher,
                        "license": license_name,
                        "credit": (
                            f"{adaptation['credit']} {adaptation['adaptationNote']}"
                            if source_file.suffix.lower() == ".pdf" and adaptation
                            else make_credit(
                                rights, title, creator, publisher, license_name
                            )
                        ),
                        "sourceUrl": license_url(license_name),
                    }
                )
            except (OSError, ValueError, ElementTree.ParseError, zipfile.BadZipFile) as error:
                raise RuntimeError(f"Could not import {source_file.name}: {error}") from error

    for story in pending:
        questions = story["questions"]
        if not 3 <= len(questions) <= 5:
            raise ValueError(
                f"{story['title']} needs 3–5 accurate questions; found {len(questions)}."
            )
        story["attribution"] = {
            "credit": story.pop("credit"),
            "license": story.pop("license"),
            "url": story.pop("sourceUrl"),
        }
        story.pop("creator")
        story.pop("publisher")
        output = STORIES_DIR / f"{story['id']}.json"
        output.write_text(json.dumps(story, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"IMPORTED {output.name}: {len(story['pages'])} pages, {len(questions)} questions.")

    print(f"Done. Imported {len(pending)} reader-ready stories.")


if __name__ == "__main__":
    main()
