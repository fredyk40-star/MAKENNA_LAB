import argparse
import json
import os
import random
import tempfile
import time
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT_DIR = ROOT / "public" / "stories"

STORIES: list[dict[str, Any]] = [
    {
        "id": "amas-mango-seed",
        "title": "Ama's Mango Seed",
        "level": "Beginner",
        "pages": [
            ("mango", "Ama found a small mango seed beneath the tree."),
            ("tree", "She planted it and watered the soil each morning."),
            ("mango", "Soon a green shoot grew. Ama shared its first mangoes."),
        ],
        "questions": [
            ("What did Ama plant?", ["A mango seed", "A drum", "A kite"], "A mango seed"),
            ("What did Ama do with the first mangoes?", ["She shared them", "She hid them", "She painted them"], "She shared them"),
        ],
    },
    {
        "id": "kofi-shares-water",
        "title": "Kofi Shares Water",
        "level": "Beginner",
        "pages": [
            ("water", "Kofi carried a cool jug of water to the garden."),
            ("sun", "He saw a tired bird resting in the hot sun."),
            ("owl", "Kofi filled a little bowl. The bird drank, then sang."),
        ],
        "questions": [
            ("What did Kofi carry?", ["A jug of water", "A red hat", "A basket of yams"], "A jug of water"),
            ("Who drank from the bowl?", ["A bird", "A goat", "A lion"], "A bird"),
        ],
    },
    {
        "id": "ama-and-the-rain",
        "title": "Ama and the Rain",
        "level": "Beginner",
        "pages": [
            ("rainbow", "Rain tapped the roof while Ama watched from the window."),
            ("rainbow", "She put on her boots and helped bring in the washing."),
            ("rainbow", "The clouds moved away. A bright rainbow appeared over the garden."),
        ],
        "questions": [
            ("What tapped on the roof?", ["Rain", "Seeds", "Stars"], "Rain"),
            ("What appeared after the clouds moved?", ["A rainbow", "A boat", "A drum"], "A rainbow"),
        ],
    },
    {
        "id": "kojos-drum",
        "title": "Kojo's Drum",
        "level": "Beginner",
        "pages": [
            ("drum", "Kojo found a little drum beside the music room."),
            ("xylophone", "He listened as his friends played a gentle rhythm."),
            ("drum", "Kojo tapped along. Soon the whole group played together."),
        ],
        "questions": [
            ("What did Kojo find?", ["A drum", "A fish", "A shoe"], "A drum"),
            ("What did the group do at the end?", ["Played together", "Went to sleep", "Built a boat"], "Played together"),
        ],
    },
    {
        "id": "weaver-birds-home",
        "title": "The Weaver Bird's Home",
        "level": "Beginner",
        "pages": [
            ("nest", "A little weaver bird looked for a safe place to build."),
            ("leaf", "It gathered soft leaves and long grass from the ground."),
            ("nest", "The round nest was ready. The bird rested in its new home."),
        ],
        "questions": [
            ("What was the bird building?", ["A nest", "A boat", "A shop"], "A nest"),
            ("What did it gather?", ["Leaves and grass", "Coins and cups", "Books and pens"], "Leaves and grass"),
        ],
    },
    {
        "id": "esis-market-basket",
        "title": "Esi's Market Basket",
        "level": "Beginner",
        "pages": [
            ("banana", "Esi went to the market with her aunt and a woven basket."),
            ("mango", "They chose bananas, mangoes, and a bunch of sweet grapes."),
            ("grapes", "Esi helped carry the fruit home and washed it for everyone."),
        ],
        "questions": [
            ("Where did Esi go?", ["The market", "The beach", "The moon"], "The market"),
            ("What did Esi do before sharing the fruit?", ["Washed it", "Painted it", "Buried it"], "Washed it"),
        ],
    },
    {
        "id": "lost-red-kite",
        "title": "The Lost Red Kite",
        "level": "Beginner",
        "pages": [
            ("kite", "Abena's red kite sailed high above the school field."),
            ("tree", "A gust of wind carried it gently into a low tree."),
            ("kite", "A teacher reached the kite safely. Abena thanked her kindly."),
        ],
        "questions": [
            ("What colour was Abena's kite?", ["Red", "Blue", "Green"], "Red"),
            ("Who helped get it down?", ["A teacher", "A fish", "A farmer"], "A teacher"),
        ],
    },
    {
        "id": "rabbit-learns-patience",
        "title": "Rabbit Learns Patience",
        "level": "Beginner",
        "pages": [
            ("rabbit", "Rabbit wanted the first ripe fruit on the tallest tree."),
            ("tree", "The fruit was not ready, so Rabbit waited and watered the tree."),
            ("mango", "The fruit ripened. Rabbit shared it with friends who had helped."),
        ],
        "questions": [
            ("What did Rabbit do while waiting?", ["Watered the tree", "Pulled it over", "Ran away"], "Watered the tree"),
            ("Who shared the ripe fruit?", ["Rabbit", "A fish", "A cloud"], "Rabbit"),
        ],
    },
    {
        "id": "yaa-and-the-seedling",
        "title": "Yaa and the Seedling",
        "level": "Beginner",
        "pages": [
            ("tree", "Yaa noticed a tiny seedling beside the school path."),
            ("water", "She made a small fence and asked her class to water it."),
            ("tree", "Weeks later, the seedling stood tall and leafy in the sunshine."),
        ],
        "questions": [
            ("Where was the seedling?", ["Beside the school path", "In a cooking pot", "On a bus"], "Beside the school path"),
            ("How did the class help?", ["They watered it", "They covered it with sand", "They took it home"], "They watered it"),
        ],
    },
    {
        "id": "kind-fisher",
        "title": "The Kind Fisher",
        "level": "Beginner",
        "pages": [
            ("fish", "A fisher found a small fish caught in a shallow pool."),
            ("water", "She lifted it gently and placed it back in the cool water."),
            ("fish", "The fish flicked its tail and swam away beneath the waves."),
        ],
        "questions": [
            ("Where was the fish caught?", ["A shallow pool", "A tall tree", "A basket"], "A shallow pool"),
            ("What did the fisher do?", ["Returned it to the water", "Took it to school", "Painted its tail"], "Returned it to the water"),
        ],
    },
    {
        "id": "abena-and-the-star",
        "title": "Abena and the Star",
        "level": "Beginner",
        "pages": [
            ("star", "Abena looked up and saw one bright star in the night sky."),
            ("moon", "She drew the star beside a smiling moon in her notebook."),
            ("star", "In the morning, Abena showed her picture to her little brother."),
        ],
        "questions": [
            ("What did Abena see in the sky?", ["A bright star", "A red kite", "A yellow bus"], "A bright star"),
            ("Where did she draw it?", ["In her notebook", "On a drum", "In the sand"], "In her notebook"),
        ],
    },
    {
        "id": "school-for-every-animal",
        "title": "A School for Every Animal",
        "level": "Beginner",
        "pages": [
            ("lion", "Lion welcomed every animal to a new school under a shady tree."),
            ("owl", "Owl read a story while Frog counted smooth stones."),
            ("elephant", "Everyone learned in a different way, and every friend belonged."),
        ],
        "questions": [
            ("Who welcomed the animals?", ["Lion", "A pencil", "A mango"], "Lion"),
            ("What did Frog count?", ["Smooth stones", "Clouds", "Drums"], "Smooth stones"),
        ],
    },
    {
        "id": "moon-lantern",
        "title": "The Moon Lantern",
        "level": "Beginner",
        "pages": [
            ("moon", "Nii made a paper lantern with his grandmother."),
            ("star", "They hung it near the window and watched the evening stars."),
            ("moon", "The lantern glowed softly while Grandmother told a bedtime story."),
        ],
        "questions": [
            ("Who made the lantern with Nii?", ["His grandmother", "A lion", "His teacher"], "His grandmother"),
            ("When did the lantern glow?", ["In the evening", "At lunchtime", "Underwater"], "In the evening"),
        ],
    },
    {
        "id": "clean-beach-team",
        "title": "The Clean Beach Team",
        "level": "Beginner",
        "pages": [
            ("whale", "Akosua and her friends saw litter near the quiet beach."),
            ("fish", "With grown-up help, they put safe rubbish into a collection bag."),
            ("whale", "The beach looked clean again, and the fish had a safer home."),
        ],
        "questions": [
            ("Where did the friends see litter?", ["Near the beach", "In the classroom", "On the moon"], "Near the beach"),
            ("Who helped keep the activity safe?", ["Grown-ups", "A tiny fish", "The wind"], "Grown-ups"),
        ],
    },
    {
        "id": "ants-picnic",
        "title": "The Ants' Picnic",
        "level": "Beginner",
        "pages": [
            ("ant", "A line of ants found a crumb beside the garden path."),
            ("leaf", "They worked together and carried it beneath a shady leaf."),
            ("ant", "The ants shared their picnic and left the garden tidy."),
        ],
        "questions": [
            ("What did the ants find?", ["A crumb", "A kite", "A shoe"], "A crumb"),
            ("How did they carry it?", ["Together", "On a bus", "In a drum"], "Together"),
        ],
    },
    {
        "id": "goat-in-the-garden",
        "title": "Goat in the Garden",
        "level": "Beginner",
        "pages": [
            ("goat", "A curious goat wandered near the family garden."),
            ("yam", "Kofi gently guided the goat away from the growing yams."),
            ("goat", "He found its owner nearby, and the goat went home safely."),
        ],
        "questions": [
            ("Where did the goat wander?", ["Near the garden", "Into the sea", "Onto the moon"], "Near the garden"),
            ("What did Kofi do?", ["Guided the goat safely", "Chased it into the road", "Hid the yams"], "Guided the goat safely"),
        ],
    },
    {
        "id": "clever-hen",
        "title": "The Clever Hen",
        "level": "Beginner",
        "pages": [
            ("egg", "Hen heard a soft peep from behind the straw basket."),
            ("egg", "A chick had hatched and needed a warm, quiet place."),
            ("egg", "Hen called the farmer, who made a safe little nest for them."),
        ],
        "questions": [
            ("What did Hen hear?", ["A soft peep", "A loud drum", "A school bell"], "A soft peep"),
            ("Who made a safe nest?", ["The farmer", "A fish", "The moon"], "The farmer"),
        ],
    },
    {
        "id": "wind-and-the-umbrella",
        "title": "The Wind and the Umbrella",
        "level": "Beginner",
        "pages": [
            ("umbrella", "A sudden shower began as Ebo walked home from school."),
            ("umbrella", "He opened his umbrella and waited with a friend beneath a tree."),
            ("sun", "The rain stopped. They walked home together beneath the bright sun."),
        ],
        "questions": [
            ("What began during Ebo's walk?", ["A shower of rain", "A parade", "A football match"], "A shower of rain"),
            ("Who waited with Ebo?", ["A friend", "A whale", "A lion"], "A friend"),
        ],
    },
    {
        "id": "rainbow-cloth",
        "title": "The Rainbow Cloth",
        "level": "Beginner",
        "pages": [
            ("rainbow", "Auntie showed Sena a beautiful cloth with many bright colours."),
            ("violin", "Sena chose colours for a picture and sang as she worked."),
            ("rainbow", "She thanked Auntie and hung the finished picture by her bed."),
        ],
        "questions": [
            ("What did Auntie show Sena?", ["A colourful cloth", "A blue fish", "A tiny drum"], "A colourful cloth"),
            ("Where did Sena hang her picture?", ["By her bed", "In the sea", "On a tree"], "By her bed"),
        ],
    },
    {
        "id": "lions-quiet-roar",
        "title": "Lion's Quiet Roar",
        "level": "Beginner",
        "pages": [
            ("lion", "Lion wanted to roar, but a little bird was resting nearby."),
            ("owl", "He used a gentle voice to ask his friends to play farther away."),
            ("lion", "The bird slept peacefully. Later, everyone played together."),
        ],
        "questions": [
            ("Who was resting nearby?", ["A little bird", "A tall tree", "A red kite"], "A little bird"),
            ("How did Lion speak?", ["Gently", "Angrily", "While shouting"], "Gently"),
        ],
    },
    {
        "id": "new-friend-at-the-well",
        "title": "A New Friend at the Well",
        "level": "Beginner",
        "pages": [
            ("water", "Yaw met a new neighbour while helping carry water with an adult."),
            ("mango", "They talked about their favourite fruit beneath a mango tree."),
            ("water", "Yaw invited the neighbour to play. They became good friends."),
        ],
        "questions": [
            ("Who did Yaw meet?", ["A new neighbour", "A flying fish", "A talking tree"], "A new neighbour"),
            ("What did they talk about?", ["Favourite fruit", "Space ships", "Old shoes"], "Favourite fruit"),
        ],
    },
    {
        "id": "yam-harvest",
        "title": "The Yam Harvest",
        "level": "Beginner",
        "pages": [
            ("yam", "The family gathered ripe yams from their small farm."),
            ("yam", "They placed the yams in baskets and thanked everyone who helped."),
            ("yam", "At home, they prepared a meal and shared it with their neighbours."),
        ],
        "questions": [
            ("What did the family gather?", ["Yams", "Starfish", "Pencils"], "Yams"),
            ("Who shared the meal?", ["The family and neighbours", "Only the farmer", "A group of fish"], "The family and neighbours"),
        ],
    },
    {
        "id": "helpful-owl",
        "title": "The Helpful Owl",
        "level": "Beginner",
        "pages": [
            ("owl", "Owl noticed that Rabbit could not find the path home."),
            ("moon", "Owl pointed out the moonlit trail between the tall trees."),
            ("owl", "Rabbit followed the safe path and thanked Owl for helping."),
        ],
        "questions": [
            ("What could Rabbit not find?", ["The path home", "A banana", "A new drum"], "The path home"),
            ("What helped light the trail?", ["The moon", "A candlefish", "A mango"], "The moon"),
        ],
    },
    {
        "id": "bridge-of-kindness",
        "title": "A Bridge of Kindness",
        "level": "Beginner",
        "pages": [
            ("tree", "After rain, a small stream crossed the path to the playground."),
            ("elephant", "Friends placed flat stones with a grown-up watching nearby."),
            ("rainbow", "Everyone crossed carefully and thanked the helpers for their teamwork."),
        ],
        "questions": [
            ("What crossed the path?", ["A small stream", "A big bus", "A line of stars"], "A small stream"),
            ("Who watched the friends?", ["A grown-up", "A tiny ant", "A moonbeam"], "A grown-up"),
        ],
    },
    {
        "id": "parade-of-sounds",
        "title": "The Parade of Sounds",
        "level": "Beginner",
        "pages": [
            ("xylophone", "Mansa heard a xylophone, a drum, and happy voices at the school."),
            ("drum", "Her class made a gentle rhythm and marched around the playground."),
            ("xylophone", "They finished with a bow and invited everyone to join the song."),
        ],
        "questions": [
            ("Which instruments did Mansa hear?", ["A xylophone and a drum", "A violin and a boat", "A kite and a bell"], "A xylophone and a drum"),
            ("Where did the class march?", ["Around the playground", "Across the ocean", "Up a mountain"], "Around the playground"),
        ],
    },
]


