import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import KeyLink from "@/components/ui/KeyLink";
import { fetchMe } from "@/lib/accountApi";
import { $account } from "@/store/account";
import "@/styles/ui.css";
import "@/styles/teacher-marketing.css";

/** Primary CTAs: jump to pricing. Signed-in teachers get "Open dashboard" after mount. */
export default function TeacherCtas({ className = "" }: { className?: string }) {
    const account = useStore($account);
    const signedIn = account.status === "in";
    const [isTeacher, setIsTeacher] = useState(false);
    useEffect(() => {
        if (!signedIn) { setIsTeacher(false); return; }
        let live = true;
        // $account does not carry the teacher flag; /api/me does.
        fetchMe().then(me => { if (live) setIsTeacher(!!me.teacher?.enabled); }).catch(() => {});
        return () => { live = false; };
    }, [signedIn]);
    return (
        <div className={`tmk-ctas ${className}`.trim()}>
            <KeyLink href="#tmk-pricing" variant="primary" size="lg">See pricing</KeyLink>
            {isTeacher
                ? <KeyLink href="/teacher/dashboard/" variant="secondary" size="lg">Open dashboard</KeyLink>
                : <KeyLink href="#tmk-how" variant="secondary" size="lg">How it works</KeyLink>}
        </div>
    );
}
