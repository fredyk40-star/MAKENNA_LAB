export type DeveloperNote = {
  id: string;
  label: string;
  href: string;
  summary: string;
  steps: string[];
  notes: string[];
};

export const developerWorkflow = [
  "Curriculum",
  "Taxonomy",
  "Subjects",
  "Lessons and quizzes",
  "Builders",
  "Games and rewards",
  "AI setup",
  "AI review and tutor",
];

export const developerNotes: DeveloperNote[] = [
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
      "Exercises use prompt|expected answer; the answer is optional.",
      "The builder creates a draft. Move it through review on the Lessons page before publishing.",
      "Lookups load up to 100 subjects and classes; limits are 30 objectives, mappings and sections, with 20 examples, resources or exercises per section.",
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
      "Generation is disabled without an AI provider key (GEMINI_API_KEY or GROQ_API_KEY) and shows no demo content.",
      "Equivalent generation requests are deduplicated for 10 minutes; edited content resets its safety status to pending.",
      "Generated content is not automatically published; approve and publish it through review.",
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
    id: "quizzes",
    label: "Quizzes",
    href: "/developer/quizzes",
    summary:
      "Manage the quiz catalogue, publishing state, scoring rules and attempt limits.",
    steps: [
      "Open Quizzes and filter by Published or Unpublished.",
      "Use Add quiz for a catalogue row, or Quiz builder for full question JSON.",
      "Set curriculum subject ID, code, title, assessment mode, pass mark and age range.",
      "Save, then confirm the quiz appears in the student subject page when published.",
    ],
    notes: [
      "Assessment modes are quiz, practice and topic_assessment.",
      "Maximum attempts of 0 means unlimited; cooldown of 0 means no cooldown.",
      "Correct options are stored in the database and are never returned to the student before submission.",
      "This page manages metadata only; question authoring is in Quiz builder.",
    ],
  },
  {
    id: "quiz-builder",
    label: "Quiz builder",
    href: "/developer/quizzes/builder",
    summary:
      "Create a full assessment from validated question JSON with multiple question types.",
    steps: [
      "Open Quiz builder and fill in the curriculum subject ID, code, title, topic and scoring fields.",
      "Choose the assessment mode and set shuffle, published and attempt options.",
      "Replace the example JSON with your question array and select Create assessment.",
      "Follow the created ID link to view the quiz in the catalogue.",
    ],
    notes: [
      "Supported question types: mcq, true_false, fill_blank, matching and short_answer.",
      "Choice questions need at least two options with exactly one marked correct; text questions need an accepted answer and matching questions need at least two unique pairs.",
      "The subject ID defaults to a hardcoded mathematics curriculum subject and Published defaults to true — change both before saving.",
      "Invalid JSON is rejected in the browser and the server enforces a maximum of 100 questions.",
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
      "Add criteria JSON such as {\"type\":\"quiz_mastery\",\"score\":90}.",
      "Set display order, keep it active and save.",
    ],
    notes: [
      "Templates define eligibility; issued certificates are separate records.",
      "Criteria is raw JSON; this page manages templates, not individual certificates.",
      "Certificates come from real assessment milestones, never from fabricated statistics.",
      "Inactive templates are not used for new issuances.",
    ],
  },
];
