import type { Client } from "@libsql/client";
import type { Env } from "./env";
import type { TeacherBilling, TeacherPlan } from "../../lib/teacher/types";
import type { TeacherRoute } from "./teacherRoutes";

/** OWNER: backend-billing worker. Teacher Premium via Dodo (monthly/yearly, no trial), webhook events, plan resolution. */
export const teacherBillingRoute: TeacherRoute = async () => null;
export interface TeacherPlanInfo { plan: TeacherPlan; studentLimit: number; billing: TeacherBilling | null }
/** Single source of truth for a teacher's plan: premium/school from teacher_subscription / grants, else free (limit 3). */
export async function teacherPlan(_client: Client, _env: Env, _user: { id: string; email: string }, _now = Date.now()): Promise<TeacherPlanInfo> { return { plan: "free", studentLimit: 3, billing: null }; }
/** Webhook hook: returns null when the event is not a teacher subscription (metadata.kind !== "teacher"). */
export async function applyTeacherSubscriptionEvent(_client: Client, _webhookId: string, _event: unknown): Promise<"applied" | "duplicate" | "ignored" | "stale" | null> { return null; }
