# KG1 & KG2 curriculum reference

This document records the supplied **KG1 & KG2 Interactive Learning Lab Blueprint** against the MAKENNA LAB application.

> **Verification status:** The repository now contains `docs/curriculum/official-sources/KG-Curriculum.pdf`, titled *Kindergarten Curriculum (KG 1&2), September 2019*, published by Ghana's Ministry of Education and marked © NaCCA, Ministry of Education 2019. This confirms the source document, but the blueprint topic rows below have **not** been individually mapped to official indicators, so they stay `blueprint_only`. No official code is invented for a topic that has not been verified.

## Level and identity rules

| Level | Blueprint age | Seeded class | Application rule |
| --- | --- | --- | --- |
| KG1 · Little Explorers | 4–5 | `class-kg1` / code `kg1` | A child linked to this class may be age 4. Parent consent, active status and parent-child ownership are still required. |
| KG2 · Young Discoverers | 5–6 | `class-kg2` / code `kg2` | A child linked to this class resolves to KG2 even at age 5, where the blueprint ranges overlap. |

Age alone is a fallback only. An explicit seeded class link always wins; otherwise the stored school-class label is checked, then age (`4–5 → KG1`, `6 → KG2`).

## Differences identified

1. **The official source is present, but topic-level alignment is not claimed.** The NaCCA KG1&2 curriculum PDF confirms the four major learning areas and supports listening, tapping/clapping, initial sounds and rhyming activities. Exact blueprint-topic-to-indicator mapping has not been completed, so no row is marked `verified`.
2. **Age bands differ from the existing catalog.** The current student catalog uses `little_explorers` for ages 5–7. The blueprint defines KG1 as 4–5 and KG2 as 5–6. KG content will be targeted with seeded class links rather than rewriting all existing age bands.
3. **Age 5 is in both blueprint bands.** Class linkage is required for a deterministic KG1/KG2 result.
4. **KG2 Creative Arts rows are platform enrichment in the supplied blueprint.** The official curriculum does include Creative Arts for kindergarten; these three rows are enrichment content in this platform's blueprint, not a claim that the official document lacks the strand.
5. **Visual assets are reference sheets, not lesson art.** Both supplied packs are composite 1536×1024 PNG sheets with no licence statement. They are used only in a small reference gallery until individual crops are reviewed and licensing is confirmed.

## KG1 — Little Explorers

### Language and literacy

| Topic | Status |
| --- | --- |
| Alphabet recognition A–Z | blueprint_only |
| Uppercase and lowercase letters | blueprint_only |
| Beginning letter sounds | blueprint_only |
| Pre-writing strokes | blueprint_only |
| Body, family and home vocabulary | blueprint_only |
| Food, animals, objects and clothing vocabulary | blueprint_only |
| Nursery rhymes | blueprint_only |
| Short stories | blueprint_only |

### Mathematics

| Topic | Status |
| --- | --- |
| Numbers 1–20 | blueprint_only |
| Counting and number recognition | blueprint_only |
| Number tracing | blueprint_only |
| Big/small, tall/short | blueprint_only |
| More/less and related concepts | blueprint_only |
| Basic 2D shapes | blueprint_only |
| Colours | blueprint_only |
| Simple patterns | blueprint_only |

### Our World and Discovery

| Topic | Status |
| --- | --- |
| Weather | blueprint_only |
| Transport | blueprint_only |
| Healthy habits and safety | blueprint_only |
| Animals and plants | blueprint_only |

### Creative Arts

| Topic | Status |
| --- | --- |
| Digital colouring | blueprint_only |
| Basic musical instruments | blueprint_only |

## KG2 — Young Discoverers

### Language and literacy

| Topic | Status |
| --- | --- |
| Alphabet mastery | blueprint_only |
| Uppercase/lowercase matching | blueprint_only |
| Phonics blending | blueprint_only |
| CVC words | blueprint_only |
| Word families | blueprint_only |
| Introductory digraphs and blends | blueprint_only |
| Sight words | blueprint_only |
| Simple sentences and comprehension | blueprint_only |
| Guided writing | blueprint_only |

### Mathematics

| Topic | Status |
| --- | --- |
| Number recognition and tracing 1–50 | blueprint_only |
| Counting to 100 | blueprint_only |
| Before, after and between | blueprint_only |
| Skip counting by 2, 5 and 10 | blueprint_only |
| Number words | blueprint_only |
| Addition and subtraction within 10 | blueprint_only |
| 2D and introductory 3D shapes | blueprint_only |
| Days, months, introductory time and money | blueprint_only |

### Environmental studies and social skills

| Topic | Status |
| --- | --- |
| Living and non-living things | blueprint_only |
| Plants and animals | blueprint_only |
| Animal habitats | blueprint_only |
| Community helpers | blueprint_only |
| Good manners | blueprint_only |
| Emotions and social skills | blueprint_only |

### Creative Arts (platform enrichment)

| Topic | Status |
| --- | --- |
| Pattern art and guided drawing | enrichment_not_blueprint |
| Story retell with picture prompts | enrichment_not_blueprint |
| Rhythm and sound patterns | enrichment_not_blueprint |

