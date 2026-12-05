import { ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { Check, Moon, Shuffle, Sun } from 'lucide-react';
import { THEME, SELECTABLE_THEME_KEYS } from '@/constants/themes';
import { Hint } from '@/components/ui/InfoTip';
import KeyButton from '@/components/ui/KeyButton';
import { SHARE_THEME_IDS, cardPalette, type CardPalettes, type ShareTheme, type ShareThemeMode } from '@/lib/shareThemes';
import '@/styles/ui.css';

type Props = { palettes: CardPalettes; theme: ShareTheme; mode: ShareThemeMode; onThemeChange: (theme: ShareTheme) => void; onModeChange: (mode: ShareThemeMode) => void };

/** Card theme chooser: a light/dark switch and one mini card per theme, drawn in the colours the card will use. */
export default function ThemePicker({ palettes, theme, mode, onThemeChange, onModeChange }: Props) {
    // Retired themes stay readable for old links but only show while selected.
    const themes = SHARE_THEME_IDS.filter(key => key === theme || (SELECTABLE_THEME_KEYS as readonly string[]).includes(key));
    const shuffle = () => {
        const others = themes.filter(key => key !== theme);
        onThemeChange(others[Math.floor(Math.random() * others.length)] ?? theme);
    };
    return <div className="share-control share-theme-picker">
        <div className="share-control-heading">
            <span id="share-theme-label">Theme</span>
            <span className="share-theme-current">{THEME[theme].label} · {mode === 'light' ? 'Light' : 'Dark'}</span>
        </div>
        <div className="share-theme-toolbar">
            <ToggleButtonGroup className="key-group share-theme-modes" aria-label="Card brightness" selectionMode="single" disallowEmptySelection selectedKeys={new Set([mode])} onSelectionChange={keys => { const value = Array.from(keys)[0]; if (value === 'light' || value === 'dark') onModeChange(value); }}>
                <ToggleButton id="dark" className="key-btn key-btn--ghost"><Moon size={14} aria-hidden="true" />Dark</ToggleButton>
                <ToggleButton id="light" className="key-btn key-btn--ghost"><Sun size={14} aria-hidden="true" />Light</ToggleButton>
            </ToggleButtonGroup>
            <Hint text="Random theme"><KeyButton isIconOnly size="sm" variant="ghost" aria-label="Pick a random theme" onPress={shuffle}><Shuffle size={15} aria-hidden="true" /></KeyButton></Hint>
        </div>
        <ToggleButtonGroup className="share-theme-swatches" aria-labelledby="share-theme-label" selectionMode="single" disallowEmptySelection selectedKeys={new Set([theme])} onSelectionChange={keys => { const value = Array.from(keys)[0] as ShareTheme | undefined; if (value) onThemeChange(value); }}>
            {themes.map(key => {
                const palette = cardPalette(palettes, key, mode);
                return <ToggleButton key={key} id={key} aria-label={`${THEME[key].label} theme`} className="key-btn key-btn--ghost share-theme-swatch">
                        <span className="share-theme-tile" aria-hidden="true" style={{ background: palette.bg, borderColor: palette.border, color: palette.text }}>
                            <span className="share-theme-tile__score" style={{ color: palette.main }}>72</span>
                            <span className="share-theme-tile__line" style={{ background: palette.muted }} />
                            <span className="share-theme-tile__keys"><i style={{ background: palette.surface, borderColor: palette.main }} /><i style={{ background: palette.surface, borderColor: palette.border }} /><i style={{ background: palette.surface, borderColor: palette.border }} /></span>
                        </span>
                        <span className="share-theme-name" aria-hidden="true" title={THEME[key].label}>{THEME[key].label}</span>
                        {theme === key && <span className="share-theme-check" aria-hidden="true"><Check size={11} strokeWidth={3} /></span>}
                    </ToggleButton>;
            })}
        </ToggleButtonGroup>
    </div>;
}
