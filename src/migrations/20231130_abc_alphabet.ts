import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

// The schema definitions are already in src/lib/db/schema/alphabet.ts.
// This migration creates the tables if they do not exist.

export async function up() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS letters (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      uppercase VARCHAR(1) NOT NULL,
      lowercase VARCHAR(1) NOT NULL,
      name VARCHAR(60) NOT NULL,
      ipa VARCHAR(30) NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY letters_code_unique (uppercase, lowercase),
      INDEX letters_sort_idx (sort_order)
    ) ENGINE=InnoDB;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS letter_examples (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      letter_id VARCHAR(36) NOT NULL,
      word VARCHAR(60) NOT NULL,
      description TEXT,
      image_url VARCHAR(255),
      audio_url VARCHAR(255),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX letter_examples_letter_idx (letter_id),
      CONSTRAINT fk_letter_examples_letter FOREIGN KEY (letter_id) REFERENCES letters(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS learning_progress (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      child_id VARCHAR(36) NOT NULL,
      letter_id VARCHAR(36) NOT NULL,
      completed_flags INT NOT NULL DEFAULT 0,
      points_earned INT NOT NULL DEFAULT 0,
      last_activity_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX lp_child_letter_idx (child_id, letter_id),
      CONSTRAINT fk_lp_child FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_lp_letter FOREIGN KEY (letter_id) REFERENCES letters(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS child_rewards (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      child_id VARCHAR(36) NOT NULL,
      reward_key VARCHAR(60) NOT NULL,
      earned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY child_reward_unique (child_id, reward_key),
      INDEX cr_child_idx (child_id),
      CONSTRAINT fk_cr_child FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB;
  `);
}

export async function down() {
  // Drop in reverse order to avoid FK errors
  await db.execute(sql`DROP TABLE IF EXISTS child_rewards;`);
  await db.execute(sql`DROP TABLE IF EXISTS learning_progress;`);
  await db.execute(sql`DROP TABLE IF EXISTS letter_examples;`);
  await db.execute(sql`DROP TABLE IF EXISTS letters;`);
}
