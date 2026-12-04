import { lazy, Suspense, useState } from 'react';
import { Share2 } from 'lucide-react';
import { usernameError, validateShareResult, type ResultSnapshot } from '@/lib/shareResult';
import KeyButton from '@/components/ui/KeyButton';
import '../../styles/share.css';

const loadDialog = () => import('./ShareResultDialog');
const ShareResultDialog = lazy(loadDialog);

/** Share trigger; the naming modal loads on first hover, focus or press. No global state. */
export default function ShareResultButton({ result, defaultUsername = '', label, accessibleLabel }: { result: ResultSnapshot; defaultUsername?: string; label?: string; accessibleLabel?: string }) {
    const [open, setOpen] = useState(false);
    // Bumped on every open so the dialog starts fresh (name, error, accuracy choice).
    const [session, setSession] = useState(0);
    const [initialUsername, setInitialUsername] = useState(defaultUsername);
    if (!validateShareResult({ ...result, v: 1, username: 'Ninja' })) return null;
    const name = accessibleLabel ?? label ?? 'Share result';
    const show = () => {
        let remembered = '';
        try { remembered = localStorage.getItem('ninjatype.share-name') ?? ''; } catch { /* storage is optional */ }
        setInitialUsername(defaultUsername || (usernameError(remembered) ? '' : remembered));
        setSession(value => value + 1);
        setOpen(true);
    };
    return <>
        <KeyButton className="share-result-key" isIconOnly={!label} aria-label={name} aria-haspopup="dialog" onPress={show} onHoverStart={() => void loadDialog()} onFocus={() => void loadDialog()}><Share2 size={16} aria-hidden="true" />{label}</KeyButton>
        {session > 0 && <Suspense fallback={null}><ShareResultDialog key={session} result={result} initialUsername={initialUsername} isOpen={open} onOpenChange={setOpen} /></Suspense>}
    </>;
}
