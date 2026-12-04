import { CardInfo } from "@/components/analytics/MetricCard";
import { useMemo } from "react";
import { useStore } from "@nanostores/react";
import { Card, Chip } from "@heroui/react";
import { Hand, Waves, Zap } from "lucide-react";
import { $keypressEvents } from "@/store/analytics";
import { burstSustained, consistencyScore, fingerLoad, fingerLoadFromTotals, type AdvancedView } from "@/lib/advancedStats";
import { tr, type LearnLocale } from "@/lib/appLocale";
import HandsChart from "./HandsChart";
import ProLock from "@/components/ui/ProLock";
import ProNudge from "@/components/ui/ProNudge";
import { $bigramTotals } from "@/store/bigramAnalytics";
import { rankBigrams, type BigramTotals } from "@/lib/bigramStats";
import { FEATURES } from "@/lib/entitlements";
import "@/styles/results.css";

const sampleFingers = fingerLoadFromTotals({ L2: { presses: 30, expected: 31, errors: 1, latencyMs: 4500 }, R2: { presses: 26, expected: 28, errors: 2, latencyMs: 4400 } });
const samplePairs: BigramTotals = { th: { attempts: 9, errors: 2, timed: 7, totalMs: 1260 }, er: { attempts: 8, errors: 1, timed: 7, totalMs: 980 } };

const consistencyLabel = (score: number, locale: LearnLocale) =>
    score >= 75 ? { text: tr(locale, "Steady", "Gleichmäßig"), color: "success" as const }
        : score >= 50 ? { text: tr(locale, "Some wobble", "Leicht unruhig"), color: "accent" as const }
            : { text: tr(locale, "Uneven", "Ungleichmäßig"), color: "warning" as const };

/** Advanced stats for the session just completed. */
export default function AdvancedStats({ locale = "en" }: { locale?: LearnLocale }) {
    const events = useStore($keypressEvents);
    const bigrams = useStore($bigramTotals);
    const view = useMemo<Pick<AdvancedView, "rhythm" | "pace" | "fingers">>(() => {
        const layout = locale === "de" ? "qwertz" : "qwerty";
        return {
            rhythm: consistencyScore(events),
            pace: burstSustained(events),
            fingers: locale === "en" || locale === "de" ? fingerLoad(events, layout) : [],
        };
    }, [events, locale]);
    if (events.length === 0) return null;
    return <AdvancedStatsView view={{ ...view, bigrams }} locale={locale} nudge />;
}

/** ⓘ popover for an advanced-stats card. */
function about(locale: LearnLocale, title: string, en: string, de: string) {
    return <CardInfo label={tr(locale, `About ${title.toLowerCase()}`, `Über ${title}`)} title={title}>{tr(locale, en, de)}</CardInfo>;
}