def build_story_payload(story: dict[str, Any]) -> dict[str, Any]:
    pages = []
    for page_number, (image_name, text) in enumerate(story["pages"], start=1):
        audio_name = f"{story['id']}-page-{page_number:02}.mp3"
        pages.append(
            {
                "pageNumber": page_number,
                "image": f"/images/{image_name}.png",
                "text": text,
                "audio": f"/stories/audio/{audio_name}",
            }
        )

    questions = [
        {"question": question, "options": options, "answer": answer}
        for question, options, answer in story["questions"]
    ]
    return {
        "id": story["id"],
        "title": story["title"],
        "level": story["level"],
        "pages": pages,
        "questions": questions,
    }


def save_narration(text: str, destination: Path, overwrite: bool) -> None:
    if destination.exists() and not overwrite:
        print(f"Keeping existing {destination}")
        return

    try:
        from gtts import gTTS
    except ImportError as error:
        raise RuntimeError("gTTS is required. Install project dependencies with .venv\\Scripts\\pip install -r requirements.txt") from error

    destination.parent.mkdir(parents=True, exist_ok=True)
    last_error: Exception | None = None
    for attempt in range(1, 4):
        temporary_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(
                suffix=".mp3", prefix=f"{destination.stem}-", dir=destination.parent, delete=False
            ) as temporary_file:
                temporary_path = Path(temporary_file.name)
            gTTS(text=text, lang="en", tld="co.uk", slow=False).save(str(temporary_path))
            os.replace(temporary_path, destination)
            return
        except Exception as error:
            last_error = error
            if temporary_path is not None:
                temporary_path.unlink(missing_ok=True)
            if attempt < 3:
                wait_seconds = attempt * 2
                print(f"Retrying {destination.name} in {wait_seconds}s ({attempt}/3): {error}")
                time.sleep(wait_seconds)

    raise RuntimeError(f"Could not generate narration for {destination.name}") from last_error


def generate(output_dir: Path, overwrite: bool = False) -> None:
    if len(STORIES) != 25 or len({story["id"] for story in STORIES}) != 25:
        raise ValueError("Story definitions must contain 25 unique story IDs.")

    audio_dir = output_dir / "audio"
    output_dir.mkdir(parents=True, exist_ok=True)

    for story in STORIES:
        payload = build_story_payload(story)
        for page, source_page in zip(payload["pages"], story["pages"], strict=True):
            audio_path = audio_dir / Path(page["audio"]).name
            save_narration(source_page[1], audio_path, overwrite)
            time.sleep(0.3)

        story_path = output_dir / f"{story['id']}.json"
        if story_path.exists() and not overwrite:
            print(f"Keeping existing {story_path}")
            continue
        story_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Generated {story_path.name}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate original story JSON and English MP3 narration.")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR, help="Story output directory (default: public/stories)")
    parser.add_argument("--overwrite", action="store_true", help="Replace existing story JSON and narration files")
    args = parser.parse_args()
    generate(args.output_dir.resolve(), overwrite=args.overwrite)
    print(f"Generated {len(STORIES)} story templates in {args.output_dir.resolve()}")


if __name__ == "__main__":
    main()
