import { useId, useState } from 'react';
import { Description, FieldError, Input, Label, Modal, Switch, TextField } from '@heroui/react';
import { Share2, ArrowUpRight } from 'lucide-react';
import { sharePath, usernameError, type ResultSnapshot } from '@/lib/shareResult';
import KeyButton from '@/components/ui/KeyButton';
import { $config } from '@/store/config';
import { entitlementFor } from "@/lib/entitlements";
import { $account } from "@/store/account";
import { cachedPro } from "@/store/customThemes";
import { isShareTheme } from '@/lib/shareThemes';

/** The "name your card" modal. Loaded on first open so result pages do not ship the dialog code up front. */
export default function ShareResultDialog({ result, initialUsername, isOpen, onOpenChange }: { result: ResultSnapshot; initialUsername: string; isOpen: boolean; onOpenChange: (open: boolean) => void }) {
    const id = useId();
    const [username, setUsername] = useState(initialUsername);
    const [error, setError] = useState('');
    const [includeAccuracy, setIncludeAccuracy] = useState(result.accuracy !== undefined);
    const submit = () => {
        const problem = usernameError(username);
        if (problem) { setError(problem); return; }
        try {
            const selectedTheme = $config.get().theme;
            // Read at click time; a pending account keeps the cosmetic choice rather than flashing the basic card.
            const style = entitlementFor('resultCard', $account.get(), cachedPro());
            const path = sharePath({ ...result, v: 1, username, accuracy: includeAccuracy ? result.accuracy : undefined, theme: !style.locked && isShareTheme(selectedTheme) ? selectedTheme : 'amoled' });
            try { localStorage.setItem('ninjatype.share-name', username.normalize('NFC').trim()); } catch { /* optional */ }
            window.location.assign(path);
        } catch { setError('This result could not be shared. Please try another test.'); }
    };
    return (
        <Modal isOpen={isOpen} onOpenChange={onOpenChange}>
            <Modal.Backdrop>
                <Modal.Container>
                    <Modal.Dialog aria-labelledby={`${id}-title`}>
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Icon><Share2 /></Modal.Icon>
                            <Modal.Heading id={`${id}-title`}>{result.streak ? 'A habit worth sharing.' : 'A score worth sharing.'}</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body className="share-composer-body">
                            {result.streak && <p className="share-modal-line">{result.streak} {result.streak === 1 ? 'day' : 'days'} streak · all-time best typing speed</p>}
                            <p className="share-modal-score"><strong>{result.wpm}</strong> WPM {includeAccuracy && result.accuracy !== undefined && <span>· {result.accuracy}% accuracy</span>}</p>
                            <form id={`${id}-form`} onSubmit={event => { event.preventDefault(); submit(); }} className="share-modal-form">
                                <TextField value={username} onChange={value => { setUsername(value); setError(''); }} isRequired maxLength={40} isInvalid={!!error} autoComplete="nickname" autoFocus>
                                    <Label>Your display name</Label>
                                    <Input placeholder="e.g. Keyboard ninja" />
                                    <Description>Up to 40 characters. Your name and scores will be visible to anyone with the link.</Description>
                                    {error && <FieldError>{error}</FieldError>}
                                </TextField>
                                <Switch isSelected={includeAccuracy} isDisabled={result.accuracy === undefined} onChange={setIncludeAccuracy}>
                                    <Switch.Control><Switch.Thumb /></Switch.Control>
                                    <Switch.Content><Label>Include accuracy</Label></Switch.Content>
                                </Switch>
                            </form>
                        </Modal.Body>
                        <Modal.Footer>
                            <KeyButton variant="ghost" onPress={() => onOpenChange(false)}>Cancel</KeyButton>
                            <KeyButton variant="primary" type="submit" form={`${id}-form`}>Create my card<ArrowUpRight size={16} aria-hidden="true" /></KeyButton>
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}
