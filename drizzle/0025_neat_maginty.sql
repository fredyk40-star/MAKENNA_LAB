ALTER TABLE `achievements` ADD `criteria` json;--> statement-breakpoint
ALTER TABLE `achievements` ADD `reward_xp` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `achievements` ADD `reward_stars` int DEFAULT 1 NOT NULL;