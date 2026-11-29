import { useEffect } from "react";
import { startClassroomForwarder } from "@/store/classroom";

/** Mounted once per page. Does nothing (no request) unless this device remembers a linked teacher. */
export default function ClassroomSync() {
    useEffect(() => startClassroomForwarder(), []);
    return null;
}