## Reuse decision

No new database tables are introduced in Phase 1. The lab reuses seeded `classes`, `children.class_id`, `lesson_classes`, lessons, quizzes, games, reward records and parent-owned student sessions. Activity engines in later phases will reuse the existing quiz-attempt and game-session systems rather than creating a separate progress store.

## Phase 2 screens

- `/student/kg` is the KG dashboard. Every number on it comes from `getStudentDashboard(childId)` — level, XP, stars, streak, lessons finished, quiz average, daily challenges and the seven-day XP chart. No value is fabricated or stored in a separate KG progress table.
- `/student/kg/area/[area]` lists the blueprint topics for one learning area and shows the interaction modes planned for that level. The topic labels are `blueprint_only`; they are not published lessons and carry no completion state.
- KG1 offers four concrete modes (Listen & Tap, Trace & Write, Match & Sort, Mini-Quiz). KG2 additionally offers Pronounce & Speak and Build & Spell, matching the phonics and CVC goals in the blueprint.
- The supplied reference sheets remain a small gallery. They are not used as topic thumbnails until crops and licensing are reviewed.

## Phase 3 — Listen & Tap

- Ready topic rows link to `/student/kg/[area]/listen-tap/[topic]`. Topics without a reviewed round are shown as "Soon"; they do not open a fake activity.
- The new **Phonics sound groups and blending** topic (KG2 · Language & Literacy) builds sound-group rounds from the phonics blueprint: long-vowel taps such as “Tap the word cake” and phoneme-blend questions such as “The sounds S, H, E make which word?”.
- Rounds are seeded into the existing `quizzes`, `questions` and `questionOptions` tables by `src/lib/kg/listen-tap.ts` through `seedStudentCatalog`. No KG-specific progress table is added. Deployed databases must run `npm run db:seed` to receive the new `kg-lt-*` practice quizzes.
- The browser receives only a quiz-attempt DTO from `/api/student/quizzes/[id]/start`. It never receives `isCorrect`; answers are graded by `submitQuizAttemptByIdentity`, and XP/stars go through `awardReward` and the existing immutable ledger. Repeats of the same practice quiz report `duplicate` with no extra award.
- Speech uses the existing on-device `useReadAloud` hook with the child's stored language preference. No audio is hosted, no Gemini call is made, and no microphone permission is requested. Browsers without Web Speech see the written prompt instead.
- The official KG curriculum PDF supports listening, tapping/clapping, initial sounds and rhyming as teaching approaches. "Listen & Tap" is a platform-local mode name, not an official NaCCA activity label, and completion of a round is not a claim that a curriculum indicator has been mastered.

## Phase 4 — Trace & Write

- Ready topic rows may now expose a second ✏️ Trace & Write link at `/student/kg/[area]/trace-write/[topic]`. Topics without a deterministic guide remain "Soon"; no unfinished guide is linked.
- Guides are defined locally in `src/lib/kg/trace-write.ts` for blueprint-only topics: KG1 lines, letters, numbers and shapes; KG2 letters, guided words, numbers and pattern drawing. Numbered stroke hints and green start dots support finger or stylus tracing.
- The SVG drawing surface uses Pointer Events, pointer capture and `touch-action: none`. It provides large controls, on-device read-aloud with a visible fallback, `aria-live` feedback, a progressbar and reduced-motion styling. No canvas asset is hosted and no image is sent to Gemini.
- Stroke matching is deliberately local and advisory. It runs in the browser, gives the child another try, and never submits `isCorrect`, a score, XP, stars or lesson progress. This avoids fake progress because handwriting fidelity cannot be graded authoritatively by the existing quiz schema.
- The route is guarded by the student session, KG level resolution, an existing topic index and the parent-controlled `lessonsEnabled` permission. No new table, migration, API, reward grant or database seed is required for Phase 4.
- A finished guide is not evidence of curriculum mastery. Individual topic mappings to the official NaCCA PDF remain unmapped (`blueprint_only`) until reviewed.

## Phase 5 — Match & Sort

- Ready topic rows may now expose a 🧩 Match & Sort link at `/student/kg/[area]/match-sort/[topic]`. Topics without a reviewed pair bank remain "Soon"; no unfinished activity is linked.
- Rounds are seeded as short, stable `kg-ms-*` practice quizzes by `src/lib/kg/match-sort.ts` through `seedStudentCatalog`. Answer pairs live only in the existing `question_matches` table. Deployed databases must run `npm run db:seed` to receive them; no new table or migration is introduced.
- The child sees prompt texts and shuffled answer choices from the server-owned attempt DTO. The browser submits `responseData` pairs to the existing quiz submit API; it never receives `isCorrect` before grading and cannot send its own score or reward amount.
- Grading, XP, stars, badges and duplicate protection are handled by the existing quiz service and reward ledger. A repeat of the same practice quiz reports `duplicate` with no extra award. Offline submissions use the existing quiz replay queue and show an explicit saved-offline state.
- Tap-to-select pairing is used instead of drag-and-drop for reliable touch input. On-device read-aloud has a visible fallback, feedback uses `aria-live`, and controls use large targets and reduced-motion styling.
- The route requires the student session, a resolved KG level, a reviewed topic index, a published quiz in the correct age band and the parent-controlled `quizzesEnabled` permission. "Match & Sort" is a platform-local mode name, not an official NaCCA label, and a result is not a claim that a curriculum indicator has been mastered.

