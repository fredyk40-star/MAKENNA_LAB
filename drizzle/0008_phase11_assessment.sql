ALTER TABLE `quizzes` ADD COLUMN IF NOT EXISTS `assessment_mode` varchar(20) NOT NULL DEFAULT 'quiz';
--> statement-breakpoint
ALTER TABLE `quizzes` ADD COLUMN IF NOT EXISTS `topic` varchar(120);
--> statement-breakpoint
ALTER TABLE `quizzes` ADD COLUMN IF NOT EXISTS `shuffle_questions` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE `quizzes` ADD COLUMN IF NOT EXISTS `shuffle_options` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE `quizzes` ADD COLUMN IF NOT EXISTS `max_attempts` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `quizzes` ADD COLUMN IF NOT EXISTS `cooldown_minutes` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `mode` varchar(20) NOT NULL DEFAULT 'quiz';
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `time_limit_seconds` int;
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `question_order` json;
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `idempotency_key` varchar(100);
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `duration_seconds` int;
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `timed_out` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `result_data` json;
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD COLUMN IF NOT EXISTS `submitted_at` timestamp;
--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD UNIQUE INDEX IF NOT EXISTS `quiz_attempts_idempotency_unique` (`idempotency_key`);
--> statement-breakpoint
ALTER TABLE `student_answers` ADD COLUMN IF NOT EXISTS `response_text` text;
--> statement-breakpoint
ALTER TABLE `student_answers` ADD COLUMN IF NOT EXISTS `response_data` json;
--> statement-breakpoint
ALTER TABLE `student_answers` ADD COLUMN IF NOT EXISTS `marks_awarded` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `student_answers` ADD UNIQUE INDEX IF NOT EXISTS `student_answers_attempt_question_unique` (`quiz_attempt_id`, `question_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `question_matches` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `question_id` varchar(36) NOT NULL,
  `position` int NOT NULL,
  `prompt_text` text NOT NULL,
  `answer_text` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `question_matches_question_idx` (`question_id`),
  CONSTRAINT `question_matches_question_fk` FOREIGN KEY (`question_id`) REFERENCES `questions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
--> statement-breakpoint
ALTER TABLE `games` ADD COLUMN IF NOT EXISTS `instructions` text;
--> statement-breakpoint
ALTER TABLE `games` ADD COLUMN IF NOT EXISTS `config` json;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `game_sessions` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `game_id` varchar(36) NOT NULL,
  `child_id` varchar(36) NOT NULL,
  `client_session_id` varchar(100) NOT NULL,
  `payload` json,
  `score` int NOT NULL DEFAULT 0,
  `correct_count` int NOT NULL DEFAULT 0,
  `total_count` int NOT NULL DEFAULT 0,
  `duration_seconds` int NOT NULL DEFAULT 0,
  `xp_awarded` int NOT NULL DEFAULT 0,
  `stars_awarded` int NOT NULL DEFAULT 0,
  `result_data` json,
  `status` varchar(20) NOT NULL DEFAULT 'in_progress',
  `completed_at` timestamp,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `game_sessions_idempotency_unique` (`child_id`, `game_id`, `client_session_id`),
  INDEX `game_sessions_child_idx` (`child_id`, `created_at`),
  CONSTRAINT `game_sessions_game_fk` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `game_sessions_child_fk` FOREIGN KEY (`child_id`) REFERENCES `children` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD COLUMN IF NOT EXISTS `reference_key` varchar(140);
--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD COLUMN IF NOT EXISTS `balance_after` int;
--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD COLUMN IF NOT EXISTS `previous_hash` varchar(64);
--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD COLUMN IF NOT EXISTS `entry_hash` varchar(64);
--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD UNIQUE INDEX IF NOT EXISTS `xp_transactions_reference_key_unique` (`reference_key`);
--> statement-breakpoint
ALTER TABLE `certificates` ADD COLUMN IF NOT EXISTS `template_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `certificates` ADD COLUMN IF NOT EXISTS `reference_key` varchar(140);
--> statement-breakpoint
ALTER TABLE `certificates` ADD UNIQUE INDEX IF NOT EXISTS `certificates_reference_key_unique` (`reference_key`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `reward_rules` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `code` varchar(60) NOT NULL,
  `action_key` varchar(60) NOT NULL,
  `description` text,
  `xp_amount` int NOT NULL DEFAULT 0,
  `stars_amount` int NOT NULL DEFAULT 0,
  `max_per_day` int NOT NULL DEFAULT 0,
  `is_active` boolean NOT NULL DEFAULT true,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `reward_rules_code_unique` (`code`),
  UNIQUE INDEX `reward_rules_action_unique` (`action_key`)
);
--> statement-breakpoint
INSERT IGNORE INTO `reward_rules` (`id`, `code`, `action_key`, `description`, `xp_amount`, `stars_amount`, `max_per_day`, `is_active`) VALUES
('rule-lesson-complete', 'lesson_complete', 'lesson_complete', 'Completing a lesson', 20, 0, 10, true),
('rule-quiz-pass', 'quiz_pass', 'quiz_pass', 'Passing a quiz or assessment', 30, 1, 10, true),
('rule-game-session', 'game_session', 'game_session', 'Completing an educational game', 10, 0, 20, true),
('rule-achievement', 'achievement', 'achievement', 'Unlocking an achievement', 0, 1, 0, true),
('rule-daily-challenge', 'daily_challenge', 'daily_challenge', 'Completing a daily challenge', 15, 1, 0, true);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `badges` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `code` varchar(60) NOT NULL,
  `title` varchar(150) NOT NULL,
  `description` text,
  `icon_name` varchar(60),
  `criteria` json,
  `reward_xp` int NOT NULL DEFAULT 0,
  `reward_stars` int NOT NULL DEFAULT 0,
  `min_age` int NOT NULL DEFAULT 5,
  `max_age` int NOT NULL DEFAULT 15,
  `display_order` int NOT NULL DEFAULT 0,
  `is_active` boolean NOT NULL DEFAULT true,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `badges_code_unique` (`code`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `student_badges` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `child_id` varchar(36) NOT NULL,
  `badge_id` varchar(36) NOT NULL,
  `evidence` json,
  `unlocked_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `student_badges_child_badge_unique` (`child_id`, `badge_id`),
  CONSTRAINT `student_badges_child_fk` FOREIGN KEY (`child_id`) REFERENCES `children` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `student_badges_badge_fk` FOREIGN KEY (`badge_id`) REFERENCES `badges` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `student_streaks` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `child_id` varchar(36) NOT NULL,
  `current_streak` int NOT NULL DEFAULT 0,
  `longest_streak` int NOT NULL DEFAULT 0,
  `last_activity_date` varchar(10),
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `student_streaks_child_unique` (`child_id`),
  CONSTRAINT `student_streaks_child_fk` FOREIGN KEY (`child_id`) REFERENCES `children` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `daily_challenge_claims` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `child_id` varchar(36) NOT NULL,
  `challenge_id` varchar(36) NOT NULL,
  `claim_date` varchar(10) NOT NULL,
  `xp_awarded` int NOT NULL DEFAULT 0,
  `stars_awarded` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `daily_challenge_claims_unique` (`child_id`, `challenge_id`, `claim_date`),
  CONSTRAINT `daily_challenge_claims_child_fk` FOREIGN KEY (`child_id`) REFERENCES `children` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `certificate_templates` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `code` varchar(60) NOT NULL,
  `title` varchar(200) NOT NULL,
  `description` text,
  `criteria` json,
  `is_active` boolean NOT NULL DEFAULT true,
  `display_order` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `certificate_templates_code_unique` (`code`)
);
--> statement-breakpoint
INSERT IGNORE INTO `certificate_templates` (`id`, `code`, `title`, `description`, `criteria`, `is_active`, `display_order`) VALUES
('cert-template-quiz-mastery', 'quiz_mastery', 'Quiz Mastery', 'Awarded for mastering a topic assessment.', JSON_OBJECT('type', 'quiz_mastery', 'score', 90), true, 1),
('cert-template-perfect-score', 'perfect_score', 'Perfect Score', 'Awarded for a flawless assessment.', JSON_OBJECT('type', 'perfect_score', 'score', 100), true, 2),
('cert-template-learning-milestone', 'learning_milestone', 'Learning Milestone', 'Awarded for reaching a learning milestone.', JSON_OBJECT('type', 'learning_milestone', 'lessons', 10), true, 3);