/** Presentational panel, shared by the results page (one session) and /history/ (aggregate). */
export function AdvancedStatsView({ view, locale = "en", id, nudge = false }: { view: Pick<AdvancedView, "rhythm" | "pace" | "fingers"> & { bigrams?: BigramTotals }; locale?: LearnLocale; id?: string; nudge?: boolean }) {
    const { rhythm, pace, fingers } = view;

    return (
        <section className="adv-stats" id={id} aria-label={tr(locale, "Advanced stats", "Erweiterte Statistiken")}>
            <div className="adv-stats-row">
                <Card>
                    <Card.Header><div className="res-card-head"><Waves size={16} aria-hidden="true" /><Card.Title>{tr(locale, "Rhythm", "Rhythmus")}</Card.Title>{about(locale, tr(locale, "Rhythm", "Rhythmus"), "A score from 0 to 100 for how even the pauses between your keystrokes are. 75 or more is steady, 50–74 has some wobble, below 50 is uneven. The median gap is your typical pause in milliseconds. A steady rhythm usually brings fewer errors and higher speed.", "Ein Wert von 0 bis 100 dafür, wie gleichmäßig die Pausen zwischen deinen Anschlägen sind. Ab 75 ist er stetig, 50–74 schwankt etwas, unter 50 ist er ungleichmäßig. Der Median ist deine typische Pause in Millisekunden. Ein gleichmäßiger Rhythmus bringt meist weniger Fehler und mehr Tempo.")}</div>
                        <Card.Description>{tr(locale, "How even the gaps between keystrokes are.", "Wie gleichmäßig die Abstände zwischen Anschlägen sind.")}</Card.Description></Card.Header>
                    <Card.Content>
                        {rhythm ? (<>
                            <span className="res-stat-value">{rhythm.score}<small> /100</small></span>
                            <span className="res-stat-chip"><Chip size="sm" variant="soft" color={consistencyLabel(rhythm.score, locale).color}>{consistencyLabel(rhythm.score, locale).text}</Chip>
                                <Chip size="sm" variant="soft">{tr(locale, "median gap", "Median")} {rhythm.medianMs} ms</Chip></span>
                        </>) : <p className="analytics-empty">{tr(locale, "Type a little longer to measure rhythm.", "Tippe etwas länger, um den Rhythmus zu messen.")}</p>}
                    </Card.Content>
                </Card>
                <Card>
                    <Card.Header><div className="res-card-head"><Zap size={16} aria-hidden="true" /><Card.Title>{tr(locale, "Burst vs sustained", "Spitze vs. Dauer")}</Card.Title>{about(locale, tr(locale, "Burst vs sustained", "Spitze vs. Dauer"), "Burst is the speed of your fastest 10 keystrokes in a row; sustained is your pace across the whole run. A small gap means you type at an even pace. A large gap means you can go faster than you hold: slow down slightly and aim for fewer pauses.", "Spitze ist das Tempo deiner schnellsten 10 Anschläge am Stück, Dauer dein Tempo über den ganzen Lauf. Eine kleine Differenz heißt: Du tippst gleichmäßig. Eine große Differenz heißt: Du kannst schneller, als du hältst – tippe etwas ruhiger und mit weniger Pausen.")}</div>
                        <Card.Description>{tr(locale, "Your fastest 10 keystrokes against your whole-run pace.", "Deine schnellsten 10 Anschläge im Vergleich zum Gesamttempo.")}</Card.Description></Card.Header>
                    <Card.Content>
                        {pace ? (<>
                            <div className="adv-pair">
                                <span><span className="res-stat-value">{pace.burstWpm}<small> WPM</small></span><span className="adv-cap">{tr(locale, "burst", "Spitze")}</span></span>
                                <span><span className="res-stat-value">{pace.sustainedWpm}<small> WPM</small></span><span className="adv-cap">{tr(locale, "sustained", "Dauer")}</span></span>
                            </div>
                            <span className="res-stat-chip"><Chip size="sm" variant="soft">{tr(locale, "gap", "Differenz")} {Math.max(0, pace.burstWpm - pace.sustainedWpm)} WPM</Chip></span>
                        </>) : <p className="analytics-empty">{tr(locale, "Not enough keystrokes yet.", "Noch zu wenige Anschläge.")}</p>}
                    </Card.Content>
                </Card>
            </div>

            {fingers.length > 0 && (
                <ProLock feature="advancedStats" locale={locale} title={tr(locale, "See how each finger performs", "Sieh, wie jeder Finger abschneidet")} preview={<HandsChart fingers={sampleFingers} locale={locale} />}>
                <Card>
                    <Card.Header><div className="res-card-head"><Hand size={16} aria-hidden="true" /><Card.Title>{tr(locale, "Finger load", "Fingerbelastung")}</Card.Title>{about(locale, tr(locale, "Finger load", "Fingerbelastung"), "Share of keystrokes per finger (standard touch-typing assignment). Finger colours blend from success at 0% errors to error at 20% or more; unused fingers stay neutral. Labels show each finger’s keystroke share and error rate. Red fingers are the ones to practise.", "Anteil der Anschläge pro Finger (Standard-Zehnfingersystem). Die Fingerfarben reichen von Erfolg bei 0 % Fehlern bis Fehler bei mindestens 20 %; ungenutzte Finger bleiben neutral. Die Beschriftung zeigt Anschlagsanteil und Fehlerrate pro Finger. Rote Finger solltest du üben.")}</div>
                        <Card.Description>{tr(locale, "Share of keystrokes and error rate per finger.", "Anschlagsanteil und Fehlerrate pro Finger.")}</Card.Description></Card.Header>
                    <Card.Content><HandsChart fingers={fingers} locale={locale} /></Card.Content>
                </Card>
                </ProLock>
            )}
            {FEATURES.advancedStats.enabled && view.bigrams && Object.keys(view.bigrams).length > 0 && <ProLock feature="advancedStats" locale={locale} title={tr(locale, "Find the key pairs that slow you down", "Finde die Tastenpaare, die dich bremsen")} preview={<KeyPairs totals={samplePairs} locale={locale} />}>
                <KeyPairs totals={view.bigrams} locale={locale} />
            </ProLock>}
            {nudge && <ProNudge feature="advancedStats" locale={locale}>{tr(locale, "Your detailed stats are saved as you practise.", "Deine Detailstatistiken werden beim Üben gespeichert.")}</ProNudge>}
        </section>
    );
}

function KeyPairs({ totals, locale }: { totals: BigramTotals; locale: LearnLocale }) {
    const { slow, errors } = rankBigrams(totals);
    return <Card>
        <Card.Header><div className="res-card-head"><Card.Title>{tr(locale, "Key pairs", "Tastenpaare")}</Card.Title>{about(locale, tr(locale, "Key pairs", "Tastenpaare"), "Two keys typed one after the other, such as “th”. Slowest pairs have the longest average delay between the two keys; most errors are the pairs you mistype most often. Practise these pairs in words to smooth out your typing.", "Zwei direkt nacheinander getippte Tasten, etwa „ch“. Die langsamsten Paare haben die längste Pause zwischen beiden Tasten, bei den häufigsten Fehlern vertippst du dich am öftesten. Übe diese Paare in Wörtern, um flüssiger zu tippen.")}</div><Card.Description>{tr(locale, "Two consecutive keys, ranked by delay or error rate.", "Zwei aufeinanderfolgende Tasten, sortiert nach Verzögerung oder Fehlerrate.")}</Card.Description></Card.Header>
        <Card.Content className="res-pair">
            {slow.length > 0 && <div><strong>{tr(locale, "Slowest pairs", "Langsamste Paare")}</strong><ul>{slow.map(row => <li key={row.pair}><kbd>{row.pair}</kbd> · {Math.round(row.avgMs!)} ms</li>)}</ul></div>}
            {errors.length > 0 && <div><strong>{tr(locale, "Most errors", "Häufigste Fehler")}</strong><ul>{errors.map(row => <li key={row.pair}><kbd>{row.pair}</kbd> · {Math.round(row.errorRate)}%</li>)}</ul></div>}
            {!slow.length && !errors.length && <p>{tr(locale, "Keep practising to collect enough samples.", "Übe weiter, um genügend Daten zu sammeln.")}</p>}
        </Card.Content>
    </Card>;
}
