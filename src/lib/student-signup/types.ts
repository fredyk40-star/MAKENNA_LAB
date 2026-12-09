export type StudentAccountStatus = "pending_verification" | "active" | "suspended";

/** Row shape of `public.student_accounts` in the Supabase project. */
export type StudentAccountRow = {
  id: string;
  email: string;
  first_name: string;
  last_name: string | null;
  date_of_birth: string;
  age_years: number;
  school_class: string;
  teacher_class_id: string | null;
  teacher_class_name: string | null;
  learning_language: string;
  learning_interests: string[];
  avatar_id: string;
  username: string;
  pin_hash: string;
  status: StudentAccountStatus;
  failed_pin_attempts: number;
  locked_until: string | null;
  last_login_at: string | null;
  consent_version: string;
  consent_accepted_at: string;
  consent_ip: string | null;
  email_verified_at: string | null;
  /** MySQL `children.id` once the account has been linked to the learning DB. */
  mysql_child_id: string | null;
  mysql_linked_at: string | null;
  created_at: string;
  updated_at: string;
};

export type StudentVerificationTokenRow = {
  id: string;
  student_id: string;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
};

export type StudentAccountSessionRow = {
  id: string;
  student_id: string;
  token_hash: string;
  expires_at: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string;
};

/** Public account shape returned to pages and route handlers. Never includes the PIN hash. */
export type SelfSignupStudent = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  username: string;
  dateOfBirth: string;
  ageYears: number;
  schoolClass: string;
  teacherClassId: string | null;
  teacherClassName: string | null;
  learningLanguage: string;
  learningInterests: string[];
  avatarId: string;
  emailVerifiedAt: string | null;
  /** True once a MySQL child profile exists for this account. */
  learningLinked: boolean;
  createdAt: string;
};

export type SelfSignupLoginResult = {
  student: SelfSignupStudent;
  token: string;
  expiresAt: Date;
  /** Which cookie the route should issue for this login. */
  sessionKind: "child" | "self-signup";
  mysqlChildId: string | null;
};

export type VerifyStudentEmailResult =
  | { ok: true; student: SelfSignupStudent; alreadyVerified: boolean }
  | { ok: false; reason: "invalid" | "expired" };

export function toSelfSignupStudent(row: StudentAccountRow): SelfSignupStudent {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    username: row.username,
    dateOfBirth: row.date_of_birth,
    ageYears: row.age_years,
    schoolClass: row.school_class,
    teacherClassId: row.teacher_class_id,
    teacherClassName: row.teacher_class_name,
    learningLanguage: row.learning_language,
    learningInterests: row.learning_interests ?? [],
    avatarId: row.avatar_id,
    emailVerifiedAt: row.email_verified_at,
    learningLinked: Boolean(row.mysql_child_id),
    createdAt: row.created_at,
  };
}
