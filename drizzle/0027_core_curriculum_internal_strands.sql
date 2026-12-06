INSERT INTO `strands` (
	`id`,
	`curriculum_subject_id`,
	`code`,
	`name`,
	`description`,
	`source_reference`,
	`source_url`
)
SELECT
	seed.`id`,
	cs.`id`,
	seed.`code`,
	seed.`name`,
	seed.`description`,
	'MAKENNA LAB internal curriculum taxonomy. Not an official NaCCA/GES strand.',
	NULL
FROM (
	SELECT 'strand-core-math-1' AS `id`, 'mathematics' AS `subject_code`, 'numbers-operations' AS `code`, 'Numbers and Operations' AS `name`, 'Number sense, counting, operations and mathematical fluency.' AS `description`
	UNION ALL SELECT 'strand-core-math-2', 'mathematics', 'patterns-relationships', 'Patterns and Relationships', 'Patterns, relationships, sequences and early algebraic thinking.'
	UNION ALL SELECT 'strand-core-math-3', 'mathematics', 'geometry-measurement', 'Geometry and Measurement', 'Shapes, space, measurement and everyday quantities.'
	UNION ALL SELECT 'strand-core-math-4', 'mathematics', 'problem-solving', 'Mathematical Problem Solving', 'Reasoning and applying mathematics to practical problems.'
	UNION ALL SELECT 'strand-core-sci-1', 'science-stem', 'scientific-inquiry', 'Scientific Inquiry', 'Observation, questions, investigation and evidence-based thinking.'
	UNION ALL SELECT 'strand-core-sci-2', 'science-stem', 'living-things', 'Living Things', 'Plants, animals, people and the relationships among living things.'
	UNION ALL SELECT 'strand-core-sci-3', 'science-stem', 'matter-materials', 'Matter and Materials', 'Properties, uses and changes of common materials.'
	UNION ALL SELECT 'strand-core-sci-4', 'science-stem', 'earth-technology', 'Earth, Environment and Technology', 'Earth systems, care for the environment and useful technologies.'
	UNION ALL SELECT 'strand-core-lang-1', 'language-literacy', 'oral-language-phonics', 'Oral Language and Phonics', 'Listening, speaking, sounds and foundational phonics.'
	UNION ALL SELECT 'strand-core-lang-2', 'language-literacy', 'reading-comprehension', 'Reading and Comprehension', 'Reading fluency, understanding and responding to texts.'
	UNION ALL SELECT 'strand-core-lang-3', 'language-literacy', 'writing', 'Writing', 'Handwriting, spelling and expressing ideas in writing.'
	UNION ALL SELECT 'strand-core-lang-4', 'language-literacy', 'vocabulary-communication', 'Vocabulary and Communication', 'Word knowledge and clear communication for different purposes.'
	UNION ALL SELECT 'strand-core-art-1', 'creative-arts', 'visual-arts', 'Visual Arts', 'Drawing, colour, shape and visual expression.'
	UNION ALL SELECT 'strand-core-art-2', 'creative-arts', 'design-making', 'Design and Making', 'Planning, constructing and improving creative work.'
	UNION ALL SELECT 'strand-core-art-3', 'creative-arts', 'drama-movement', 'Drama and Movement', 'Storytelling, role-play, movement and performance.'
	UNION ALL SELECT 'strand-core-art-4', 'creative-arts', 'creative-expression', 'Creative Expression', 'Exploring ideas, materials and personal expression through art.'
	UNION ALL SELECT 'strand-core-music-1', 'music-rhythm', 'rhythm-beat', 'Rhythm and Beat', 'Steady beat, rhythm patterns and movement.'
	UNION ALL SELECT 'strand-core-music-2', 'music-rhythm', 'singing-listening', 'Singing and Listening', 'Vocal expression and attentive listening to music.'
	UNION ALL SELECT 'strand-core-music-3', 'music-rhythm', 'instruments-sound', 'Instruments and Sound', 'Sound qualities and making music with instruments.'
	UNION ALL SELECT 'strand-core-music-4', 'music-rhythm', 'music-making', 'Music Making', 'Creating, performing and sharing musical ideas.'
	UNION ALL SELECT 'strand-core-social-1', 'social-studies', 'community-citizenship', 'Community and Citizenship', 'Belonging, responsibilities and participation in communities.'
	UNION ALL SELECT 'strand-core-social-2', 'social-studies', 'ghanaian-history-culture', 'Ghanaian History and Culture', 'People, heritage, traditions and Ghana''s past and present.'
	UNION ALL SELECT 'strand-core-social-3', 'social-studies', 'maps-environment', 'Maps and Environment', 'Places, maps and the natural and built environment.'
	UNION ALL SELECT 'strand-core-social-4', 'social-studies', 'people-work', 'People and Work', 'How people meet needs, work together and contribute to society.'
) AS seed
INNER JOIN `curricula` AS curriculum
	ON curriculum.`code` = 'makenna-core'
INNER JOIN `subjects` AS subject
	ON subject.`curriculum_id` = curriculum.`id`
	AND subject.`code` = seed.`subject_code`
INNER JOIN `curriculum_subjects` AS cs
	ON cs.`curriculum_id` = curriculum.`id`
	AND cs.`subject_id` = subject.`id`
WHERE NOT EXISTS (
	SELECT 1
	FROM `strands` AS existing
	WHERE (
		existing.`curriculum_subject_id` = cs.`id`
		AND existing.`code` = seed.`code`
	)
	OR existing.`id` = seed.`id`
);
