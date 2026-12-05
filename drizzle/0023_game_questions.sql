CREATE TABLE `game_questions` (
	`id` varchar(36) NOT NULL,
	`game_id` varchar(36) NOT NULL,
	`position` int NOT NULL DEFAULT 0,
	`prompt` text NOT NULL,
	`passage` text,
	`image` varchar(120),
	`choices` json,
	`buckets` json,
	`ordered` boolean NOT NULL DEFAULT false,
	`answer` json NOT NULL,
	`pair_id` varchar(60),
	`explanation` text,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `game_questions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `game_questions` ADD CONSTRAINT `game_questions_game_id_games_id_fk` FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `game_questions_game_idx` ON `game_questions` (`game_id`,`is_active`,`position`);