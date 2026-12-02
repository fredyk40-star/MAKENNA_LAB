import unittest

from scripts.import_gdl_stories import (
    ADAPTED_PDF_STORIES,
    is_story_text,
    license_url,
    recognized_license,
    resolve_pdf_title,
    safe_member_path,
    slugify,
)


class StoryImporterTests(unittest.TestCase):
    def test_rejects_archive_paths_that_escape_the_story_folder(self) -> None:
        for path in ("../outside.txt", "/absolute.txt", "C:\\outside.txt"):
            with self.subTest(path=path), self.assertRaises(ValueError):
                safe_member_path(path)

    def test_accepts_nested_archive_paths_and_directory_entries(self) -> None:
        self.assertEqual(str(safe_member_path("OEBPS/images/")), "OEBPS/images")

    def test_recognizes_cc_by_licenses_with_epub_hyphen_variants(self) -> None:
        self.assertEqual(recognized_license("Released under CC-BY-4.0."), "CC BY 4.0")
        self.assertEqual(recognized_license("CC BY 4.0 IGO"), "CC BY 4.0 IGO")
        self.assertIsNone(recognized_license("All rights reserved."))

    def test_filters_cover_credit_and_non_story_text(self) -> None:
        self.assertTrue(is_story_text("Rain gives us water.", "Rain"))
        self.assertFalse(is_story_text("Rain Author: Letta Machoga", "Rain"))
        self.assertFalse(is_story_text("This book was made possible by Pratham Books."))

    def test_slugifies_downloaded_book_names(self) -> None:
        self.assertEqual(slugify("The-Lost-Doll---with-audio (1)"), "the-lost-doll-with-audio-1")

    def test_resolves_pdf_titles_from_metadata_or_nonempty_cover_lines(self) -> None:
        self.assertEqual(
            resolve_pdf_title("Everyone Eats", "\nCover subtitle\n1 / 19", "fallback"),
            "Everyone Eats",
        )
        self.assertEqual(
            resolve_pdf_title(None, "\nMy Home\nWelcome to my home!\n1 / 24", "fallback"),
            "My Home",
        )
        self.assertEqual(resolve_pdf_title(None, "", "The Little Goat"), "The Little Goat")

    def test_adapted_pdf_stories_have_reviewable_pages_and_quizzes(self) -> None:
        for story_id, story in ADAPTED_PDF_STORIES.items():
            with self.subTest(story=story_id):
                page_numbers = [page["sourcePageNumber"] for page in story["pages"]]
                self.assertGreaterEqual(len(page_numbers), 3)
                self.assertEqual(len(page_numbers), len(set(page_numbers)))
                self.assertTrue(all(page["text"].strip() for page in story["pages"]))
                self.assertGreaterEqual(len(story["questions"]), 3)
                self.assertLessEqual(len(story["questions"]), 5)
                for question in story["questions"]:
                    self.assertIn(question["answer"], question["options"])
                self.assertIn("adaptation", story["adaptationNote"].lower())

    def test_uses_the_igo_license_url_when_required(self) -> None:
        self.assertEqual(license_url("CC BY 4.0"), "https://creativecommons.org/licenses/by/4.0/")
        self.assertEqual(
            license_url("CC BY 4.0 IGO"),
            "https://creativecommons.org/licenses/by/4.0/igo/",
        )


if __name__ == "__main__":
    unittest.main()
