import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Parent-submitted requests for a customized child portal account.
 * The schema definition lives in src/lib/db/schema/parent-child.ts.
 */
export async function up() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS child_account_requests (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      parent_id VARCHAR(36) NOT NULL,
      full_name VARCHAR(120) NOT NULL,
      gender VARCHAR(20) NOT NULL,
      age_years INT NOT NULL,
      class_id VARCHAR(36) NULL,
      class_name VARCHAR(150) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      review_note TEXT,
      child_id VARCHAR(36) NULL,
      child_username VARCHAR(40) NULL,
      pin_ciphertext TEXT,
      pin_viewed_at TIMESTAMP NULL,
      reviewed_by VARCHAR(36) NULL,
      reviewed_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX car_parent_status_idx (parent_id, status, created_at),
      INDEX car_status_created_idx (status, created_at),
      CONSTRAINT car_parent_id_fk FOREIGN KEY (parent_id) REFERENCES parent_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT car_class_id_fk FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT car_child_id_fk FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT car_reviewed_by_fk FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB;
  `);
}

export async function down() {
  await db.execute(sql`DROP TABLE IF EXISTS child_account_requests;`);
}
