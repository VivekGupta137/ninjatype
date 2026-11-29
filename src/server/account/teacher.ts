import type { Client } from "@libsql/client";
import type { Env } from "./env";
import type { StudentLink, TeacherMe } from "../../lib/teacher/types";
import type { TeacherRoute } from "./teacherRoutes";

/** OWNER: backend-core worker. Teacher profile, links, session ingest, roster, summary, CSV, student link endpoints. */
export const teacherCoreRoute: TeacherRoute = async () => null;
/** For GET /api/me: null when the user has no teacher_profile. */
export async function teacherMe(_client: Client, _env: Env, _user: { id: string; email: string }): Promise<TeacherMe | null> { return null; }
/** For GET /api/me: the student's current pending/active/paused link, if any. */
export async function studentLinkFor(_client: Client, _userId: string): Promise<StudentLink | null> { return null; }
