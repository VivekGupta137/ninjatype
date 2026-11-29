import MyTeacherPanel from "./MyTeacherPanel";
import ChallengesPanel from "./ChallengesPanel";
import FeedbackPanel from "./FeedbackPanel";

/** Student hub for /classroom/: composition only. Each panel is owned by a different worker; keep this file a thin shell. */
export default function ClassroomApp() {
    return (
        <div className="cls-page">
            <h1 className="cls-title">My classroom</h1>
            <MyTeacherPanel />
            <ChallengesPanel />
            <FeedbackPanel />
        </div>
    );
}
