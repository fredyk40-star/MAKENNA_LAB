import "./src/lib/db/env";
import { db } from "./src/lib/db";
import { getSupabaseAdmin, isSupabaseConfigured } from "./src/lib/supabase/server";

const KEEP_PARENT_EMAIL = "addaef79@gmail.com";
const DELETE_CHILD_IDS = [
  "01f55458-f989-4834-b2eb-1d780528e16d", // kid-167803
  "a4e454a4-eeca-44d3-b047-e070dd8ef369", // promise_c3834b
  "da5dc0e1-3af3-482a-b335-fe3dc748d58c", // agya_ku_5af81c
  "76ad69db-bdf0-469b-aef1-9a5179f80941", // frederick_addae_be49a0 (self-signup)
];
const DELETE_USER_IDS = [
  "339cb62f-64d0-4a1d-939f-0197bd9cca1f", // justiceoluwayemi6@gmail.com
  "36d52f69-a071-4b75-a6cb-fb4f093c7dc9", // synthetic guardian for frederick self-signup
  "ed84da66-7bb8-4a66-b37f-b730db0ad47e", // addaifrederick58@gmail.com teacher
];
const DELETE_PARENT_PROFILE_IDS = [
  "38299117-de19-42f8-b551-869452c2560b", // justice
  "731fabf9-e8a2-439f-83bd-ff887dc4fdd3", // frederick synthetic guardian
];
const SUPABASE_STUDENT_ACCOUNT_ID = "f7d131f4-b4b1-4315-85cc-d69870e71436";

async function del(conn: any, sql: string, params: any[]) {
  const [res] = await conn.query(sql, params);
  const affected = (res as any)?.affectedRows ?? 0;
  console.log(affected.toString().padStart(4), "rows |", sql.replace(/\s+/g, " ").trim().slice(0, 140));
  return affected;
}

