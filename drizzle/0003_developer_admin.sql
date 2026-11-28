CREATE TABLE `super_admin_mfa` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`secret_ciphertext` text NOT NULL,
	`recovery_codes` json,
	`enrolled_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `super_admin_mfa_id` PRIMARY KEY(`id`),
	CONSTRAINT `super_admin_mfa_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `auth_mfa_challenges` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`purpose` varchar(20) NOT NULL DEFAULT 'login',
	`expires_at` timestamp NOT NULL,
	`consumed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auth_mfa_challenges_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_mfa_challenges_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `admin_setup_tokens` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `admin_setup_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_setup_tokens_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `permission_definitions` (
	`id` varchar(36) NOT NULL,
	`code` varchar(100) NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `permission_definitions_id` PRIMARY KEY(`id`),
	CONSTRAINT `permission_definitions_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` varchar(36) NOT NULL,
	`role_id` varchar(36) NOT NULL,
	`permission_code` varchar(100) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `role_permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `role_permissions_unique` UNIQUE(`role_id`,`permission_code`)
);
--> statement-breakpoint
CREATE TABLE `resource_assets` (
	`id` varchar(36) NOT NULL,
	`file_name` varchar(200) NOT NULL,
	`mime_type` varchar(120) NOT NULL,
	`size_bytes` int NOT NULL,
	`content_base64` longtext NOT NULL,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `resource_assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `sessions` ADD `mfa_verified_at` timestamp;--> statement-breakpoint
ALTER TABLE `lessons` ADD `status` varchar(20) DEFAULT 'published' NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `submitted_at` timestamp;--> statement-breakpoint
ALTER TABLE `lessons` ADD `reviewed_at` timestamp;--> statement-breakpoint
ALTER TABLE `lessons` ADD `reviewed_by` varchar(36);--> statement-breakpoint
ALTER TABLE `lessons` ADD `archived_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `review_status` varchar(20) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `reviewed_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `reviewed_by` varchar(36);--> statement-breakpoint
ALTER TABLE `super_admin_mfa` ADD CONSTRAINT `super_admin_mfa_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `auth_mfa_challenges` ADD CONSTRAINT `auth_mfa_challenges_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `admin_setup_tokens` ADD CONSTRAINT `admin_setup_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `auth_mfa_challenges_user_id_idx` ON `auth_mfa_challenges` (`user_id`);--> statement-breakpoint
CREATE INDEX `admin_setup_tokens_user_id_idx` ON `admin_setup_tokens` (`user_id`);--> statement-breakpoint
CREATE INDEX `role_permissions_role_id_idx` ON `role_permissions` (`role_id`);--> statement-breakpoint
UPDATE `lessons` SET `status` = CASE WHEN `is_published` = true THEN 'published' ELSE 'draft' END;
