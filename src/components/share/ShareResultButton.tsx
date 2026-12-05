import { useEffect, useState } from 'react';
import { useStore } from '@nanostores/react';
import { Share2 } from 'lucide-react';
import { sharePath, usernameError, validateShareResult, type ResultSnapshot } from '@/lib/shareResult';
import { isShareTheme, isShareThemeMode, type ShareThemeMode } from '@/lib/shareThemes';
import KeyLink from '@/components/ui/KeyLink';
import { $config } from '@/store/config';
import { $account } from '@/store/account';
import '../../styles/share.css';

export const SHARE_NAME_KEY = 'ninjatype.share-name';
export const DEFAULT_SHARE_NAME = 'Typing Ninja';

/** First valid name: the caller's (e.g. race nickname), the last name used on /share/, the account name, then a default. */
export function shareName(...candidates: (string | null | undefined)[]): string {
    for (const value of candidates) {
        const name = value?.normalize('NFC').trim();
        if (name && !usernameError(name)) return name;
    }
    return DEFAULT_SHARE_NAME;
}

/** Share key: links straight to the /share/ editor, where the name, theme and layout can be changed. */
export default function ShareResultButton({ result, defaultUsername = '', label, accessibleLabel }: { result: ResultSnapshot; defaultUsername?: string; label?: string; accessibleLabel?: string }) {
    const { theme } = useStore($config);
    const account = useStore($account);
    // localStorage is read after mount so server and client markup match.
    const [remembered, setRemembered] = useState('');
    const [mode, setMode] = useState<ShareThemeMode | undefined>();
    useEffect(() => {
        try { setRemembered(localStorage.getItem(SHARE_NAME_KEY) ?? ''); } catch { /* storage is optional */ }
        // The card starts in the light/dark look the page shows now; /share/ drops it again when it is the theme's native look.
        const pageMode = document.documentElement.getAttribute('data-theme');
        if (isShareThemeMode(pageMode)) setMode(pageMode);
    }, []);
    if (!validateShareResult({ ...result, v: 1, username: DEFAULT_SHARE_NAME })) return null;
    const username = shareName(defaultUsername, remembered, account.status === 'in' ? account.user.name : '');
    let href = '/share/';
    try { href = sharePath({ ...result, v: 1, username, theme: isShareTheme(theme) ? theme : 'amoled', mode }); } catch { /* fall back to the empty editor */ }
    const name = accessibleLabel ?? label ?? 'Share result';
    return <KeyLink className="share-result-key" isIconOnly={!label} aria-label={name} href={href}><Share2 size={16} aria-hidden="true" />{label}</KeyLink>;
}