async function main() {
  if (!isSupabaseConfigured()) throw new Error("Supabase not configured");
  const pool = (db as any).$client.promise();
  const conn = await pool.getConnection();
  try {
    // Safety checks
    const [keepRows] = await conn.query(`SELECT u.id,u.email FROM users u WHERE LOWER(u.email)=?`, [KEEP_PARENT_EMAIL.toLowerCase()]);
    console.log("KEEP parent user:", keepRows);
    const [childRows] = await conn.query(`SELECT c.id,c.first_name,c.last_name,cc.username,pp.user_id,u.email as parent_email FROM children c LEFT JOIN child_credentials cc ON cc.child_id=c.id JOIN parent_profiles pp ON pp.id=c.parent_id JOIN users u ON u.id=pp.user_id WHERE c.id IN (${DELETE_CHILD_IDS.map(()=>'?').join(',')})`, DELETE_CHILD_IDS);
    console.log("Children to delete:"); console.table(childRows);
    const [userRows] = await conn.query(`SELECT id,email,full_name FROM users WHERE id IN (${DELETE_USER_IDS.map(()=>'?').join(',')})`, DELETE_USER_IDS);
    console.log("Users to delete:"); console.table(userRows);

    const bad = (childRows as any[]).filter(r => String(r.parent_email).toLowerCase() !== KEEP_PARENT_EMAIL.toLowerCase() && r.id !== "76ad69db-bdf0-469b-aef1-9a5179f80941");
    if (bad.length) throw new Error("Safety check failed: unexpected parent for child rows: " + JSON.stringify(bad));

    await conn.beginTransaction();

    // Child-dependent rows (explicit, even if some cascade)
    for (const childId of DELETE_CHILD_IDS) {
      const p = [childId];
      await del(conn, `DELETE FROM ai_messages WHERE conversation_id IN (SELECT id FROM ai_conversations WHERE child_id = ?)`, p).catch(()=>0);
      await del(conn, `DELETE FROM ai_conversations WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM ai_safety_events WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM ai_usage_logs WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM lesson_progress WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM learning_progress WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM quiz_attempts WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM student_answers WHERE attempt_id IN (SELECT id FROM quiz_attempts WHERE child_id = ?)`, p).catch(()=>0);
      await del(conn, `DELETE FROM game_sessions WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM game_scores WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM child_rewards WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM xp_transactions WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM student_levels WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM student_badges WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM student_achievements WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM student_streaks WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM certificates WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM daily_challenge_claims WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM child_daily_learning_assignments WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM number_activity_progress WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM vocabulary_progress WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM student_notifications WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM notification_preferences WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM push_subscriptions WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM parent_consents WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM child_sessions WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM child_credentials WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM child_preferences WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM child_settings WHERE child_id = ?`, p);
      await del(conn, `DELETE FROM data_deletion_requests WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM lesson_reviews WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `UPDATE child_account_requests SET child_id = NULL WHERE child_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM children WHERE id = ?`, p);
    }

    // Delete selected parent profiles / users (justice pending parent, synthetic guardian, teacher)
    for (const ppId of DELETE_PARENT_PROFILE_IDS) {
      const p = [ppId];
      await del(conn, `DELETE FROM child_account_requests WHERE parent_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM parent_consents WHERE parent_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM parent_digest_sends WHERE parent_profile_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM children WHERE parent_id = ?`, p).catch(()=>0); // should be none
      await del(conn, `DELETE FROM parent_profiles WHERE id = ?`, p);
    }

    for (const userId of DELETE_USER_IDS) {
      const p = [userId];
      await del(conn, `DELETE FROM user_roles WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM sessions WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM email_verifications WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM password_resets WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM login_attempts WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM auth_mfa_challenges WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM super_admin_mfa WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM admin_permissions WHERE admin_user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM admin_setup_tokens WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM teacher_class_links WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `UPDATE class_assignments SET assigned_by = NULL WHERE assigned_by = ?`, p).catch(()=>0);
      await del(conn, `UPDATE class_quiz_assignments SET assigned_by = NULL WHERE assigned_by = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM notification_preferences WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM push_subscriptions WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM notifications WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM parent_digest_sends WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM data_deletion_requests WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM ai_conversations WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM ai_generation_jobs WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM ai_safety_events WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM ai_usage_logs WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `UPDATE child_account_requests SET reviewed_by = NULL WHERE reviewed_by = ?`, p).catch(()=>0);
      // ensure no parent profile remains
      await del(conn, `DELETE FROM parent_profiles WHERE user_id = ?`, p).catch(()=>0);
      await del(conn, `DELETE FROM users WHERE id = ?`, p);
    }

    await conn.commit();
    console.log("MySQL transaction committed.");
  } catch (e) {
    await conn.rollback();
    console.error("Rolled back MySQL transaction.");
    throw e;
  } finally {
    conn.release();
  }

  // Supabase cleanup
  const supabase = getSupabaseAdmin();
  const id = SUPABASE_STUDENT_ACCOUNT_ID;
  const delRes = async (label: string, p: PromiseLike<any>) => {
    const r: any = await p;
    console.log(label, r.error ? "ERROR:"+r.error.message : "ok", "count="+(r.count ?? (r.data?.length ?? "-")));
  };
  await delRes("referral_signups invitee", supabase.from("student_referral_signups").delete({ count: "exact" }).eq("invitee_account_id", id));
  await delRes("referral_signups inviter", supabase.from("student_referral_signups").delete({ count: "exact" }).eq("inviter_student_id", id));
  await delRes("referral_claims", supabase.from("student_referral_claims").delete({ count: "exact" }).eq("inviter_student_id", id));
  await delRes("sessions", supabase.from("student_account_sessions").delete({ count: "exact" }).eq("student_id", id));
  await delRes("verification tokens", supabase.from("student_email_verification_tokens").delete({ count: "exact" }).eq("student_id", id));
  await delRes("student_accounts", supabase.from("student_accounts").delete({ count: "exact" }).eq("id", id));
  process.exit(0);
}
main().catch(e=>{ console.error(e); process.exit(1); });
