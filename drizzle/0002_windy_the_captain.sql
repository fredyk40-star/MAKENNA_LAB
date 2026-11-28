CREATE TABLE `child_sessions` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`ip_address` varchar(45),
	`user_agent` text,
	`expires_at` timestamp NOT NULL,
	`last_seen_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `child_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `child_sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `daily_challenges` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`age_group_code` varchar(40) NOT NULL,
	`title` varchar(150) NOT NULL,
	`description` text NOT NULL,
	`type` varchar(30) NOT NULL,
	`target_value` int NOT NULL DEFAULT 1,
	`reward_xp` int NOT NULL DEFAULT 15,
	`reward_stars` int NOT NULL DEFAULT 1,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `daily_challenges_id` PRIMARY KEY(`id`),
	CONSTRAINT `daily_challenges_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `subjects` ADD `display_order` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `subjects` ADD `icon_name` varchar(60);--> statement-breakpoint
ALTER TABLE `subjects` ADD `color` varchar(30);--> statement-breakpoint
ALTER TABLE `subjects` ADD `is_active` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `subjects` ADD `min_age` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `subjects` ADD `max_age` int DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `is_published` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `sort_order` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `min_age` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `max_age` int DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `xp_reward` int DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `is_published` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `sort_order` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `min_age` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `max_age` int DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `xp_reward` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `achievements` ADD `min_age` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `achievements` ADD `max_age` int DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE `achievements` ADD `display_order` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `achievements` ADD `is_active` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `game_type` varchar(40) DEFAULT 'practice' NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `min_age` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `max_age` int DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `display_order` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `student_levels` ADD `stars` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `child_sessions` ADD CONSTRAINT `child_sessions_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `child_sessions_child_id_idx` ON `child_sessions` (`child_id`);--> statement-breakpoint
CREATE INDEX `daily_challenges_age_group_idx` ON `daily_challenges` (`age_group_code`);
--> statement-breakpoint
INSERT INTO `parent_consents` (`id`, `child_id`, `parent_id`, `consent_version`, `status`, `granted_at`, `created_at`)
SELECT UUID(), c.`id`, c.`parent_id`, 'v1', 'granted', NOW(), NOW()
FROM `children` c
WHERE NOT EXISTS (
  SELECT 1 FROM `parent_consents` pc
  WHERE pc.`child_id` = c.`id` AND pc.`consent_version` = 'v1'
);