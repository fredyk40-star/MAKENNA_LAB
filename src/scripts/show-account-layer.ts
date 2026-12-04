import "../lib/db/env";

import type { RowDataPacket } from "mysql2/promise";

import { db } from "@/lib/db";

/**
 * READ-ONLY: prints the account layer (users, parents, children, child
 * credentials, consents, account requests) with relationships, so test vs.
 * real accounts can be reviewed before any deletion.
 *
 * Never writes. Never prints password/PIN/token hashes.
 */

function fmt(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}

function row(cells: Array<string | number>, widths: number[]): string {
  return cells
    .map((cell, index) => String(cell ?? "-").padEnd(widths[index] ?? 12).slice(0, widths[index] ?? 12))
    .join(" | ");
}

async function main(): Promise<void> {
  const pool = db.$client.promise();
  const connection = await pool.getConnection();
  try {
    const [users] = await connection.query<RowDataPacket[]>(
      `SELECT u.id, u.email, u.full_name, u.status, u.email_verified_at, u.last_login_at, u.created_at,
              GROUP_CONCAT(r.code ORDER BY r.code) AS roles
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.id
         LEFT JOIN roles r ON r.id = ur.role_id
        GROUP BY u.id
        ORDER BY u.created_at`,
    );

    console.log("\n=== USERS (accounts) ===\n");
    console.log(row(["EMAIL", "NAME", "STATUS", "VERIFIED", "LAST LOGIN", "CREATED", "ROLES"], [34, 20, 9, 9, 11, 11, 22]));
    console.log("-".repeat(130));
    for (const u of users) {
      console.log(
        row(
          [
            fmt(u.email),
            fmt(u.full_name),
            fmt(u.status),
            u.email_verified_at ? "yes" : "no",
            fmt(u.last_login_at),
            fmt(u.created_at),
            fmt(u.roles),
          ],
          [34, 20, 9, 9, 11, 11, 22],
        ),
      );
    }

    const [parents] = await connection.query<RowDataPacket[]>(
      `SELECT pp.id, pp.full_name, pp.relationship_code, pp.created_at,
              u.email AS user_email, u.status AS user_status,
              (SELECT COUNT(*) FROM children c WHERE c.parent_id = pp.id) AS child_count
         FROM parent_profiles pp
         JOIN users u ON u.id = pp.user_id
        ORDER BY pp.created_at`,
    );

    console.log("\n=== PARENT PROFILES ===\n");
    console.log(row(["PARENT NAME", "RELATION", "LOGIN EMAIL", "USER STATUS", "CHILDREN", "CREATED"], [20, 10, 34, 11, 9, 11]));
    console.log("-".repeat(105));
    for (const p of parents) {
      console.log(
        row(
          [fmt(p.full_name), fmt(p.relationship_code), fmt(p.user_email), fmt(p.user_status), fmt(p.child_count), fmt(p.created_at)],
          [20, 10, 34, 11, 9, 11],
        ),
      );
    }

    const [kids] = await connection.query<RowDataPacket[]>(
      `SELECT c.id, c.first_name, c.last_name, c.age_years, c.age_group_code, c.school_class, c.status, c.created_at,
              pp.full_name AS parent_name, u.email AS parent_email,
              cc.username, cc.ai_tutor_enabled,
              (SELECT pc.status FROM parent_consents pc WHERE pc.child_id = c.id ORDER BY pc.created_at DESC LIMIT 1) AS consent_status
         FROM children c
         JOIN parent_profiles pp ON pp.id = c.parent_id
         JOIN users u ON u.id = pp.user_id
         LEFT JOIN child_credentials cc ON cc.child_id = c.id
        ORDER BY c.created_at`,
    );

    console.log("\n=== CHILDREN (student profiles) ===\n");
    console.log(
      row(
        ["CHILD", "AGE", "AGE GROUP", "CLASS", "STATUS", "PARENT", "PARENT EMAIL", "USERNAME", "TUTOR", "CONSENT", "CREATED"],
        [16, 4, 11, 14, 8, 16, 28, 16, 6, 9, 11],
      ),
    );
    console.log("-".repeat(160));
    for (const k of kids) {
      console.log(
        row(
          [
            `${fmt(k.first_name)} ${fmt(k.last_name)}`.trim(),
            fmt(k.age_years),
            fmt(k.age_group_code),
            fmt(k.school_class),
            fmt(k.status),
            fmt(k.parent_name),
            fmt(k.parent_email),
            fmt(k.username),
            k.ai_tutor_enabled ? "on" : "off",
            fmt(k.consent_status),
            fmt(k.created_at),
          ],
          [16, 4, 11, 14, 8, 16, 28, 16, 6, 9, 11],
        ),
      );
    }

    const [requests] = await connection.query<RowDataPacket[]>(
      `SELECT car.full_name, car.gender, car.age_years, car.class_name, car.status, car.child_username, car.created_at,
              pp.full_name AS parent_name, u.email AS parent_email
         FROM child_account_requests car
         LEFT JOIN parent_profiles pp ON pp.id = car.parent_id
         LEFT JOIN users u ON u.id = pp.user_id
        ORDER BY car.created_at`,
    );

    console.log("\n=== CHILD ACCOUNT REQUESTS ===\n");
    if (requests.length === 0) {
      console.log("(none)");
    } else {
      console.log(row(["CHILD", "AGE", "GENDER", "CLASS", "STATUS", "PARENT", "PARENT EMAIL", "CREATED"], [18, 4, 8, 16, 9, 18, 30, 11]));
      console.log("-".repeat(130));
      for (const r of requests) {
        console.log(
          row(
            [
              fmt(r.full_name),
              fmt(r.age_years),
              fmt(r.gender),
              fmt(r.class_name),
              fmt(r.status),
              fmt(r.parent_name),
              fmt(r.parent_email),
              fmt(r.created_at),
            ],
            [18, 4, 8, 16, 9, 18, 30, 11],
          ),
        );
      }
    }

    console.log("\n=== SUMMARY COUNTS ===\n");
    for (const table of ["users", "parent_profiles", "children", "child_credentials", "parent_consents", "child_preferences", "child_account_requests"]) {
      const [rows] = await connection.query<RowDataPacket[]>(`SELECT COUNT(*) AS c FROM \`${table}\``);
      console.log(`   ${table.padEnd(24)} ${String(rows[0]?.c ?? 0).padStart(5)}`);
    }
    console.log("");
  } finally {
    connection.release();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
