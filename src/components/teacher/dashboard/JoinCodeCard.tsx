import { useState } from "react";
import { Card } from "@heroui/react";
import { Check, Copy, Link as LinkIcon, Printer } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import TextLink from "@/components/ui/TextLink";
import type { TeacherState } from "@/lib/teacher/types";

export const joinLink = (code: string) => `https://www.ninjatype.com/classroom/?join=${code}`;

/** Big join code with copy, copy-link and print-poster actions. The poster is hidden on screen and is the only thing printed. */
export default function JoinCodeCard({ teacher }: { teacher: Pick<TeacherState, "joinCode" | "displayName" | "school"> }) {
    const [copied, setCopied] = useState<"code" | "link" | null>(null);
    const copy = async (what: "code" | "link") => {
        try { await navigator.clipboard.writeText(what === "code" ? teacher.joinCode : joinLink(teacher.joinCode)); setCopied(what); setTimeout(() => setCopied(null), 2000); } catch { setCopied(null); }
    };
    return (
        <Card className="tdb-card tdb-code-card">
            <Card.Header><Card.Title>Class join code</Card.Title><Card.Description>Students enter this at ninjatype.com/classroom/, or open the join link.</Card.Description></Card.Header>
            <Card.Content>
                <p className="tdb-code" aria-label={`Join code ${teacher.joinCode.split("").join(" ")}`}>{teacher.joinCode}</p>
                <div className="tdb-actions">
                    <KeyButton size="sm" onPress={() => { void copy("code"); }}>{copied === "code" ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied === "code" ? "Copied" : "Copy code"}</KeyButton>
                    <KeyButton size="sm" onPress={() => { void copy("link"); }}>{copied === "link" ? <Check size={14} aria-hidden="true" /> : <LinkIcon size={14} aria-hidden="true" />}{copied === "link" ? "Copied" : "Copy join link"}</KeyButton>
                    <KeyButton size="sm" onPress={() => window.print()}><Printer size={14} aria-hidden="true" />Print poster</KeyButton>
                </div>
                <p aria-live="polite" className="tdb-sr">{copied ? "Copied to clipboard" : ""}</p>
                <p className="tdb-note">Need a new code? <TextLink variant="underline" size="sm" href="/teacher/settings/">Rotate it in settings</TextLink>.</p>
            </Card.Content>
            <div className="tdb-poster" aria-hidden="true">
                <h1>Join {teacher.displayName}'s typing class</h1>
                {teacher.school && <p className="tdb-poster-school">{teacher.school}</p>}
                <p>Go to <strong>ninjatype.com/classroom</strong> and enter the code:</p>
                <p className="tdb-poster-code">{teacher.joinCode}</p>
                <p className="tdb-poster-link">{joinLink(teacher.joinCode)}</p>
            </div>
        </Card>
    );
}
