import MyTeacherPanel from "./MyTeacherPanel";
import ChallengesPanel from "./ChallengesPanel";
import FeedbackPanel from "./FeedbackPanel";
import "@/styles/classroom.css";

/** Student hub for /classroom/: composition only. Each panel is owned by a different worker; keep this file a thin shell. */
export default function ClassroomApp() {
    return (
        <div className="cls-page">
            <header className="cls-hero">
                <h1 className="cls-title">My classroom</h1>
                <p className="cls-note">Your teacher, their challenges and messages, in one place.</p>
            </header>
            <MyTeacherPanel />
            <ChallengesPanel />
            <FeedbackPanel />
        </div>
    );
}
