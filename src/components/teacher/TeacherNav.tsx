import KeyLink from "@/components/ui/KeyLink";
import "@/styles/ui.css";

const TABS = [
    { id: "dashboard", href: "/teacher/dashboard/", label: "Dashboard" },
    { id: "challenges", href: "/teacher/challenges/", label: "Challenges" },
    { id: "settings", href: "/teacher/settings/", label: "Settings" },
] as const;

/** Shared sub-navigation for all teacher pages. OWNER: dashboard worker may restyle; keep props. */
export default function TeacherNav({ current }: { current: (typeof TABS)[number]["id"] | "student" }) {
    return (
        <nav aria-label="Teacher" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBlockEnd: "1rem" }}>
            {TABS.map(t => (
                <KeyLink key={t.id} href={t.href} size="sm" variant="secondary" isActive={current === t.id} aria-current={current === t.id ? "page" : undefined}>{t.label}</KeyLink>
            ))}
        </nav>
    );
}
