import unittest
from pathlib import Path

from scripts.generate_stories import ROOT, STORIES, build_story_payload


class StoryGeneratorTests(unittest.TestCase):
    def test_defines_25_unique_stories_with_three_illustrated_pages(self) -> None:
        payloads = [build_story_payload(story) for story in STORIES]

        self.assertEqual(len(payloads), 25)
        self.assertEqual(len({story["id"] for story in payloads}), 25)
        for story in payloads:
            self.assertEqual(len(story["pages"]), 3)
            self.assertTrue(all(page["image"].startswith("/images/") for page in story["pages"]))
            self.assertTrue(all(page["audio"].startswith("/stories/audio/") for page in story["pages"]))

    def test_quiz_answers_are_available_as_options(self) -> None:
        for source in STORIES:
            payload = build_story_payload(source)
            self.assertGreaterEqual(len(payload["questions"]), 1, source["id"])
            for question in payload["questions"]:
                self.assertIn(question["answer"], question["options"], source["id"])

    def test_story_illustrations_exist_in_public_images(self) -> None:
        for source in STORIES:
            payload = build_story_payload(source)
            for page in payload["pages"]:
                image_path = ROOT / "public" / "images" / page["image"].removeprefix("/images/")
                self.assertTrue(image_path.is_file(), f"{source['id']}: {page['image']}")


if __name__ == "__main__":
    unittest.main()
