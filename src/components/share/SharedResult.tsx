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
import { THEME, RETIRED_THEME_KEYS } from '@/constants/themes';
import { $config } from '@/store/config';
import { SHARE_THEME_IDS, isShareTheme, type CardPalettes, type ShareTheme } from '@/lib/shareThemes';
import AvatarPreview from './AvatarPreview';
import { useAvatarImages } from './useAvatarImages';
import ResultCard, { CARD_FORMATS, type CardFormat } from './ResultCard';
import { isShareMessage, shareMessageOptions } from '@/lib/shareMessages';
import { FEATURES } from '@/lib/entitlements';
import { useEntitlement } from '@/hooks/useEntitlement';
import { ProUpgradeLink } from '@/components/ui/ProLock';
import { shareImagePath } from '@/lib/shareImageRequest';

export default function SharedResult({ palettes }: { palettes: CardPalettes }) {
    const [result, setResult] = useState<ShareResult | null>(null);
    const [loaded, setLoaded] = useState(false);
    const styles = useEntitlement('resultCard');
    // Show the controls while the account resolves (disabled), so Pro users never wait for them to appear.
    const canCustomize = !styles.locked;
    const checking = styles.enabled && styles.pending && !styles.pro;
    const [chosenFormat, setFormat] = useState<CardFormat>('landscape');
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);
    const [origin, setOrigin] = useState('');
    const [chosenTheme, setTheme] = useState<ShareTheme>('amoled');
    const [chosenAvatar, setAvatar] = useState<ShareAvatarStyle>('gaze');
    const [chosenVariant, setAvatarVariant] = useState(0);
    // Old links still render their original styles. Only new edits require Pro.
    const format = canCustomize ? chosenFormat : 'landscape';
    const theme = canCustomize ? chosenTheme : result?.theme ?? 'amoled';
    const avatar = canCustomize ? chosenAvatar : result?.avatar ?? 'gaze';
    const avatarVariant = canCustomize ? chosenVariant : result?.avatarVariant ?? 0;
    const [showDictionary, setShowDictionary] = useState(true);
    const [showChallenge, setShowChallenge] = useState(true);
    const [showAccuracy, setShowAccuracy] = useState(true);
    const [message, setMessage] = useState(0);
    const [prepared, setPrepared] = useState<{ file: File; result: ShareResult; format: CardFormat } | null>(null);
    const sharedResult = useMemo(() => result ? { ...visibleShareResult(result, { accuracy: showAccuracy, dictionary: showDictionary, challenge: showChallenge }), message: message || undefined, theme, avatar: avatar === 'gaze' ? undefined : avatar, avatarVariant: avatarVariant || undefined } : null, [result, theme, showAccuracy, showDictionary, showChallenge, avatar, avatarVariant, message]);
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
            setTheme(decoded?.theme ?? (isShareTheme(selectedTheme) ? selectedTheme : 'amoled'));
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
    const themes = SHARE_THEME_IDS.filter(key => key === theme || (!RETIRED_THEME_KEYS.includes(key) && (key !== "violetDusk" || FEATURES.themes.enabled)));
    return <>{heading}
    <div className="share-workspace">
        <Card className="share-stage" variant="secondary">
            <Card.Header className="share-stage-head">
                <div><CardHeading level={2}>Preview</CardHeading><Card.Description>PNG · {CARD_FORMATS[format].hint}</Card.Description></div>
                {canCustomize && <ToggleButtonGroup className="key-group share-formats" aria-label="Image format" isDisabled={checking} selectionMode="single" disallowEmptySelection selectedKeys={new Set([format])} onSelectionChange={keys => { const v = Array.from(keys)[0] as CardFormat | undefined; if (v) setFormat(v); }}>{(Object.keys(CARD_FORMATS) as CardFormat[]).map(key => <ToggleButton key={key} id={key} className="key-btn key-btn--ghost">{CARD_FORMATS[key].label}</ToggleButton>)}</ToggleButtonGroup>}
            </Card.Header>
            <Card.Content className="share-preview-area"><div className="share-preview" ref={preview} data-format={format}><ResultCard result={sharedResult} format={format} palette={palettes[theme]} avatarImages={avatarImage?.images} /></div></Card.Content>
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
                    <SelectField label="Card message" value={String(message)} options={shareMessageOptions(sharedResult).map(option => [String(option.id), option.text] as const)} onChange={key => { const selected = Number(key); if (isShareMessage(selected, result.streak !== undefined)) setMessage(selected); }} />
                    {styles.locked && <Notice tone="accent" title="More looks with Pro" actions={<ProUpgradeLink feature="resultCard" />}>Pick from every theme, avatar style, and the square or story layouts.</Notice>}
                    {canCustomize && <fieldset className="share-pro-controls" disabled={checking} aria-busy={checking || undefined}>
                        <div className="share-control">
                            <div className="share-control-heading"><span id="share-theme-label">Theme</span><span>{THEME[theme].label}</span></div>
                            <div className="share-theme-swatches" role="group" aria-labelledby="share-theme-label">
                                {themes.map(key => <Hint key={key} text={THEME[key].label}><KeyButton isIconOnly size="sm" variant="ghost" className="share-theme-swatch" isActive={theme === key} aria-label={`${THEME[key].label} theme`} isDisabled={checking} onPress={() => setTheme(key)}><span className="share-theme-chip" aria-hidden="true" style={{ background: palettes[key].bg, color: palettes[key].main }}>●</span></KeyButton></Hint>)}
                            </div>
                        </div>
                        <div className="share-avatar-controls">
                            <SelectField className="share-avatar-select" label="Avatar style" value={avatar} isDisabled={checking} onChange={key => { if (isShareAvatarStyle(key)) setAvatar(key); }}
                                options={SHARE_AVATAR_STYLES.map(key => ({ id: key, label: SHARE_AVATAR_LABELS[key], icon: <AvatarPreview username={result.username} style={key} variant={avatarVariant} eager={key === avatar} /> }))} />
                            <Hint text="Shuffle avatar"><KeyButton isIconOnly aria-label="Shuffle avatar" onPress={() => setAvatarVariant(value => (value + 1) % (MAX_AVATAR_VARIANT + 1))} isDisabled={checking}><Shuffle size={16} aria-hidden="true" /></KeyButton></Hint>
                        </div>
                    </fieldset>}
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
