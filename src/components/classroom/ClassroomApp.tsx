import PageHeader from "@/components/ui/PageHeader";
import MyTeacherPanel from "./MyTeacherPanel";
import ChallengesPanel from "./ChallengesPanel";
import FeedbackPanel from "./FeedbackPanel";
import "@/styles/classroom.css";

/** Student hub for /classroom/: composition only. Each panel is owned by a different worker; keep this file a thin shell. */
export default function ClassroomApp() {
    return (
        <div className="cls-page">
            <PageHeader title="My classroom" lede="Your teacher, their challenges and messages, in one place." />
            <MyTeacherPanel />
            <ChallengesPanel />
            <FeedbackPanel />
        </div>
    );
}
