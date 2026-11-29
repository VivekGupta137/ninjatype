import type { Client } from "@libsql/client";
import type { TeacherRoute } from "./teacherRoutes";

/** OWNER: backend-feedback worker. Teacher -> student feedback and student replies. */
export const teacherFeedbackRoute: TeacherRoute = async () => null;
/** Unread teacher messages for a student's link. */
export async function unreadForStudent(_client: Client, _linkId: string): Promise<number> { return 0; }
/** linkId -> unread student replies, for all links of a teacher. */
export async function unreadFromStudents(_client: Client, _teacherId: string): Promise<Map<string, number>> { return new Map(); }
/** Delete feedback for the link (student left with purge). */
export async function purgeFeedback(_client: Client, _linkId: string): Promise<void> {}
