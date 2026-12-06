CREATE TABLE `subject_education_levels` (
	`id` varchar(36) NOT NULL,
	`subject_id` varchar(36) NOT NULL,
	`education_level_id` varchar(36) NOT NULL,
	`is_available` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `subject_education_levels_id` PRIMARY KEY(`id`),
	CONSTRAINT `subject_education_levels_unique` UNIQUE(`subject_id`,`education_level_id`)
);
--> statement-breakpoint
CREATE TABLE `quiz_classes` (
	`id` varchar(36) NOT NULL,
	`quiz_id` varchar(36) NOT NULL,
	`class_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `quiz_classes_id` PRIMARY KEY(`id`),
	CONSTRAINT `quiz_classes_unique` UNIQUE(`quiz_id`,`class_id`)
);
--> statement-breakpoint
ALTER TABLE `subject_education_levels` ADD CONSTRAINT `subject_education_levels_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `subject_education_levels` ADD CONSTRAINT `subject_edu_levels_level_fk` FOREIGN KEY (`education_level_id`) REFERENCES `education_levels`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `quiz_classes` ADD CONSTRAINT `quiz_classes_quiz_id_quizzes_id_fk` FOREIGN KEY (`quiz_id`) REFERENCES `quizzes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `quiz_classes` ADD CONSTRAINT `quiz_classes_class_id_classes_id_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `subject_education_levels_level_idx` ON `subject_education_levels` (`education_level_id`);--> statement-breakpoint
CREATE INDEX `quiz_classes_class_idx` ON `quiz_classes` (`class_id`);
--> statement-breakpoint
INSERT INTO `subject_education_levels` (`id`, `subject_id`, `education_level_id`, `is_available`, `created_at`)
SELECT UUID(), s.`id`, el.`id`, true, NOW()
FROM `subjects` AS s
CROSS JOIN `education_levels` AS el
WHERE s.`id` IN (
	'subject-mathematics',
	'subject-science-stem',
	'subject-language-literacy',
	'subject-creative-arts',
	'subject-music-rhythm',
	'subject-social-studies'
)
AND NOT EXISTS (
	SELECT 1
	FROM `subject_education_levels` AS existing
	WHERE existing.`subject_id` = s.`id`
		AND existing.`education_level_id` = el.`id`
);