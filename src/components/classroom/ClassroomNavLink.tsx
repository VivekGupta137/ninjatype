import { useEffect } from "react";
import { useStore } from "@nanostores/react";
import { Chip } from "@heroui/react";
import { $teacherLink, hydrateTeacherLink } from "@/store/classroom";
import "@/styles/classroom.css";

/** Nav link to /classroom/ with an unread badge. Renders only for students linked to a teacher (remembered on this device, no request). */
export default function ClassroomNavLink() {
    const { link } = useStore($teacherLink);
    useEffect(() => { hydrateTeacherLink(); }, []);
    if (!link) return null;
    return (
        <a className="cls-nav-link" href="/classroom/">
            Classroom
            {link.unreadFeedback > 0 && <Chip size="sm" variant="soft" color="accent"><Chip.Label>{link.unreadFeedback}<span className="cls-sr"> unread {link.unreadFeedback === 1 ? "message" : "messages"}</span></Chip.Label></Chip>}
        </a>
    );
}
