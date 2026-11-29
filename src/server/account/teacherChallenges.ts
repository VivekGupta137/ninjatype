import type { Client } from "@libsql/client";
import type { TeacherRoute } from "./teacherRoutes";

/** OWNER: backend-challenges worker. Teacher challenge CRUD/detail + student challenge list; result derivation. */
export const teacherChallengesRoute: TeacherRoute = async () => null;
/** Called by core when a session arrives with challengeId for an active link. Must be idempotent per (challenge, link, session). */
export async function recordChallengeResult(_client: Client, _linkId: string, _challengeId: string, _session: { id: string; wpm: number; accuracy: number; timestamp: number }): Promise<void> {}
/** Number of active challenges addressed to the link that are not done yet. */
export async function openChallengeCount(_client: Client, _linkId: string, _now = Date.now()): Promise<number> { return 0; }
/** Remove everything challenge-related for the link (called when a student leaves with purge). */
export async function purgeChallengeData(_client: Client, _linkId: string): Promise<void> {}
