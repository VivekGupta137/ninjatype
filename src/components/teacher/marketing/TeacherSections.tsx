import type { ReactNode } from "react";
import { Card, Chip } from "@heroui/react";
import { BarChart3, Check, ClipboardList, Eye, KeyRound, LineChart, LogOut, MessageSquare, Share2, ShieldCheck, UserCheck, Users } from "lucide-react";
import KeyLink from "@/components/ui/KeyLink";
import TextLink from "@/components/ui/TextLink";
import { PRICING, TEACHER_LIMITS } from "@/lib/teacher/types";
import { SCHOOLS_EMAIL, SCHOOLS_MAILTO } from "./teacherFaqs";
import "@/styles/ui.css";
import "@/styles/teacher-marketing.css";

const SAMPLE_ROWS = [
    { name: "Student A", wpm: 52, acc: 97, trend: "Improving", color: "success" as const },
    { name: "Student B", wpm: 38, acc: 91, trend: "Steady", color: "default" as const },
    { name: "Student C", wpm: 29, acc: 84, trend: "Needs practice", color: "warning" as const },
    { name: "Student D", wpm: 61, acc: 98, trend: "Improving", color: "success" as const },
];

/** Static, clearly-labelled illustration of the roster; no real data. */
export function TeacherPreview() {
    return (
        <figure className="tmk-preview" aria-label="Sample classroom dashboard">
            <Card className="tmk-preview-card">
                <div className="tmk-preview-head"><strong>Period 3 · Keyboarding</strong><Chip size="sm" variant="soft"><Chip.Label>Join code · ABC-123</Chip.Label></Chip></div>
                <table className="tmk-preview-table">
                    <thead><tr><th scope="col">Student</th><th scope="col">WPM</th><th scope="col">Accuracy</th><th scope="col">Trend</th></tr></thead>
                    <tbody>
                        {SAMPLE_ROWS.map(r => (
                            <tr key={r.name}>
                                <th scope="row">{r.name}</th><td>{r.wpm}</td><td>{r.acc}%</td>
                                <td><Chip size="sm" variant="soft" color={r.color}><Chip.Label>{r.trend}</Chip.Label></Chip></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
            <figcaption>Sample classroom with made-up data, for illustration.</figcaption>
        </figure>
    );
}

const BENEFITS: { icon: ReactNode; title: string; text: string }[] = [
    { icon: <Users size={20} />, title: "See your whole class", text: "A roster with last practice, sessions this week, best and average WPM, accuracy and a trend for each student." },
    { icon: <BarChart3 size={20} />, title: "Per-student analytics", text: "Open any student for the same charts and key statistics they see in their own history." },
    { icon: <ClipboardList size={20} />, title: "Assign challenges", text: "Set a text or word list with a goal and a due date, for everyone or selected students." },
    { icon: <MessageSquare size={20} />, title: "Send feedback", text: "Short private notes to one student or many. Students see them in their classroom inbox." },
    { icon: <UserCheck size={20} />, title: "Students keep their account", text: "They join with a code on a free account and keep their own history if they leave." },
    { icon: <ShieldCheck size={20} />, title: "Privacy first", text: "Students choose what to share, you never see their email, and they can leave and delete what they shared." },
];

export function TeacherBenefits() {
    return (
        <section aria-labelledby="tmk-benefits">
            <div className="tmk-intro"><h2 id="tmk-benefits">Everything you need to run a typing class</h2><p className="tmk-lede">Free to start. No spreadsheets, no screenshots of test results.</p></div>
            <div className="tmk-grid">
                {BENEFITS.map(b => (
                    <Card key={b.title} className="tmk-card">
                        <div className="tmk-icon" aria-hidden="true">{b.icon}</div>
                        <h3>{b.title}</h3>
                        <p>{b.text}</p>
                    </Card>
                ))}
            </div>
        </section>
    );
}

const STEPS = [
    { icon: <KeyRound size={20} />, title: "Create your classroom", text: "Sign in, name your class and get a join code and a link to share." },
    { icon: <Share2 size={20} />, title: "Share the code", text: "Students sign in, enter the code and confirm what they share. You approve each request, or turn on auto-accept." },
    { icon: <LineChart size={20} />, title: "Track and coach", text: "Watch progress, assign challenges and send feedback from one dashboard." },
];

export function TeacherSteps() {
    return (
        <section aria-labelledby="tmk-how">
            <div className="tmk-intro"><h2 id="tmk-how">How it works</h2></div>
            <ol className="tmk-steps">
                {STEPS.map((s, i) => (
                    <li key={s.title}>
                        <Card className="tmk-card">
                            <Chip size="sm" variant="soft" color="accent"><Chip.Label>Step {i + 1}</Chip.Label></Chip>
                            <div className="tmk-icon" aria-hidden="true">{s.icon}</div>
                            <h3>{s.title}</h3>
                            <p>{s.text}</p>
                        </Card>
                    </li>
                ))}
            </ol>
        </section>
    );
}

export function TeacherForStudents() {
    return (
        <section aria-labelledby="tmk-students">
            <Card className="tmk-students">
                <div className="tmk-intro"><h2 id="tmk-students">Always free for students</h2><p className="tmk-lede">Students never pay. Any free or Pro account can join any teacher with a code, switch teachers or leave at any time. Your teacher only sees what you agree to share.</p></div>
                <div className="tmk-cols">
                    <div>
                        <h3><Eye size={16} aria-hidden="true" /> What is shared</h3>
                        <ul className="tmk-checks">
                            <li><Check size={16} aria-hidden="true" />Speed, accuracy, errors, duration and test mode for each session</li>
                            <li><Check size={16} aria-hidden="true" />Key and finger statistics</li>
                            <li><Check size={16} aria-hidden="true" />Not your email, custom material text or themes</li>
                        </ul>
                    </div>
                    <div>
                        <h3><LogOut size={16} aria-hidden="true" /> Join, switch or leave</h3>
                        <ul className="tmk-checks">
                            <li><Check size={16} aria-hidden="true" />Join any teacher for free with their code; one teacher at a time</li>
                            <li><Check size={16} aria-hidden="true" />Switch teacher or leave from the classroom page at any time</li>
                            <li><Check size={16} aria-hidden="true" />Choose to delete what you already shared</li>
                            <li><Check size={16} aria-hidden="true" />Your own practice history is never deleted</li>
                        </ul>
                    </div>
                </div>
                <p className="tmk-note">Challenge results always go to your teacher, even if general sharing is off. You are told before you start a challenge.</p>
                <div><KeyLink href="/classroom/" variant="secondary">Join a teacher with a code</KeyLink></div>
            </Card>
        </section>
    );
}

function Plan({ name, price, per, chip, featured, items, action, id }: { name: string; price: string; per?: string; chip?: string; featured?: boolean; items: string[]; action: ReactNode; id?: string }) {
    return (
        <Card className="tmk-plan" data-featured={featured ? "true" : undefined} id={id}>
            <div className="tmk-plan-head"><h3>{name}</h3>{chip && <Chip size="sm" variant="soft" color="accent"><Chip.Label>{chip}</Chip.Label></Chip>}</div>
            <p className={`tmk-price${price.length > 6 ? " tmk-price--text" : ""}`}>{price}{per && <small> {per}</small>}</p>
            <ul className="tmk-checks">{items.map(i => <li key={i}><Check size={16} aria-hidden="true" />{i}</li>)}</ul>
            <div className="tmk-plan-action">{action}</div>
        </Card>
    );
}

export function TeacherPricing() {
    const savePct = Math.round((1 - PRICING.premiumYearlyUsd / (PRICING.premiumMonthlyUsd * 12)) * 100);
    return (
        <section aria-labelledby="tmk-pricing">
            <div className="tmk-intro"><h2 id="tmk-pricing">Pricing</h2><p className="tmk-lede">Start free with up to {TEACHER_LIMITS.freeStudents} students. Upgrade when your class grows.</p></div>
            <div className="tmk-plans">
                <Plan name="Teacher Free" price="$0" items={[`Up to ${TEACHER_LIMITS.freeStudents} students`, "Dashboard and per-student analytics", "Challenges and feedback"]}
                    action={<KeyLink href="/teacher/dashboard/" variant="secondary">Create a classroom</KeyLink>} />
                <Plan name="Teacher Premium" price={`$${PRICING.premiumMonthlyUsd}`} per="/ month" chip="Most classes" featured
                    items={[`or $${PRICING.premiumYearlyUsd} / year (about ${savePct}% less)`, `Unlimited students (fair use up to ${TEACHER_LIMITS.premiumStudents})`, "CSV export", "Groups", "Everything in Free"]}
                    action={<KeyLink href="/teacher/dashboard/" variant="primary">Upgrade in the dashboard</KeyLink>} />
                <Plan id="schools" name="Schools" price="Contact us" items={["Multi-teacher admin", "Bulk roster", "Invoice billing"]}
                    action={<KeyLink href={SCHOOLS_MAILTO} variant="secondary">Email {SCHOOLS_EMAIL}</KeyLink>} />
            </div>
            <p className="tmk-note">Prices in US dollars; tax is added at checkout. Students never pay.</p>
        </section>
    );
}

export function TeacherPrivacy() {
    return (
        <section aria-labelledby="tmk-privacy">
            <div className="tmk-intro"><h2 id="tmk-privacy">Privacy and safety</h2></div>
            <ul className="tmk-checks tmk-checks--cols">
                <li><Check size={16} aria-hidden="true" />Students under 13 may not create accounts</li>
                <li><Check size={16} aria-hidden="true" />Students see exactly who they join and what is shared before they confirm</li>
                <li><Check size={16} aria-hidden="true" />Teachers never see student email addresses</li>
                <li><Check size={16} aria-hidden="true" />One teacher at a time; rotate your code whenever you need</li>
                <li><Check size={16} aria-hidden="true" />Teachers confirm they are authorised to instruct their students</li>
                <li><Check size={16} aria-hidden="true" />Students can leave and delete what they shared</li>
            </ul>
            <p className="tmk-note">Read the <TextLink href="/privacy-policy/" variant="underline">privacy policy</TextLink> and <TextLink href="/terms-of-service/" variant="underline">terms of service</TextLink>.</p>
        </section>
    );
}
