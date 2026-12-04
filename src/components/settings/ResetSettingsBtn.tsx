import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { showToast } from "@/util/toast";
import KeyButton from "@/components/ui/KeyButton";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

const ResetSettingsBtn = () => {
    const [open, setOpen] = useState(false);

    const handleReset = () => {
        showToast({ type: "success", message: "Settings reset successfully. Reloading..." });
        // Clear localStorage and reload after a short delay to show the toast
        setTimeout(() => {
            localStorage.clear();
            location.reload();
        }, 1000);
    };

    return (
        <div className="mt-2">
            <KeyButton variant="danger" onPress={() => setOpen(true)} aria-label="Reset all settings to default" aria-haspopup="dialog">
                <TriangleAlert size={16} /> Reset all settings
            </KeyButton>
            <ConfirmDialog isOpen={open} onOpenChange={setOpen} title="Reset all settings?" confirmLabel="Reset all settings" onConfirm={handleReset}>
                Reset all settings to default? This will also clear your typing history.
            </ConfirmDialog>
        </div>
    );
};

export default ResetSettingsBtn;
