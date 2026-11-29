import { PRICING, TEACHER_LIMITS } from "@/lib/teacher/types";

export const SCHOOLS_EMAIL = "vivekgupta@ninjatype.com";
export const SCHOOLS_MAILTO = `mailto:${SCHOOLS_EMAIL}?subject=${encodeURIComponent("NinjaType for schools")}`;

export const teacherPageFAQs = [
    { question: "Is NinjaType free for teachers?", answer: `Yes. Teacher Free costs $0 with no card and covers up to ${TEACHER_LIMITS.freeStudents} students, including the dashboard, per-student analytics, challenges and feedback. Premium adds more students, CSV export and groups.` },
    { question: "What does Teacher Premium cost?", answer: `Premium is $${PRICING.premiumMonthlyUsd}/month or $${PRICING.premiumYearlyUsd}/year. It allows unlimited students (fair use up to ${TEACHER_LIMITS.premiumStudents} per account), CSV export and groups. There is no free trial; Teacher Free is the way to try the dashboard first.` },
    { question: "What happens if my Premium plan ends?", answer: `Nothing is deleted. You keep ${TEACHER_LIMITS.freeStudents} students as normal and the rest become read-only until you upgrade again. Students on read-only links see a neutral note and can still leave at any time.` },
    { question: "Do my students need a paid plan?", answer: "No. Students never pay. Any free or Pro account can join any teacher, and a student's own plan has no effect on teacher features. A student can be with one teacher at a time and can switch or leave whenever they like." },
    { question: "How do students join my classroom?", answer: "You get a join code and a link. A student signs in, enters the code, sees who they are joining and what will be shared, then confirms. By default you approve each request, which keeps a leaked code from adding strangers." },
    { question: "What can I see about my students?", answer: "Only what a student chooses to share: speed, accuracy, errors, duration, test mode and key statistics for each session. You never see their email address, custom material text or themes. Challenge results always reach you." },
    { question: "Can a student leave my class?", answer: "Yes, at any time, and they can choose to delete what they already shared. Removing a student never deletes the student's own practice data." },
    { question: "Can children under 13 use it?", answer: "No. Students under 13 may not create accounts. Teachers confirm that they are authorised to instruct the students they add and are responsible for their use of the classroom." },
    { question: "Does it work with Google Classroom or Canvas?", answer: "Not yet. NinjaType does not currently integrate with learning management systems, grading, parent accounts or certificates." },
    { question: "Can my whole school use it?", answer: `Contact us for a school licence with multi-teacher admin, bulk rosters and invoicing at ${SCHOOLS_EMAIL}. School licences are arranged by email rather than self-serve checkout.` },
];
