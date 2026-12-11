import { QUIZ_AI_PROMPT } from "@/lib/developer/quiz-csv";

export type DeveloperNoteExample = {
  title: string;
  body: string;
};

export type DeveloperNote = {
  id: string;
  label: string;
  /** Omit for reference-only notes that have no dedicated page. */
  href?: string;
  summary: string;
  steps: string[];
  notes: string[];
  examples?: DeveloperNoteExample[];
};

export const developerWorkflow = [
  "Curriculum",
  "Taxonomy",
  "Subjects",
  "Alphabet",
  "Lessons and quizzes",
  "Builders",
  "Games and rewards",
  "Child learning streaks",
  "AI setup",
  "AI review and tutor",
];

export const developerNotes: DeveloperNote[] = [
  {
    id: "dashboard",
    label: "Overview",
    href: "/developer/dashboard",
    summary:
      "See live platform totals and the queues that need attention, with shortcuts into the main administrative areas.",
    steps: [
      "Open Overview and wait for the totals to load.",
      "Use Refresh to re-read the live counts after making changes elsewhere.",
      "Watch the badges on Quick actions for pending deletions, draft lessons, AI review items and unread notifications.",
      "Select a quick action to jump to the area that needs work.",
    ],
    notes: [
      "Totals come from /api/developer/dashboard and are not cached; they reflect the database at the moment of loading.",
      "Quick-action badges are attention counters, not filters — the destination page still opens unfiltered.",
      "This page shows counts only; trends and subject engagement are on Analytics.",
      "If a count looks stale after an action, refresh instead of assuming the action failed.",
    ],
  },
  {
    id: "users",
    label: "Users",
    href: "/developer/users",
    summary:
      "Search parent accounts, suspend or restore access, change role assignments and process verified deletion requests.",
    steps: [
      "Open Users and search by name or email, or page through the account list.",
      "Use Suspend to block sign-in, or Restore to allow it again.",
      "Select an account to open its detail card, then tick the roles it should hold and select Save roles.",
      "For a deletion request, choose Approve and delete or Reject inside the detail card.",
    ],
    notes: [
      "Role changes apply immediately, revoke that account's sessions and are written to the audit trail.",
      "Approving a deletion request permanently removes the parent account or child profile; rejecting keeps the data and closes the request.",
      "You cannot remove your own super administrator role.",
      "Suspension is reversible; approving a deletion is not. Check the request reason before approving.",
    ],
    examples: [
      {
        title: "Find and suspend a parent account",
        body: `Search: ama@example.com
Row action: Suspend
Result: the parent can no longer sign in until you select Restore`,
      },
      {
        title: "Process a deletion request",
        body: `Open the account named in the request
Deletion request status: pending
Decision: Approve and delete (permanent) or Reject (keeps the data)`,
      },
    ],
  },
  {
    id: "students",
    label: "Students",
    href: "/developer/students",
    summary:
      "Review real child learner accounts, inspect their profile details and pause or restore access from one place.",
    steps: [
      "Open Students and wait for the paginated list to load.",
      "Search by student name, username or school class, or filter by the fixed age-group options.",
      "Select a student name to open its detail card.",
      "Use Pause to revoke active student sessions immediately, or Restore to allow sign-in again.",
    ],
    notes: [
      "Pausing deletes active student sessions immediately; a paused student must be restored before signing in again.",
      "Age group and school class are separate concepts and are both shown on the row.",
      "The age-group dropdown uses fixed portal codes, not the taxonomy age groups.",
      "Parent consent and the admin eligibility policy still apply after a restore.",
    ],
  },
  {
    id: "roles",
    label: "Roles",
    href: "/developer/roles",
    summary:
      "Manage platform roles and the developer permissions granted to each role.",
    steps: [
      "Open Roles and use the catalogue to add, edit or delete a role.",
      "In Grant permissions to a role, choose the role from the dropdown.",
      "Tick a permission to grant it or untick it to revoke it; changes save one permission at a time.",
      "Return to Users to assign the role to a parent account.",
    ],
    notes: [
      "Permission toggles are validated and audited on the server.",
      "Only permissions already in the permission catalogue can be granted; seed the database if the list is empty.",
      "Changing a role's permissions affects every account holding that role on its next request.",
      "Deleting a role does not delete the accounts that held it, but those accounts lose its permissions.",
    ],
    examples: [
      {
        title: "Grant a permission",
        body: `Role: choose an existing role
Permission: developer.lessons.write
Action: tick the checkbox, then confirm the "Permission granted." message`,
      },
    ],
  },
  {
    id: "curriculum",
    label: "Curriculum",
    href: "/developer/curriculum",
    summary:
      "Maintain curriculum editions with their version, status and source references.",
    steps: [
      "Open Curriculum and choose Add curriculum.",
      "Enter a lowercase code, name, version and status.",
      "Add the source reference and optional source URL so the edition can be traced.",
      "Save, then use the status filter to find draft, published or archived editions.",
    ],
    notes: [
      "The code is unique and validated as lowercase letters, digits and hyphens.",
      "Framework is shown in the table and defaults to makenna_core when omitted.",
      "Create the curriculum first; taxonomy, subjects and content all point back to it.",
    ],
    examples: [
      {
        title: "Create an edition",
        body: `Code: ghana-primary-2026
Name: Ghana Primary Curriculum 2026
Version: 2026.1
Status: draft
Source reference: NaCCA approved curriculum
Source URL: https://example.org/curriculum.pdf`,
      },
    ],
  },
  {
    id: "taxonomy",
    label: "Taxonomy",
    href: "/developer/curriculum/taxonomy",
    summary:
      "Build the Ghana curriculum hierarchy from education levels and classes down to learning objectives.",
    steps: [
      "Expand the sections you need; education levels and school classes start open.",
      "Create parent records before children so you can copy the displayed IDs into the ID fields.",
      "Use Add, Edit or Delete inside each expanded section table.",
      "Keep source references and source URLs on taxonomy rows where an official code exists.",
    ],
    notes: [
      "School classes belong to an education level; age groups are independent bands used by the student portal.",
      "Curriculum subjects link a subject to a curriculum version before strands can be attached.",
      "The hierarchy is: strand → sub-strand → content standard → indicator → learning objective.",
      "Hierarchy links are raw ID fields rather than relationship pickers; IDs are limited to 36 characters and ages to 3–18.",
    ],
    examples: [
      {
        title: "Order of creation",
        body: `1. Education level (e.g. Primary)
2. School class (e.g. Primary 3, linked to the Primary level ID)
3. Curriculum subject (links a subject ID to a curriculum ID)
4. Strand → sub-strand → content standard → indicator → learning objective`,
      },
    ],
  },
  {
    id: "curriculum-import",
    label: "Curriculum import",
    href: "/developer/curriculum/import",
    summary:
      "Validate or import a controlled CSV that fills the curriculum taxonomy in one pass.",
    steps: [
      "Open Curriculum import and choose a CSV file, or paste CSV into the text area.",
      "Leave Validate only (dry run) checked and select Validate import to preview row, created, duplicate and error counts.",
      "Fix any reported row errors, then uncheck Validate only and select Run import.",
      "Check Import history below the form for the stored audit summary.",
    ],
    notes: [
      "Every row must carry its own source reference; the importer never invents official identifiers.",
      "A dry run does not write to the database and is not stored in Import history.",
      "Duplicate rows are counted and skipped rather than silently overwriting existing records.",
      "The CSV needs a header plus at least one data row, all 20 required columns and no more than 2 million characters.",
    ],
    examples: [
      {
        title: "Required header",
        body: `framework,version,sourceReference,sourceUrl,educationLevelCode,educationLevelName,classCode,className,subjectCode,subjectName,strandCode,strandName,subStrandCode,subStrandName,contentStandardCode,contentStandard,indicatorCode,indicator,learningObjectiveCode,learningObjective`,
      },
      {
        title: "Workflow",
        body: `1. Paste the header and one data row
2. Validate only: checked → Validate import
3. Fix reported rows
4. Validate only: unchecked → Run import
5. Confirm the summary in Import history`,
      },
    ],
  },
  {
    id: "subjects",
    label: "Subjects",
    href: "/developer/subjects",
    summary:
      "Define the subjects learners see, including age range, display order, icon, colour and active state.",
    steps: [
      "Use the Subject status panel at the top to toggle Active without opening the full form.",
      "In the catalogue below, select Add subject and paste the curriculum ID.",
      "Fill in code, name, optional description, display order, icon name and colour.",
      "Set the minimum and maximum age, keep Active enabled and save.",
    ],
    notes: [
      "Only active subjects within a student's age range are eligible for the student portal; visibility depends on downstream queries.",
      "The curriculum ID must match a row created in Curriculum.",
      "The status panel and the edit form both control isActive; either one changes the same field.",
      "Changing isActive does not delete historical lesson or quiz progress.",
    ],
    examples: [
      {
        title: "Create a subject",
        body: `Curriculum ID: <paste the ID from Curriculum>
Code: mathematics
Name: Mathematics
Display order: 1
Icon name: calculator
Colour: #2563eb
Minimum age: 5
Maximum age: 15
Active: checked`,
      },
    ],
  },
  {
    id: "alphabet",
    label: "Alphabet",
    href: "/developer/alphabet",
    summary:
      "Maintain the letters, sounds and example words used by the child ABC, phonics and vocabulary pages.",
    steps: [
      "Open Alphabet. The Letters list appears on the left and the selected letter's form on the right.",
      "Select + Add letter, fill in uppercase, lowercase, letter name, sound and sort order, then select Create letter.",
      "Select a letter in the list, scroll to Example words and fill in Word, Description, Image URL and Audio URL.",
      "Upload an image or audio file with the Upload buttons, or paste a URL, then select Add example.",
      "Use Edit or Delete on an example word, or Delete letter to remove the letter and all of its examples.",
    ],
    notes: [
      "Uppercase and lowercase must each be exactly one character.",
      "Limits: letter name 1–60 characters, sound 1–30, sort order 0–10000, example word 1–60, description 500, URLs 255.",
      "Uploads must be image/* or audio/*, between 1 byte and 5 MB, and require BLOB_READ_WRITE_TOKEN in the environment.",
      "Deleting a letter deletes all of its example words; there is no bulk import for letters or example words.",
      "If the list is empty, run npm run db:seed:alphabet to create A–Z. Changes feed the child alphabet pages immediately.",
      "The list shows Image/Audio labels but no inline preview, so check the URL by opening it if a file looks wrong.",
    ],
    examples: [
      {
        title: "Add the letter A",
        body: `Uppercase: A
Lowercase: a
Letter name: A
Sound (IPA): /eɪ/
Sort order: 0`,
      },
      {
        title: "Add an example word",
        body: `Word: Apple
Description: A crunchy fruit
Image URL: /images/apple.png   (or use Upload)
Audio URL: /audio/apple.mp3     (or use Upload)`,
      },
      {
        title: "Seed A–Z from the terminal",
        body: `npm run db:seed:alphabet`,
      },
    ],
  },
  {
    id: "lessons",
    label: "Lessons",
    href: "/developer/lessons",
    summary:
      "Manage the lesson catalogue, its status workflow, section content and small media uploads.",
    steps: [
      "Open Lessons and use the status filter to review drafts or content awaiting review.",
      "Select Add lesson for a simple record, or use Lesson builder for a full draft.",
      "Choose a lesson in the Review workflow panel to list and add numbered sections with optional media.",
      "Use the workflow buttons to submit, approve, publish or archive the lesson.",
    ],
    notes: [
      "The supported path is draft → submit → approve → publish → archive.",
      "Only approved lessons can be published, and workflow actions require a verified super administrator.",
      "Sections can be added and deleted here but not edited inline.",
      "Uploaded files are limited to 2 MB, are MIME-checked on the server and are attached to a section by URL after saving.",
    ],
    examples: [
      {
        title: "Workflow path",
        body: `draft → in_review → approved → published → archived
Publishing is only offered once the lesson is approved.`,
      },
    ],
  },
  {
    id: "lesson-builder",
    label: "Lesson builder",
    href: "/developer/lessons/builder",
    summary:
      "Author a complete draft lesson with objectives, curriculum mappings, sections, media, examples and exercises.",
    steps: [
      "Open Lesson builder and select a subject. Recent codes for that subject load automatically; choose a pattern to generate a new unused code, or choose to type your own.",
      "Add one or more objectives, optionally linking an indicator and learning objective ID.",
      "Add curriculum mappings using taxonomy IDs and a source reference.",
      "Add sections with one item per line for examples, resources and exercises, then submit.",
    ],
    notes: [
      "Resources use type|url|title and must use image, audio, video, pdf or text.",
      "Exercises use prompt|expected answer; additional pipe-separated values are accepted alternatives.",
      "Students must answer every exercise correctly before completion XP is awarded. Lessons with missing answer keys can still be completed, but do not award completion XP.",
      "Offline lesson submissions stay on the device until reconnecting; the server verifies answers before marking completion or awarding XP.",
      "Run npm run test:e2e to check mobile student navigation and offline quiz, game and lesson submissions after reconnecting.",
      "The builder creates a draft. Move it through review on the Lessons page before publishing.",
      "Lookups load up to 100 subjects and classes; limits are 30 objectives, mappings and sections, with 20 examples, resources or exercises per section.",
    ],
    examples: [
      {
        title: "One item per line",
        body: `Resources:
image|/images/plant.png|Plant diagram
pdf|/files/worksheet.pdf|Worksheet

Exercises:
2 + 2|4
Name the parts of a plant|`,
      },
    ],
  },
  {
    id: "ai-studio",
    label: "AI studio",
    href: "/developer/ai-studio",
    summary:
      "Configure prompts and models, generate learning content, inspect jobs and review prompt versions.",
    steps: [
      "Open AI studio and check Studio status before generating anything.",
      "Use Generate content to choose a generator, topic, age group and optional notes.",
      "Review Prompt versions and Generated content, then inspect Job queue for failures or token usage.",
      "Use Models and Safety oversight to activate configurations and inspect flags.",
    ],
    notes: [
      "Model config values are redacted in API responses; never paste API keys into model config.",
      "Generation is disabled without an AI provider key (MAKENNA_AI_API_KEY, GEMINI_API_KEY or GROQ_API_KEY) and shows no demo content.",
      "Equivalent generation requests are deduplicated for 10 minutes; edited content resets its safety status to pending.",
      "Generated content is not automatically published; approve and publish it through review.",
      "Gemini API keys start with \"AIza\" or \"AQ.\" (the current AI Studio format); an \"AQ.\"-prefixed value is a valid Gemini key, not an OAuth token.",
      "Without AI_PROVIDER set, the provider auto-selects Makenna AI when MAKENNA_AI_API_KEY exists, then Groq when GROQ_API_KEY exists, then Gemini.",
    ],
    examples: [
      {
        title: "Generation request",
        body: `Generator: lesson_outline
Topic: Addition within 20
Age group: 5–6
Notes: Use classroom objects and simple sentences.`,
      },
    ],
  },
  {
    id: "ai-review",
    label: "AI review",
    href: "/developer/ai-review",
    summary:
      "Approve or reject generated learning material and resolve flagged AI safety events.",
    steps: [
      "Open AI review and refresh to load the latest generated content and safety events.",
      "Inspect the JSON preview for each generated item.",
      "Select Approve or Reject; the decision is recorded in the audit trail.",
      "Select Mark resolved for safety events that have been investigated.",
    ],
    notes: [
      "Rejected content does not reach students.",
      "Resolution is an audit action, not a deletion of the original event.",
      "Approval here is separate from lesson publishing.",
      "This is a compact review surface; JSON editing, publishing and regeneration are in AI studio.",
    ],
  },
  {
    id: "ai-tutor",
    label: "AI tutor",
    href: "/developer/ai-tutor",
    summary:
      "Inspect stored tutor conversations and manage tutor limits, prompts, models and job history.",
    steps: [
      "Open Tutor oversight and search or page through Tutor conversations.",
      "Select a conversation to read its stored messages for moderation.",
      "Use Tutor limits to change global rate and retention controls.",
      "Manage prompts, models and generation history in the configuration tables below.",
    ],
    notes: [
      "Message content is shown for moderation only; it cannot be edited or deleted here.",
      "Secret-like model config values are masked in the table.",
      "Safety screening is always enabled for the tutor.",
      "Prompt deletion is disabled, model deletion is allowed and job history is read-only.",
    ],
  },
  {
    id: "ai-evaluation",
    label: "AI evaluation",
    href: "/developer/ai-evaluation",
    summary:
      "Score stored Makenna AI tutor replies for safety, grounding, age fit, hint-first behaviour and provider health.",
    steps: [
      "Open AI evaluation to see the last 14 days of stored tutor replies.",
      "Use the quality checks and daily chart to spot falling scores.",
      "Review the replies needing attention and open AI Tutor to read the full conversation.",
      "Use provider and model usage to confirm the in-house backend is configured and healthy.",
    ],
    notes: [
      "Scores are recomputed deterministically from stored replies; no extra model call is made.",
      "Safety blocks always count as needing attention, even when the rest of a reply scores well.",
      "Grounded replies cite an approved lesson or clearly say the topic is outside the approved set.",
      "Provider usage comes from the existing AI usage log and never includes child message text.",
    ],
  },
  {
    id: "quizzes",
    label: "Quizzes",
    href: "/developer/quizzes",
    summary:
      "Manage the quiz catalogue, publishing state, scoring rules and attempt limits.",
    steps: [
      "Open Quizzes and filter by Published or Unpublished.",
      "Use Add quiz for a catalogue row, or Quiz builder for full question JSON or CSV import.",
      "Set curriculum subject ID, code, title, assessment mode, pass mark and age range.",
      "Select the Questions icon on a row to edit an existing quiz's prompts, answers and marks.",
      "Save, then confirm the quiz appears in the student subject page when published.",
    ],
    notes: [
      "Assessment modes are quiz, practice and topic_assessment.",
      "Maximum attempts of 0 means unlimited; cooldown of 0 means no cooldown.",
      "Correct options are stored in the database and are never returned to the student before submission.",
      "This page manages metadata; full question authoring is in Quiz builder and the Questions editor.",
      "The Questions editor locks a quiz once it has a recorded attempt, because attempt history references question and option IDs.",
      "While a quiz is editable, the editor tracks unsaved changes with a dirty-state guard, beforeunload prompt and Discard action.",
      "A locked quiz can still be duplicated with Duplicate as a new quiz; the copy starts unpublished with a fresh code.",
      "The catalogue can export the visible table to CSV, but it cannot import CSV.",
    ],
    examples: [
      {
        title: "Quiz metadata",
        body: `Curriculum subject: Mathematics · Ghana Primary 2026
Code: basic-addition-1
Title: Basic Addition 1
Assessment mode: quiz
Passing score: 60
Maximum attempts: 0 (unlimited)
Published: checked`,
      },
    ],
  },
  {
    id: "quiz-builder",
    label: "Quiz builder",
    href: "/developer/quizzes/builder",
    summary:
      "Create an assessment tied to a database curriculum subject and topic, with an automatically generated code and validated question import.",
    steps: [
      "Open Quiz builder and choose a Curriculum subject, then select its strand and the most specific available sub-strand or indicator.",
      "Review the suggested title and database-generated unique code, set scoring and age fields, then choose the assessment mode and attempt options.",
      "Add your own instructions or source material, copy the subject-, topic- and age-specific AI prompt, then ask your AI tool to return the required JSON array.",
      "Paste the AI response into Questions (JSON array), select Validate JSON, fix any reported issues, review the questions, then tick the confirmation.",
      "Optionally use Import questions from CSV: choose a CSV file or paste rows, then select Convert to JSON.",
      "Select Create assessment, then follow the created ID link to view the quiz in the catalogue.",
    ],
    notes: [
      "Supported question types: mcq, true_false, fill_blank, matching and short_answer.",
      "Choice questions need at least two options with exactly one marked correct; text questions need an accepted answer and matching questions need at least two unique pairs.",
      "The CSV importer is client-side only: it fills the JSON box and never bypasses the existing server validation.",
      "The AI prompt asks for JSON only and lists the accepted question fields and limits. It uses your instructions plus the selected subject, topic and learner ages; it contains no sample questions.",
      "The subject, strand, sub-strand and indicator are database-backed. The server verifies that the selected topic belongs to the selected subject before saving; the review confirmation is still needed because question wording cannot be reliably classified automatically.",
      "The quiz code is generated from the subject and selected topic, and duplicate codes are avoided within that curriculum subject. The title is suggested from the same selection and can be edited.",
      "CSV columns are type, position, prompt, explanation, marks, options, correct and matches; use | between options, commas between correct option numbers, and prompt=answer pairs separated by ;.",
      "Limits: 1–100 questions, unique positions and prompts, marks 1–10, at most 10 options and 10 matches.",
      "After creation, use the Questions icon on the Quizzes page to edit a quiz until its first recorded attempt; after that, create a corrected quiz or use Duplicate as a new quiz.",
      "Duplicating a quiz copies metadata, questions, options and matches into a new unpublished quiz with a fresh code.",
    ],
    examples: [
      {
        title: "AI drafting guide for JSON questions",
        body: QUIZ_AI_PROMPT,
      },
      {
        title: "CSV equivalent for Import questions from CSV",
        body: `type,position,prompt,explanation,marks,options,correct,matches`,
      },
      {
        title: "How CSV values map",
        body: `options: separate choices with |
correct: 1-based option numbers, e.g. 1 or 1,3
matches: prompt=answer pairs separated by ;
quote any field that contains a comma`,
      },
    ],
  },
  {
    id: "games",
    label: "Games",
    href: "/developer/games",
    summary:
      "Configure learning games shown to students, including engine, rewards and age range.",
    steps: [
      "Open Games and filter by Active or Inactive.",
      "Select Add game and enter a unique code, title, description and game type.",
      "Set XP reward, display order, age range and write the game config JSON.",
      "Save and keep the game active so it appears for eligible students.",
    ],
    notes: [
      "Supported engines include maths-challenge, word-matching, memory-cards, science-challenge, pattern-recognition and coding-logic.",
      "Question count belongs in the config JSON.",
      "Config is a raw JSON textarea; there is no preview or test button on this screen.",
      "Game scores and XP are recorded from real student activity.",
    ],
    examples: [
      {
        title: "Game config",
        body: `{
  "engine": "maths-challenge",
  "questionCount": 10
}`,
      },
    ],
  },
  {
    id: "game-questions",
    label: "Game questions",
    href: "/developer/game-questions",
    summary:
      "Author custom question banks that replace a game's generated round.",
    steps: [
      "Open Game questions and select Add question.",
      "Pick the game the question belongs to; its engine decides how the question plays.",
      "Write the prompt, then enter choices, buckets, answer and explanation as JSON.",
      "Tick Ordered answer for sequencing games and set Pair ID for memory pairs.",
      "Save and keep the question active so the next session can use it.",
    ],
    notes: [
      "Active questions replace generated content for that game; invalid rows are skipped.",
      "Answers stay on the server and are never sent to the browser.",
      "Choice and sorting JSON fields need at least two strings; answers are a string or a string array.",
      "Ordering games build their token bank from the answer sequence, so choices are optional there.",
      "Memory cards need exactly two active rows sharing a pair ID and image.",
    ],
    examples: [
      {
        title: "Choice question",
        body: `Prompt: Which word rhymes with "cat"?
Choices: ["hat", "dog", "sun"]
Answer: "hat"`,
      },
      {
        title: "Ordering question",
        body: `Prompt: Put the morning routine in order.
Ordered: checked
Answer: ["Wake up", "Brush teeth", "Eat breakfast"]`,
      },
      {
        title: "Memory pair",
        body: `Prompt: Find the matching pair
Image: 🍎
Pair ID: apple
Create two rows with these values.`,
      },
    ],
  },
  {
    id: "achievements",
    label: "Achievements",
    href: "/developer/achievements",
    summary:
      "Define milestone achievements that students can unlock in the portal.",
    steps: [
      "Open Achievements and select Add achievement.",
      "Enter a code, title, description and icon name.",
      "Set display order, age range and active state, then save.",
    ],
    notes: [
      "Page wording says badges, but this manages the achievement catalogue.",
      "Achievements are distinct from badges; badges carry server-evaluated criteria and rewards.",
      "The icon name must match an icon supported by the student UI.",
      "Only active achievements in the student's age range are eligible to be exposed.",
    ],
    examples: [
      {
        title: "Create an achievement",
        body: `Code: first-lesson
Title: First Steps
Icon: star
Display order: 1
Minimum age: 5
Maximum age: 8
Active: checked`,
      },
    ],
  },
  {
    id: "badges",
    label: "Badges",
    href: "/developer/badges",
    summary:
      "Define server-evaluated badges with JSON criteria and XP or star rewards.",
    steps: [
      "Open Badges and select Add badge.",
      "Fill in code, title, description, icon and display order.",
      "Enter criteria JSON such as {\"type\":\"quiz_count\",\"threshold\":3}.",
      "Set XP and star rewards plus age range, then save.",
    ],
    notes: [
      "Badge criteria are evaluated on the server, not by the browser.",
      "The form accepts any JSON object; criterion-specific meaning is applied when badges are evaluated.",
      "Rewards are applied through the real XP and star ledger.",
      "Inactive badges remain in the catalogue but are not newly awarded.",
    ],
    examples: [
      {
        title: "Criteria examples",
        body: `{"type":"quiz_count","threshold":3}
{"type":"lesson_count","threshold":10}`,
      },
    ],
  },
  {
    id: "child-daily-learning",
    label: "Child learning streaks",
    summary:
      "Assign one age-appropriate activity per day across the child learning worlds and import reviewed activities into the 100,000-activity journey.",
    steps: [
      "Existing child-world activities are added as starter suggestions automatically.",
      "Create a UTF-8 CSV with exactly this header: code,world,title,description,href,min_age,max_age.",
      "Use world values abc_world, number_world, read_along, story_library, ghana_language, phonics or our_world_science. Use a unique lowercase code and an in-app /child/ route.",
      "From the repository root, run: npm run db:import:daily-learning -- .\\daily-learning.csv",
      "Check the importer output; invalid rows stop the import and duplicate codes update the existing catalog entry.",
      "Before importing on a new deployment, set DATABASE_URL and run npm run db:migrate to apply pending schema migrations.",
    ],
    notes: [
      "Only reviewed CSV activities are imported; the starter suggestions are a small working set, not the 100,000-item catalog.",
      "Learners get one assigned activity per UTC day. Completing it records the assignment and contributes to the learning streak.",
      "The next seven assignments are cached for offline use. A child must load the dashboard while online before disconnecting; offline completions are queued and synchronised after reconnecting.",
      "A browser push reminder is attempted on the first dashboard visit each day. Push requires a child subscription and VAPID configuration; the dashboard card remains available without push.",
      "The 100,000 target is the size of the activity catalog, not a per-child completion quota. Daily assignments continue after the target is reached; completing each assigned activity contributes to the child's streak.",
    ],
    examples: [
      {
        title: "CSV example",
        body: `code,world,title,description,href,min_age,max_age
abc-letter-sound-001,phonics,Find a letter sound,Choose a letter and say its sound.,/child/abc-learning/phonics,5,8
science-weather-001,our_world_science,Observe the weather,Look outside and describe the weather.,/child/discovery,6,10`,
      },
    ],
  },
  {
    id: "reward-rules",
    label: "Reward rules",
    href: "/developer/reward-rules",
    summary:
      "Control the backend XP and star amounts awarded for learning actions.",
    steps: [
      "Open Reward rules and select Add rule.",
      "Enter a unique code and the exact action key used by the server.",
      "Set XP amount, star amount and an optional daily cap.",
      "Save and keep the rule active.",
    ],
    notes: [
      "A daily cap of 0 means unlimited awards, as the form label states.",
      "Action keys must match server event names; a typo will silently stop the rule from applying.",
      "Changing a rule affects future awards, not historical transactions.",
      "There is no reward-issuance simulator on this page; it only edits backend rule rows.",
    ],
    examples: [
      {
        title: "Known action keys",
        body: `lesson_complete
quiz_pass
game_session
game_perfect
daily_challenge
badge
achievement`,
      },
    ],
  },
  {
    id: "certificate-templates",
    label: "Certificate templates",
    href: "/developer/certificate-templates",
    summary:
      "Define the templates used when real assessment milestones issue certificates.",
    steps: [
      "Open Certificate templates and select Add template.",
      "Enter a code, title and description for the template.",
      "Add criteria JSON such as {\"issue\":{\"event\":\"quiz\",\"minScore\":80}}.",
      "Set display order, keep it active and save.",
    ],
    notes: [
      "Templates define eligibility; issued certificates are separate records.",
      "The quiz engine picks the best matching template, so several active templates can coexist.",
      "A template without a readable rule is never issued automatically.",
      "Legacy criteria shaped as {\"type\":\"quiz_mastery\",\"score\":90} are still read, and inactive templates are not used for new issuances.",
    ],
    examples: [
      {
        title: "Award rule",
        body: `{
  "issue": {
    "event": "quiz",
    "minScore": 80
  }
}

Legacy shape:
{"type":"quiz_mastery","score":90}`,
      },
    ],
  },
  {
    id: "certificates",
    label: "Certificates",
    href: "/developer/certificates",
    summary:
      "Review certificates awarded to students from completed learning activity.",
    steps: [
      "Open Certificates to review the issued certificate records.",
      "Search by title or code, or page through the catalogue.",
      "Use Add certificate to record a certificate manually when an awarding flow needs a backfill.",
      "Select a row to edit its title or metadata, or delete an incorrect record.",
    ],
    notes: [
      "Automatic issuance comes from active Certificate templates; this page stores the issued records.",
      "Student ID must reference a real child profile, and Issued at is required.",
      "Metadata is raw JSON stored with the record; it is not interpreted by the certificate engine.",
      "The catalogue can export the visible rows to CSV, but it cannot import CSV.",
    ],
    examples: [
      {
        title: "Manual record",
        body: `Student ID: <paste a real child ID>
Code: reading-star
Title: Reading Star
Issued at: 2026-05-01T09:00
Metadata (JSON): {"source":"manual","note":"Backfilled by developer"}`,
      },
    ],
  },
  {
    id: "content-coverage",
    label: "Content coverage",
    href: "/developer/content-coverage",
    summary:
      "See which subjects and education levels have published lessons and quizzes, and where the gaps are.",
    steps: [
      "Open Content coverage to load the per-subject and per-level published-content totals.",
      "Read the summary cards for the number of lessons, quizzes, subjects with content and subjects without.",
      "Find a subject row and compare the Kindergarten, Primary and JHS columns for missing levels.",
      "Use the lesson and quiz links on a subject row to open that catalogue and add the missing content.",
    ],
    notes: [
      "Counts include published lessons and quizzes only; drafts are ignored.",
      "Levels are non-overlapping age bands, so a lesson is attributed to exactly one band.",
      "Subjects with zero published content are listed separately so you can spot empty imports.",
      "This page is read-only; it never changes content or taxonomy.",
    ],
  },
  {
    id: "analytics",
    label: "Analytics",
    href: "/developer/analytics",
    summary:
      "Read fourteen-day activity trends, account totals and subject engagement from live data.",
    steps: [
      "Open Analytics and wait for the totals, chart and subject table to load.",
      "Read the four totals at the top for platform-wide counts.",
      "Hover a bar in Last 14 days to see that day's parents, students, lessons and AI jobs.",
      "Use Top subjects to compare lesson counts with completed lessons, then Refresh to re-read the data.",
    ],
    notes: [
      "All figures are derived from database records; nothing is sampled or estimated.",
      "The chart covers the last fourteen days only and has no date-range picker.",
      "Top subjects are ordered by lesson and completion counts, not by name.",
      "There is no CSV export or drill-down on this page; use the source catalogues for detail.",
    ],
  },
  {
    id: "notifications",
    label: "Notifications",
    href: "/developer/notifications",
    summary:
      "Broadcast announcements and manage stored notification records.",
    steps: [
      "Open Notifications and fill in the Broadcast a notification form.",
      "Enter a title and message, then choose an audience: all active parents, all active learners, or both.",
      "Leave the specific user ID blank to use the audience, or enter one ID to target only that account.",
      "Select Send notification, then review the stored rows in Notification records below.",
    ],
    notes: [
      "The audience selector defaults to all active parent accounts and reports the split of parents and learners delivered to.",
      "Learner broadcasts reach active children whose family consent is current; they land in the student portal inbox, not the parent one.",
      "A specific user ID overrides the audience and writes only to that account.",
      "Notification records below are database rows; editing a row does not send a new notification.",
      "The records table lists parent-account notifications only; learner inbox rows live in the student notifications table.",
      "The records table supports Export CSV of the visible page but has no CSV import.",
    ],
    examples: [
      {
        title: "Broadcast to all parents",
        body: `Title: New lessons this week
Audience: All active parents
Specific user ID: (leave blank)
Message: Ten new lessons were added to Mathematics and Reading. Open the student portal to try them.`,
      },
      {
        title: "Announce to every family",
        body: `Title: Holiday schedule
Audience: Parents and learners
Message: Lessons pause on Friday and resume on Monday. Have a restful break!`,
      },
      {
        title: "Target one account",
        body: `Title: Support follow-up
Specific user ID: <paste the parent account ID>
Message: We have responded to your support message.`,
      },
    ],
  },
  {
    id: "support",
    label: "Support",
    href: "/developer/support",
    summary:
      "Read messages sent through the public contact form, delivered directly to your developer account.",
    steps: [
      "Open Support to read the inbox; newest messages appear first.",
      "Check the New badge and the unread count at the top.",
      "Read a message, then select Mark all as read when the inbox has been reviewed.",
      "Reply to the sender outside the portal using the contact details in the message.",
    ],
    notes: [
      "Messages come from the public contact form; this page does not compose or send replies.",
      "Mark all as read updates the developer notification records and cannot be undone from this page.",
      "The inbox shows the stored message title, body and timestamp; there is no attachment support.",
      "Set the public support address in Settings so users know where to write.",
    ],
  },
  {
    id: "audit-logs",
    label: "Audit logs",
    href: "/developer/audit-logs",
    summary:
      "Read the immutable trail of sensitive developer actions, with secret-like details redacted before storage.",
    steps: [
      "Open Audit logs to read the newest recorded actions first.",
      "Search by action, entity or actor, or filter by entity type.",
      "Read the action, entity, actor and timestamp columns to trace a change.",
      "Use Export CSV to download the visible page for an investigation.",
    ],
    notes: [
      "This catalogue is read-only: Add, Edit and Delete are not available.",
      "Details containing secrets are redacted before the record is stored, so the original value cannot be recovered here.",
      "The entity filter covers users, students and lessons; other entities still appear under All entities.",
      "Export CSV downloads only the current page and filters, not the full history.",
    ],
    examples: [
      {
        title: "Investigate a role change",
        body: `Search: developer.user.roles
Entity filter: Users
Read: action developer.user.roles, entity ID, actor ID and timestamp`,
      },
    ],
  },
  {
    id: "telemetry",
    label: "Client errors",
    href: "/developer/telemetry",
    summary:
      "Inspect sanitized browser errors, CSP reports, web vitals and offline sync failures reported by the PWA.",
    steps: [
      "Open Client errors to read the latest reports, up to 100 events.",
      "Read the Kind column to separate browser errors, unhandled rejections, CSP violations, offline sync failures and web vitals.",
      "Use Message, Page and Source to locate the failing screen.",
      "Fix the underlying client issue and confirm new reports stop appearing.",
    ],
    notes: [
      "Reports are sanitized and contain no personal learner data.",
      "The page shows at most 100 events and has no search, filter or export controls.",
      "An empty table is normal until a browser error or CSP violation occurs on the deployed app.",
      "Access requires the developer.analytics.read permission.",
    ],
  },
  {
    id: "settings",
    label: "Settings",
    href: "/developer/settings",
    summary:
      "Manage non-secret system settings, feature rollout flags, maintenance mode and the database reset tool.",
    steps: [
      "Open Settings to review current system settings and feature flags.",
      "Use Maintenance mode to close the parent, student and teacher portals; write the message shown, then toggle maintenance.",
      "In System settings, choose child_eligibility_policy, support_email or maintenance_message, enter a value and select Save.",
      "Use Feature flags to add or edit a rollout key, enabled state, rollout percentage and description.",
      "The Danger zone resets the database only after you type RESET DATABASE exactly.",
    ],
    notes: [
      "Secrets stay in environment variables and are never edited here; secret-like values are shown as [redacted].",
      "maintenance_mode is written by the Maintenance panel even though it is not in the System settings dropdown.",
      "Maintenance mode keeps the developer portal open while closing the parent, student and teacher portals.",
      "The database reset deletes learners, parents, lessons, quizzes, AI records and audit history, keeps developer accounts and permissions, switches maintenance on, and requires npm run db:seed afterwards to restore seed content.",
      "child_eligibility_policy must be valid JSON, for example {\"minAge\":5,\"maxAge\":15}.",
    ],
    examples: [
      {
        title: "Child eligibility policy",
        body: `{"minAge":5,"maxAge":15}`,
      },
      {
        title: "Maintenance message",
        body: `We are making a few improvements. Please check back soon.`,
      },
      {
        title: "Feature flag",
        body: `Key: new_quiz_builder
Enabled: checked
Rollout %: 25
Description: Show the rebuilt quiz builder to a quarter of developers.`,
      },
    ],
  },
];
