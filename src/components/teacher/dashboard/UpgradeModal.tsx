import { Modal } from "@heroui/react";
import { Crown } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import { PRICING, TEACHER_LIMITS } from "@/lib/teacher/types";

/** Shown when a teacher hits the free-plan student limit. */
export default function UpgradeModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    return (
        <Modal isOpen={isOpen} onOpenChange={o => { if (!o) onClose(); }}>
            <Modal.Backdrop>
                <Modal.Container>
                    <Modal.Dialog aria-label="Upgrade to add more students" className="tdb-modal">
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Icon><Crown /></Modal.Icon>
                            <Modal.Heading>Your class is full</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body>
                            <p>Teacher Free covers up to {TEACHER_LIMITS.freeStudents} students. Teacher Premium raises the limit to {TEACHER_LIMITS.premiumStudents} and adds CSV export, from ${PRICING.premiumMonthlyUsd} a month.</p>
                            <p>The request stays pending, so you can approve it after upgrading.</p>
                        </Modal.Body>
                        <Modal.Footer>
                            <KeyButton variant="ghost" onPress={onClose}>Not now</KeyButton>
                            <KeyLink href="/teacher/settings/#billing" variant="primary">See plans</KeyLink>
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}
