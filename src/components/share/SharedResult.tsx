import { useEffect, useMemo, useRef, useState } from 'react';
import { Card, Chip, Input, Label, Separator, Spinner, Switch, TextField, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import AsyncButton from '@/components/ui/AsyncButton';
import { CardHeading, LoadingRow } from '@/components/ui/Feedback';
import { SelectField } from '@/components/ui/Fields';
import { Hint } from '@/components/ui/InfoTip';
import KeyButton from '@/components/ui/KeyButton';
import KeyLink from '@/components/ui/KeyLink';
import PageHeader from '@/components/ui/PageHeader';
import Notice from '@/components/ui/Notice';
import TextLink from '@/components/ui/TextLink';
import { SHARE_AVATAR_STYLES, SHARE_AVATAR_LABELS, MAX_AVATAR_VARIANT, isShareAvatarStyle, type ShareAvatarStyle } from '@/lib/shareAvatar';
import { Shuffle, ArrowUpRight, Copy, Download, Share2, Check, Keyboard } from 'lucide-react';
import { CHALLENGES, decodeShareResult, encodeShareResult, readSharedSearch, visibleShareResult, shareCaption, sharePath, type ShareResult } from '@/lib/shareResult';
import { cardPNG, downloadCard } from '@/lib/shareImage';
import { $config } from '@/store/config';
import { cardPalette, isShareTheme, isShareThemeMode, type CardPalettes, type ShareTheme, type ShareThemeMode } from '@/lib/shareThemes';
import AvatarPreview from './AvatarPreview';
import { useAvatarImages } from './useAvatarImages';
import ResultCard, { CARD_FORMATS, type CardFormat } from './ResultCard';
import { isShareMessage, shareMessageOptions } from '@/lib/shareMessages';
import ThemePicker from './ThemePicker';
import ShareNameField from './ShareNameField';
import { DEFAULT_SHARE_NAME, SHARE_NAME_KEY } from './ShareResultButton';
import { shareImagePath } from '@/lib/shareImageRequest';

export default function SharedResult({ palettes }: { palettes: CardPalettes }) {
    const [result, setResult] = useState<ShareResult | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [format, setFormat] = useState<CardFormat>('landscape');
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);
    const [origin, setOrigin] = useState('');
    const [theme, setTheme] = useState<ShareTheme>('amoled');
    const [mode, setMode] = useState<ShareThemeMode>('dark');
    const [avatar, setAvatar] = useState<ShareAvatarStyle>('gaze');
    const [avatarVariant, setAvatarVariant] = useState(0);
    // Old links keep their look: the native variant is stored as "no mode".
    const storedMode = mode === palettes[theme].native ? undefined : mode;
    const [showDictionary, setShowDictionary] = useState(true);
    const [showChallenge, setShowChallenge] = useState(true);
    const [showAccuracy, setShowAccuracy] = useState(true);
    const [message, setMessage] = useState(0);
    const [prepared, setPrepared] = useState<{ file: File; result: ShareResult; format: CardFormat } | null>(null);
    const sharedResult = useMemo(() => result ? { ...visibleShareResult(result, { accuracy: showAccuracy, dictionary: showDictionary, challenge: showChallenge }), message: message || undefined, theme, mode: storedMode, avatar: avatar === 'gaze' ? undefined : avatar, avatarVariant: avatarVariant || undefined } : null, [result, theme, storedMode, showAccuracy, showDictionary, showChallenge, avatar, avatarVariant, message]);
    const avatarImage = useAvatarImages({ username: result?.username ?? '', style: avatar, variant: avatarVariant }, !!result);
    const url = sharedResult && origin ? new URL(sharePath(sharedResult), origin).href : '';
    const imageUrl = sharedResult && origin ? new URL(shareImagePath(sharedResult, format), origin).href : '';
    const file = prepared?.result === sharedResult && prepared.format === format ? prepared.file : null;
    const [nativeShare, setNativeShare] = useState(false);
    const preview = useRef<HTMLDivElement>(null);
    const linkInput = useRef<HTMLInputElement>(null);
    useEffect(() => {
        const read = () => {
            const input = readSharedSearch(window.location.search);
            const decoded = input ? decodeShareResult(encodeShareResult(input)) : null;
            setResult(decoded); setLoaded(true);
            const selectedTheme = $config.get().theme;
            const nextTheme = decoded?.theme ?? (isShareTheme(selectedTheme) ? selectedTheme : 'amoled');
            setTheme(nextTheme);
            const pageMode = document.documentElement.getAttribute('data-theme');
            setMode(decoded?.mode ?? (!decoded?.theme && isShareThemeMode(pageMode) ? pageMode : palettes[nextTheme].native));
            setAvatar(decoded?.avatar ?? 'gaze'); setAvatarVariant(decoded?.avatarVariant ?? 0);
            setShowDictionary(!!(decoded?.dictionary || decoded?.detail)); setShowChallenge(decoded?.challenge !== undefined);
            setShowAccuracy(decoded?.accuracy !== undefined);
            setMessage(decoded?.message ?? 0);
            setOrigin(window.location.origin);
            setNativeShare(typeof navigator.share === 'function');
        };
        read(); window.addEventListener('popstate', read);
        return () => window.removeEventListener('popstate', read);
    }, []);
    useEffect(() => {
        if (url) window.history.replaceState(window.history.state, '', url);
    }, [url]);
    // Prepare the image before a share click so mobile user activation isn't lost.
    useEffect(() => {
        let cancelled = false;
        setPrepared(null); setStatus('');
        const svg = preview.current?.querySelector('svg');
        if (!svg || !sharedResult || !avatarImage?.images) return;
        const size = CARD_FORMATS[format];
        cardPNG(svg, size.width, size.height).then(blob => {
            if (!cancelled) setPrepared({ file: new File([blob], `ninjatype-${format}.png`, { type: 'image/png' }), result: sharedResult, format });
        }).catch(() => { if (!cancelled) setStatus('Image export is unavailable here. You can still copy your link.'); });
        return () => { cancelled = true; };
    }, [sharedResult, format, avatarImage]);
    const challenge = result?.challenge ? CHALLENGES[result.challenge] : null;
    const heading = <PageHeader eyebrow={<Chip size="sm" variant="soft" color="accent"><Chip.Label>Your typing achievement</Chip.Label></Chip>} title="Your typing. Your moment." lede="Pick a look, then download the card or share its link."
        actions={<KeyLink href={challenge?.href ?? '/'}>Keep practicing<ArrowUpRight size={16} aria-hidden="true" /></KeyLink>} />;
    if (!loaded) return <>{heading}<Card className="share-state"><Card.Content><LoadingRow>Opening the result card…</LoadingRow></Card.Content></Card></>;
    if (!result || !sharedResult) return <>{heading}<Card className="share-state"><Card.Content className="card-empty">
        <Keyboard size={28} aria-hidden="true" />
        <CardHeading level={2}>No result to show yet</CardHeading>
        <Card.Description>This link is missing a result or contains invalid data. Finish a typing test and choose Share result to create a new card.</Card.Description>
        <KeyLink variant="primary" href="/">Take a typing test<ArrowUpRight size={16} aria-hidden="true" /></KeyLink>
    </Card.Content></Card></>;
    const copy = async (text: string, field?: HTMLInputElement | null) => {
        try { await navigator.clipboard.writeText(text); }
        catch (error) { field?.focus(); field?.select(); throw error; }
    };
    const saveName = (username: string) => {
        setResult(current => current ? { ...current, username } : current);
        try { localStorage.setItem(SHARE_NAME_KEY, username); } catch { /* optional */ }
        setStatus('Name updated. The link and PNG now use it.');
    };
    return <>{heading}
    <div className="share-workspace">
        <Card className="share-stage" variant="secondary">
            <Card.Header className="share-stage-head">
                <div><CardHeading level={2}>Preview</CardHeading><Card.Description>PNG · {CARD_FORMATS[format].hint}</Card.Description></div>
                <ToggleButtonGroup className="key-group share-formats" aria-label="Image format" selectionMode="single" disallowEmptySelection selectedKeys={new Set([format])} onSelectionChange={keys => { const v = Array.from(keys)[0] as CardFormat | undefined; if (v) setFormat(v); }}>{(Object.keys(CARD_FORMATS) as CardFormat[]).map(key => <ToggleButton key={key} id={key} className="key-btn key-btn--ghost">{CARD_FORMATS[key].label}</ToggleButton>)}</ToggleButtonGroup>
            </Card.Header>
            <Card.Content className="share-preview-area"><div className="share-preview" ref={preview} data-format={format}><ResultCard result={sharedResult} format={format} palette={cardPalette(palettes, theme, mode)} avatarImages={avatarImage?.images} /></div></Card.Content>
        </Card>
        <div className="share-tools">
            <Card className="share-panel">
                <Card.Header><CardHeading level={2}>Share your card</CardHeading><Card.Description>Attach the PNG to your post and add the link.</Card.Description></Card.Header>
                <Card.Content className="share-panel-body">
                    <div className="share-actions">
                        <KeyButton variant="primary" className="share-actions__main" isDisabled={!file} onPress={() => { if (file) { downloadCard(file, file.name); setStatus('PNG downloaded. Attach it to your post with the result link.'); } }}>{file ? <Download size={16} aria-hidden="true" /> : <Spinner size="sm" color="current" aria-hidden="true" />}{file ? 'Download PNG' : 'Preparing PNG…'}</KeyButton>
                        {nativeShare && <KeyButton isPending={busy} onPress={async () => {
                            setBusy(true);
                            try {
                                const data: ShareData = { title: `${result.username}'s NinjaType result`, text: shareCaption(sharedResult), url };
                                if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
                                await navigator.share(data);
                                setStatus('Your result has been shared.');
                            } catch (error) {
                                if (!(error instanceof Error && error.name === 'AbortError')) setStatus('Sharing is unavailable here. Copy the link or download the PNG instead.');
                            } finally { setBusy(false); }
                        }}><Share2 size={16} aria-hidden="true" />Share…</KeyButton>}
                        <KeyLink target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?${new URLSearchParams({ text: shareCaption(sharedResult), url })}`}>Post to X<ArrowUpRight size={16} aria-hidden="true" /></KeyLink>
                    </div>
                    {status && <p className="share-status" role="status" aria-live="polite"><Check size={14} aria-hidden="true" />{status}</p>}
                    <div className="share-link-row">
                        <TextField className="share-link-field" isReadOnly value={url} fullWidth>
                            <Label>Result link</Label>
                            <Input ref={linkInput} onFocus={event => event.target.select()} />
                        </TextField>
                        <AsyncButton isIconOnly aria-label="Copy result link" icon={<Copy size={16} aria-hidden="true" />} onAction={() => copy(url, linkInput.current)} successMessage="Link copied" errorMessage="Copy blocked. Select the link and copy it." />
                    </div>
                    <div className="share-more">
                        <AsyncButton size="sm" variant="ghost" icon={<Copy size={14} aria-hidden="true" />} onAction={() => copy(imageUrl)} successMessage="Image URL copied" errorMessage="Copy blocked. Open the PNG and copy its address.">Copy image URL</AsyncButton>
                        <KeyLink size="sm" variant="ghost" href={imageUrl} target="_blank" rel="noopener noreferrer">Open PNG<ArrowUpRight size={14} aria-hidden="true" /></KeyLink>
                    </div>
                </Card.Content>
            </Card>
            <Card className="share-panel">
                <Card.Header><CardHeading level={2}>Make it yours</CardHeading></Card.Header>
                <Card.Content className="share-panel-body">
                    <ShareNameField name={result.username} isDefault={result.username === DEFAULT_SHARE_NAME} onSave={saveName} />
                    <SelectField label="Card message" value={String(message)} options={shareMessageOptions(sharedResult).map(option => [String(option.id), option.text] as const)} onChange={key => { const selected = Number(key); if (isShareMessage(selected, result.streak !== undefined)) setMessage(selected); }} />
                    <ThemePicker palettes={palettes} theme={theme} mode={mode} onThemeChange={setTheme} onModeChange={setMode} />
                    <div className="share-avatar-controls">
                        <SelectField className="share-avatar-select" label="Avatar style" value={avatar} onChange={key => { if (isShareAvatarStyle(key)) setAvatar(key); }}
                            options={SHARE_AVATAR_STYLES.map(key => ({ id: key, label: SHARE_AVATAR_LABELS[key], icon: <AvatarPreview username={result.username} style={key} variant={avatarVariant} eager={key === avatar} /> }))} />
                        <Hint text="Shuffle avatar"><KeyButton isIconOnly aria-label="Shuffle avatar" onPress={() => setAvatarVariant(value => (value + 1) % (MAX_AVATAR_VARIANT + 1))}><Shuffle size={16} aria-hidden="true" /></KeyButton></Hint>
                    </div>
                    {avatarImage?.error && <Notice tone="danger" role="alert">{avatarImage.error}</Notice>}
                    <Separator />
                    <div className="share-field-toggles" role="group" aria-labelledby="share-details-label">
                        <span className="share-control-label" id="share-details-label">Show on the card</span>
                        <Switch isSelected={showAccuracy} isDisabled={result.accuracy === undefined} onChange={setShowAccuracy}><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>Accuracy</Label></Switch.Content></Switch>
                        <Switch isSelected={showDictionary} isDisabled={!result.dictionary && !result.detail} onChange={setShowDictionary}><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>Dictionary</Label></Switch.Content></Switch>
                        <Switch isSelected={showChallenge} isDisabled={!result.challenge} onChange={setShowChallenge}><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>Practice type</Label></Switch.Content></Switch>
                        {result.accuracy === undefined && <p className="share-hint">Accuracy wasn’t included in this shared result.</p>}
                    </div>
                </Card.Content>
            </Card>
            <p className="share-hint">This is a player-shared snapshot, not a verified record. Names and scores are public to anyone with the link. <TextLink variant="muted" href="/avatar-credits.txt">Avatar artwork credits</TextLink></p>
        </div>
    </div></>;
}
