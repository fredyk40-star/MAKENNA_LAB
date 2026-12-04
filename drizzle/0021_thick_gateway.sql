ALTER TABLE `push_outbox` ADD `vapid_key_version` varchar(64);--> statement-breakpoint
ALTER TABLE `push_subscriptions` ADD `vapid_key_version` varchar(64);