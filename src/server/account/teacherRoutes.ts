import type { Client } from "@libsql/client";
import type { Env } from "./env";

/** Context handed to every teacher/student route module. */
export interface TeacherCtx {
    request: Request; pathname: string; client: Client; env: Env;
    user: { id: string; name: string; email: string };
    json: (body: unknown, status?: number) => Response;
}
/** A route module returns a Response when it owns the path, or null to let the next module try. */
export type TeacherRoute = (ctx: TeacherCtx) => Promise<Response | null>;
