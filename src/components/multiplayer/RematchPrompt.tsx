import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Modal } from '@heroui/react';
import KeyButton from '@/components/ui/KeyButton';
import { tr, type LearnLocale } from '@/lib/appLocale';
import '@/styles/ui.css';

interface Props { requestedBy: string[]; optedIn: boolean; active: boolean; canJoin: boolean; onJoin: () => void; locale?: LearnLocale }
export default function RematchPrompt({ requestedBy, optedIn, active, canJoin, onJoin, locale = 'en' }: Props) {
    const [dismissed, setDismissed] = useState(false);
    const show = active && requestedBy.length > 0 && !optedIn && !dismissed;
    return <Modal isOpen={show} onOpenChange={open => { if (!open) setDismissed(true); }}>
        <Modal.Backdrop>
            <Modal.Container size="xs">
                <Modal.Dialog className="multiplayer-rematch-dialog">
                    <Modal.CloseTrigger aria-label={tr(locale, 'Dismiss rematch invitation', 'Revanche-Einladung schließen')} />
                    <Modal.Header>
                        <Modal.Icon className="modal-tone modal-tone--accent"><RefreshCw size={20} /></Modal.Icon>
                        <Modal.Heading>{tr(locale, 'Race again?', 'Race again?')}</Modal.Heading>
                    </Modal.Header>
                    <Modal.Body>
                        <p><strong>{requestedBy[0]}</strong>{requestedBy.length === 1 ? tr(locale, ' wants another round.', ' wants another round.') : ` ${tr(locale, 'and', 'and')} ${requestedBy.length - 1} ${tr(locale, 'more', 'more')} ${requestedBy.length === 2 ? tr(locale, 'player wants', 'player wants') : tr(locale, 'players want', 'players want')} ${tr(locale, 'another round.', 'another round.')}`}</p>
                        <p className="multiplayer-rematch-count" role="status">{requestedBy.length} {requestedBy.length === 1 ? tr(locale, 'player has', 'player has') : tr(locale, 'players have', 'players have')}{tr(locale, ' opted in. Two players start a rematch.', ' opted in. Two players start a rematch.')}</p>
                        {!canJoin && <p className="multiplayer-rematch-wait">{tr(locale, 'Waiting for final scores…', 'Warte auf die Endpunkte…')}</p>}
                    </Modal.Body>
                    <Modal.Footer>
                        <KeyButton variant="ghost" onPress={() => setDismissed(true)}>{tr(locale, 'Not now', 'Jetzt nicht')}</KeyButton>
                        <KeyButton variant="primary" isDisabled={!canJoin} onPress={onJoin}><RefreshCw size={14} />{tr(locale, 'Race again', 'Nochmal tippen')}</KeyButton>
                    </Modal.Footer>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    </Modal>;
}
