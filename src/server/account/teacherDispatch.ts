import { teacherCoreRoute } from "./teacher";
import { teacherBillingRoute } from "./teacherBilling";
import { teacherChallengesRoute } from "./teacherChallenges";
import { teacherFeedbackRoute } from "./teacherFeedback";
import type { TeacherCtx } from "./teacherRoutes";

export const isTeacherPath = (p: string) => p === "/api/teacher" || p.startsWith("/api/teacher/") || p === "/api/student" || p.startsWith("/api/student/");

/** First module that owns the path answers; modules are ordered most-specific first. */
export async function handleTeacherApi(ctx: TeacherCtx): Promise<Response> {
    for (const route of [teacherBillingRoute, teacherChallengesRoute, teacherFeedbackRoute, teacherCoreRoute]) {
        const res = await route(ctx);
        if (res) return res;
    }
    return ctx.json({ error: "Not found", code: "not_found" }, 404);
}