## Phase 6 — Pronounce & Speak

- KG2-only ready topics may expose a 🎤 Pronounce & Speak link at `/student/kg/[area]/pronounce-speak/[topic]`. KG1 keeps the four concrete modes first; KG2 uses speaking practice for phonics, CVC words, word families, sight words and simple sentences.
- Prompts are defined locally in `src/lib/kg/pronounce-speak.ts`. They seed no database rows, need no migration and award no XP, stars, badges or lesson progress.
- The activity first models the word with the existing on-device `useReadAloud` hook and a visible fallback. Child speech is optional: where the browser exposes Web Speech recognition, transcript matching is advisory and the transcript stays in component memory. The app does not record, store or upload audio itself and makes no Gemini call; browser vendors may process speech recognition with their own service, so production sign-off is required before enabling it for children.
- The microphone exception is scoped by `Permissions-Policy` to `/student/kg/:area/pronounce-speak/:topic`. All other pages keep `microphone=()`, and camera, geolocation and payment remain denied everywhere.
- If speech recognition is unavailable or blocked, the child can say the word aloud and use a manual "I said it" fallback. This preserves the activity without inventing a score.
- The route requires the student session, a resolved KG level, a reviewed topic index and the parent-controlled `lessonsEnabled` permission. Large controls, `aria-live` feedback, reduced-motion styling and a practice-only notice are included.
- "Pronounce & Speak" is a platform-local mode name, not an official NaCCA label. Completing prompts is not evidence that a curriculum indicator has been mastered.

## Phase 7 — Build & Spell

- KG2-only ready topics may expose a 🔤 Build & Spell link at `/student/kg/[area]/build-spell/[topic]`. KG1 keeps the four concrete modes first; KG2 builds phonics chunks, CVC words, word families, digraphs/blends, sight words and guided-writing words.
- Rounds are seeded as short, stable `kg-bs-*` practice quizzes by `src/lib/kg/build-spell.ts` through `seedStudentCatalog`. Each `matching` question stores position → tile pairs only in the existing `question_matches` table. Deployed databases must run `npm run db:seed` to receive them; no new table or migration is introduced.
- The child sees slot prompts and a shuffled tile bank from the server-owned attempt DTO. The browser submits only `responseData` maps to the existing quiz submit API; it never receives `isCorrect` before grading and cannot send its own score or reward amount.
- Grading, XP, stars, badges and duplicate protection are handled by the existing quiz service and reward ledger. A repeat of the same practice quiz reports `duplicate` with no extra award. Offline submissions use the existing quiz replay queue and show an explicit saved-offline state.
- The tile bank is tap-to-select for reliable touch input. A slot is tapped first, then a tile; reusing a tile moves it from its previous slot. Native buttons provide keyboard access, with `aria-live` feedback, on-device read-aloud, a visible sound fallback, large targets and reduced-motion styling.
- The route requires the student session, a resolved KG level, a reviewed topic index, a published quiz in the correct age band and the parent-controlled `quizzesEnabled` permission. "Build & Spell" is a platform-local mode name, not an official NaCCA label, and a result is not a claim that a curriculum indicator has been mastered.

## Phase 8 — Mini-Quiz & Rewards

- Ready topics at both levels expose a ⭐ Mini-Quiz & Rewards link at `/student/kg/[area]/mini-quiz/[topic]`. Short MCQ banks in `src/lib/kg/mini-quiz.ts` cover ready KG1 and KG2 topics; topics without a reviewed bank remain "Soon".
- Questions are seeded as stable `kg-mq-*` practice quizzes through `seedStudentCatalog`. Correct answers stay only in `questionOptions.isCorrect`; the attempt DTO includes option IDs and content but no correctness flags. Deployed databases must run `npm run db:seed` to receive them; no new table or migration is introduced.
- The child taps one answer per question and only option IDs are submitted to the existing quiz API. Grading, XP, stars, badges, certificates and duplicate protection are produced by `submitQuizAttemptByIdentity` and the reward ledger. The browser cannot send its own score or reward amount, and a repeat of the same practice quiz earns no extra award. Offline submissions reuse the existing quiz replay queue and show an explicit saved-offline state.
- The result screen shows real server-owned XP, stars, newly unlocked badges, certificates and per-question feedback, then links to `/student/rewards` ("My rewards") for the full ledger-backed reward state. No KG-specific reward counter is stored.
- Large touch targets, on-device read-aloud with a visible fallback, `aria-live` feedback, sound, reduced-motion styling and keyboard-accessible buttons are included. "Mini-Quiz & Rewards" is a platform-local mode name, not an official NaCCA label, and a result is not a claim that a curriculum indicator has been mastered.

