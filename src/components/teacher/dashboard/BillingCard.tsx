import { useCallback, useEffect, useState } from "react";
import { Alert, Card, Chip, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Check, Crown, Download, LoaderCircle } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import TextLink from "@/components/ui/TextLink";
import { Hint } from "@/components/ui/InfoTip";
import { teacherApi, TeacherApiError } from "@/lib/teacher/api";
import { yearlySavingsPercent } from "@/lib/teacher/rosterView";
import { PRICING, TEACHER_LIMITS, type TeacherState } from "@/lib/teacher/types";

const SAVE = yearlySavingsPercent(PRICING.premiumMonthlyUsd, PRICING.premiumYearlyUsd);
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
const FREE = [`Up to ${TEACHER_LIMITS.freeStudents} students`, "Join code and approval", "Challenges and feedback"];
const PREMIUM = [`Up to ${TEACHER_LIMITS.premiumStudents} students`, "Everything in Free", "CSV export of your roster"];

const friendly = (e: unknown, fallback: string) => e instanceof TeacherApiError && e.status === 503 ? "Payments are not open yet. Please check back soon." : e instanceof Error ? e.message : fallback;

/** Plan comparison, checkout, billing portal, CSV export and back-from-checkout confirmation. */
export default function BillingCard({ teacher, onTeacher }: { teacher: TeacherState; onTeacher: (t: TeacherState) => void }) {
    const [cadence, setCadence] = useState<"monthly" | "yearly">("yearly");
    const [busy, setBusy] = useState<"checkout" | "portal" | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [phase, setPhase] = useState<"idle" | "confirming" | "failed">("idle");
    const premium = teacher.plan !== "free";

    // Back from checkout: pull the subscription from the provider (a few tries) so the plan doesn't hinge on webhook timing.
    const confirm = useCallback(async (subscriptionId: string) => {
        setPhase("confirming");
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                await teacherApi.confirmBilling(subscriptionId);
                const t = (await teacherApi.get()).teacher;
                if (t.plan !== "free") { onTeacher(t); setPhase("idle"); history.replaceState(null, "", `${window.location.pathname}#billing`); return; }
            } catch { /* retry */ }
            await new Promise(r => setTimeout(r, 2000));
        }
        setPhase("failed");
    }, [onTeacher]);
    useEffect(() => {
        const sub = new URLSearchParams(window.location.search).get("subscription_id");
        if (sub) void confirm(sub);
    }, [confirm]);

    const go = async (key: "checkout" | "portal", open: () => Promise<{ url: string }>) => {
        setBusy(key); setError(null);
        try { window.location.href = (await open()).url; } catch (e) { setError(friendly(e, "Could not open billing.")); setBusy(null); }
    };

    if (phase === "confirming") return <Card className="tdb-card" id="billing" role="status" aria-live="polite"><Card.Content><p className="tdb-status"><LoaderCircle className="tdb-spin" size={18} aria-hidden="true" /> Confirming your payment… this takes a few seconds.</p></Card.Content></Card>;

    const b = teacher.billing;
    return (
        <Card className="tdb-card" id="billing" aria-labelledby="tdb-billing-title">
            <Card.Header>
                <div className="tdb-card-head"><Crown size={16} aria-hidden="true" /><Card.Title id="tdb-billing-title">Plan and billing</Card.Title>
                    <Chip size="sm" variant="soft" color={premium ? "success" : "default"}><Chip.Label>{premium ? (teacher.plan === "school" ? "School" : "Teacher Premium") : "Teacher Free"}</Chip.Label></Chip></div>
            </Card.Header>
            <Card.Content>
                {phase === "failed" && <Alert status="warning" role="alert"><Alert.Indicator /><Alert.Content><Alert.Title>We haven't seen your payment yet</Alert.Title><Alert.Description>It can take a minute to arrive and you are only charged once. Reload this page to check again, or contact us if Premium does not turn on.</Alert.Description></Alert.Content></Alert>}
                {teacher.used > teacher.studentLimit && <Alert status="warning"><Alert.Indicator /><Alert.Content><Alert.Description>Some students are paused because your plan limit is {teacher.studentLimit}. Paused students are read-only until you upgrade.</Alert.Description></Alert.Content></Alert>}
                {premium ? (
                    <div className="tdb-premium">
                        <p>You have {teacher.plan === "school" ? "a School plan" : "Teacher Premium"}: up to {teacher.studentLimit} students and CSV export.</p>
                        {b?.periodEnd && <p className="tdb-note">{b.cancelAtPeriodEnd ? `Cancels on ${date(b.periodEnd)}. You keep Premium until then.` : `Renews on ${date(b.periodEnd)}.`}</p>}
                        <div className="tdb-actions">
                            {b?.source === "dodo" && <KeyButton isDisabled={busy !== null} onPress={() => { void go("portal", teacherApi.portal); }}>{busy === "portal" ? "Opening…" : "Manage billing"}</KeyButton>}
                            <KeyLink href={teacherApi.exportCsvUrl} download variant="secondary"><Download size={14} aria-hidden="true" />Export roster CSV</KeyLink>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="tdb-plans">
                            <section className="tdb-plan" aria-label="Teacher Free"><h3>Free</h3><p className="tdb-price">$0</p><ul>{FREE.map(f => <li key={f}><Check size={14} aria-hidden="true" />{f}</li>)}</ul></section>
                            <section className="tdb-plan" data-featured="true" aria-label="Teacher Premium">
                                <h3>Premium {cadence === "yearly" && <Chip size="sm" variant="primary" color="accent"><Chip.Label>Save {SAVE}%</Chip.Label></Chip>}</h3>
                                <p className="tdb-price">{cadence === "yearly" ? `$${PRICING.premiumYearlyUsd}` : `$${PRICING.premiumMonthlyUsd}`} <small>{cadence === "yearly" ? "per year" : "per month"}</small></p>
                                <ul>{PREMIUM.map(f => <li key={f}><Check size={14} aria-hidden="true" />{f}</li>)}</ul>
                            </section>
                        </div>
                        <ToggleButtonGroup className="key-group" aria-label="Billing period" selectionMode="single" disallowEmptySelection selectedKeys={new Set([cadence])} onSelectionChange={keys => { const v = [...keys][0] as "monthly" | "yearly" | undefined; if (v) setCadence(v); }}>
                            <ToggleButton id="yearly" className="key-btn key-btn--ghost">Yearly</ToggleButton>
                            <ToggleButton id="monthly" className="key-btn key-btn--ghost">Monthly</ToggleButton>
                        </ToggleButtonGroup>
                        <div className="tdb-actions">
                            <KeyButton variant="primary" isDisabled={busy !== null} onPress={() => { void go("checkout", () => teacherApi.checkout(cadence)); }}>{busy === "checkout" ? "Opening checkout…" : "Upgrade to Premium"}</KeyButton>
                            <Hint text="CSV export is a Premium feature"><span className="tdb-disabled-wrap"><KeyButton isDisabled aria-label="Export roster CSV, Premium only"><Download size={14} aria-hidden="true" />Export roster CSV</KeyButton></span></Hint>
                        </div>
                    </>
                )}
                {error && <Alert status="danger" role="alert"><Alert.Indicator /><Alert.Content><Alert.Description>{error}</Alert.Description></Alert.Content></Alert>}
                <p className="tdb-note">Running a whole school? <TextLink variant="underline" size="sm" href="/teacher/#schools">Schools: contact us</TextLink>. Payments are handled securely by Dodo Payments; we never see your card.</p>
            </Card.Content>
        </Card>
    );
}
