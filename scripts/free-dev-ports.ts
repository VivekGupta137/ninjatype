// Kills anything still listening on the dev ports so `bun run dev` always starts cleanly.
import { execSync } from "node:child_process";

const PORTS = [4347, 8788];

for (const port of PORTS) {
    let pids: string[] = [];
    try {
        pids = execSync(`lsof -ti tcp:${port} -sTCP:LISTEN`, { encoding: "utf8" }).split("\n").filter(Boolean);
    } catch { /* nothing listening */ }
    for (const pid of pids) {
        try { process.kill(Number(pid), "SIGKILL"); console.log(`freed port ${port} (pid ${pid})`); } catch { /* already gone */ }
    }
}
