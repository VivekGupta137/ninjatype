// Arabic-market keyword harvest for NinjaType internationalization research.
// Usage: node scripts/research-arabic-keywords-harvest.mjs <suggest|trends|verify> [market...]
// Output: research/international-keywords-arabic-2026/{suggest,trends,verify}/
// Modeled on scripts/research-i18n-harvest-suggest.mjs / -trends.mjs (2026-11-21 run).

import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'research/international-keywords-arabic-2026');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Arabic first-letter expansions (same set as the 2026-11-21 script) + modifier words.
const AR_LETTERS = ['ا', 'ب', 'ت', 'س', 'ع', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'];
// Dialect/segment modifiers seen in prior suggests and colloquial usage.
const MODIFIERS = ['بالعربي', 'بالانجليزي', 'مجاني', 'للاطفال', 'للمبتدئين', 'اون لاين'];

const SEEDS = {
    test: ['اختبار سرعة الكتابة', 'اختبار الكتابة', 'اختبار سرعة الطباعة', 'اختبار الكتابة بالعربي', 'سرعة الكتابة'],
    learn: ['تعلم الطباعة', 'تعلم الكتابة على الكيبورد', 'تعلم الكتابة بسرعة', 'الطباعة بالعشر أصابع', 'الكتابة دون النظر إلى لوحة المفاتيح', 'الكتابة باللمس'],
    game: ['لعبة الكتابة', 'العاب الكتابة بالعربي', 'لعبة تعليم الكتابة'],
    keyboard: ['لوحة المفاتيح العربية', 'كيبورد عربي'],
    cert: ['الرخصة الدولية', 'كورس طباعة', 'دورة طباعة', 'وظائف طباعة'],
    info: ['متوسط سرعة الكتابة', 'كيف اكتب بسرعة'],
};

// Expansion seeds get letter + modifier completion (only in the listed markets to keep runtime sane).
const EXPAND = {
    'اختبار سرعة الكتابة': 'test',
    'تعلم الكتابة على الكيبورد': 'learn',
    'لعبة الكتابة': 'game',
};

const MARKETS = [
    { code: 'AE', label: 'UAE', expand: true },
    { code: 'SA', label: 'Saudi Arabia', expand: true },
    { code: 'EG', label: 'Egypt', expand: true },
    { code: 'MA', label: 'Morocco (Maghreb/AZERTY)', expand: true },
    { code: 'JO', label: 'Jordan', expand: false },
    { code: 'IQ', label: 'Iraq', expand: false },
    { code: 'KW', label: 'Kuwait', expand: false },
    { code: 'DZ', label: 'Algeria (Maghreb check)', expand: false },
];

async function suggest(q, gl) {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=ar&gl=${gl}&q=${encodeURIComponent(q)}`;
    try {
        const res = await fetch(url, { headers: { 'User-Agent': UA } });
        if (!res.ok) return { error: res.status };
        const text = await res.text();
        const parsed = JSON.parse(text);
        return parsed[1] ?? [];
    } catch (e) {
        return { error: 'fetch', message: String(e).slice(0, 120) };
    }
}

async function runSuggest(only) {
    const outDir = resolve(OUT, 'suggest');
    mkdirSync(outDir, { recursive: true });
    for (const m of MARKETS.filter((m) => !only.length || only.includes(m.code))) {
        const allSeeds = Object.values(SEEDS).flat();
        const queries = [...allSeeds];
        if (m.expand) {
            for (const seed of Object.keys(EXPAND)) {
                for (const letter of AR_LETTERS) queries.push(`${seed} ${letter}`);
                for (const mod of MODIFIERS) queries.push(`${seed} ${mod}`);
            }
        }
        const out = { market: m.code, label: m.label, harvested: new Date().toISOString(), results: {} };
        let failures = 0;
        for (const q of queries) {
            const r = await suggest(q, m.code);
            if (Array.isArray(r)) out.results[q] = r;
            else { out.results[q] = r; failures++; }
            await sleep(220);
        }
        out.failureCount = failures;
        writeFileSync(resolve(outDir, `${m.code}.json`), JSON.stringify(out, null, 2));
        const unique = new Set(Object.values(out.results).flatMap((v) => (Array.isArray(v) ? v : []))).size;
        console.log(`${m.code}: ${queries.length} queries, ${unique} unique, ${failures} failures`);
    }
    console.log('suggest done');
}

// ---- Trends ----
let cookieJar = '';
async function initCookies() {
    const res = await fetch('https://trends.google.com/trends/?geo=US', { headers: { 'User-Agent': UA } });
    const setCookies = res.headers.getSetCookie?.() ?? [];
    cookieJar = setCookies.map((c) => c.split(';')[0]).join('; ');
}

async function trendsApi(path, params) {
    const url = `https://trends.google.com${path}?hl=en-US&tz=0&${new URLSearchParams(params).toString()}`;
    const res = await fetch(url, { headers: { 'User-Agent': UA, Cookie: cookieJar } });
    const text = await res.text();
    if (!res.ok) return { error: res.status, text: text.slice(0, 200) };
    const json = text.startsWith(")]}'") ? text.slice(text.indexOf('{')) : text;
    try { return JSON.parse(json); } catch { return { error: 'parse', text: text.slice(0, 200) }; }
}

async function explore(keywords, geo) {
    const comparisonItem = keywords.map((keyword) => ({ keyword, geo, time: 'today 5-y' }));
    return trendsApi('/trends/api/explore', { req: JSON.stringify({ comparisonItem, category: 0, property: '' }) });
}

async function timeseries(widget) {
    return trendsApi('/trends/api/widgetdata/multiline', { req: JSON.stringify(widget.request), token: widget.token });
}

async function relatedQueries(widget) {
    return trendsApi('/trends/api/widgetdata/relatedsearches', { req: JSON.stringify(widget.request), token: widget.token });
}

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

async function runTrends() {
    const outDir = resolve(OUT, 'trends');
    mkdirSync(outDir, { recursive: true });
    await initCookies();
    const results = {};

    // 1) one keyword across Arab geos — Trends 400s on 8 comparisonItems, so run two 4-geo batches.
    const batches = [['SA', 'EG', 'AE', 'MA'], ['JO', 'IQ', 'KW', 'DZ']];
    results.crossGeo = [];
    for (const batch of batches) {
        const req = JSON.stringify({ comparisonItem: batch.map((geo) => ({ keyword: 'اختبار سرعة الكتابة', geo, time: 'today 5-y' })), category: 0, property: '' });
        const exp = await trendsApi('/trends/api/explore', { req });
        const tsWidget = exp.widgets?.find((w) => w.id === 'TIMESERIES');
        if (tsWidget) {
            const ts = await timeseries(tsWidget);
            const lines = ts.default?.timelineData ?? [];
            const part = batch.map((geo, i) => {
                const values = lines.map((pt) => Number(pt.value[i] ?? 0)).filter((v) => !Number.isNaN(v));
                return { geo, keyword: 'اختبار سرعة الكتابة', avgInterest: Math.round(avg(values) * 10) / 10 };
            });
            results.crossGeo.push({ batch, withinBatch: part, note: 'avgInterest comparable only within its own 4-geo batch' });
        } else results.crossGeo.push({ batch, error: 'no timeseries widget', text: exp.text });
        await sleep(900);
    }

    // 2) Arabic-vs-English in each big market
    for (const geo of ['AE', 'SA', 'EG']) {
        const exp2 = await explore(['typing test', 'اختبار سرعة الكتابة', 'تعلم الكتابة على الكيبورد'], geo);
        const w = exp2.widgets?.find((x) => x.id === 'TIMESERIES');
        if (w) {
            const ts = await timeseries(w);
            const lines = ts.default?.timelineData ?? [];
            const kws = ['typing test', 'اختبار سرعة الكتابة', 'تعلم الكتابة على الكيبورد'];
            results[`arVsEn-${geo}`] = kws.map((kw, i) => {
                const values = lines.map((pt) => Number(pt.value[i] ?? 0)).filter((v) => !Number.isNaN(v));
                return { keyword: kw, avgInterest: Math.round(avg(values) * 10) / 10 };
            });
        } else results[`arVsEn-${geo}`] = { error: 'no widget' };
        await sleep(900);
    }

    // 3) per-geo keyword comparisons + related queries
    const perGeo = [
        { geo: 'SA', compare: ['اختبار سرعة الكتابة', 'تعلم الطباعة', 'الطباعة بالعشر أصابع', 'تعلم الكتابة على الكيبورد', 'لعبة الكتابة'], relatedFor: ['اختبار سرعة الكتابة', 'تعلم الطباعة'] },
        { geo: 'EG', compare: ['اختبار سرعة الكتابة', 'تعلم الطباعة', 'الطباعة بالعشر أصابع', 'الرخصة الدولية'], relatedFor: ['اختبار سرعة الكتابة', 'الرخصة الدولية'] },
        { geo: 'AE', compare: ['اختبار سرعة الكتابة', 'تعلم الطباعة', 'الطباعة بالعشر أصابع', 'لعبة الكتابة'], relatedFor: ['اختبار سرعة الكتابة', 'لعبة الكتابة'] },
        { geo: 'MA', compare: ['اختبار سرعة الكتابة', 'تعلم الطباعة', 'typing test', 'dactylographie'], relatedFor: ['اختبار سرعة الكتابة'] },
    ];
    for (const g of perGeo) {
        const e = await explore(g.compare, g.geo);
        const w = e.widgets?.find((x) => x.id === 'TIMESERIES');
        if (w) {
            const ts = await timeseries(w);
            const lines = ts.default?.timelineData ?? [];
            results[`compare-${g.geo}`] = g.compare.map((kw, i) => {
                const values = lines.map((pt) => Number(pt.value[i] ?? 0)).filter((v) => !Number.isNaN(v));
                return { keyword: kw, avgInterest: Math.round(avg(values) * 10) / 10 };
            });
        } else results[`compare-${g.geo}`] = { error: 'no widget', text: e.text };
        await sleep(800);
        results[`related-${g.geo}`] = {};
        for (const kw of g.relatedFor) {
            const e2 = await explore([kw], g.geo);
            const rq = e2.widgets?.find((x) => x.id === 'RELATED_QUERIES');
            if (!rq) { results[`related-${g.geo}`][kw] = { error: 'no related widget' }; await sleep(800); continue; }
            const data = await relatedQueries(rq);
            const ranked = data.default?.rankedList?.[0]?.rankedKeyword ?? [];
            const rising = data.default?.rankedList?.[1]?.rankedKeyword ?? [];
            results[`related-${g.geo}`][kw] = {
                top: ranked.slice(0, 25).map((r) => ({ query: r.query, value: Number(r.value) })),
                risingCount: rising.length,
                risingSample: rising.slice(0, 10).map((r) => ({ query: r.query, value: r.formattedValue })),
            };
            await sleep(800);
        }
    }

    writeFileSync(resolve(outDir, 'arabic-trends.json'), JSON.stringify({ harvested: new Date().toISOString(), results }, null, 2));
    console.log('trends done');
    console.log('crossGeo:', JSON.stringify(results.crossGeo));
}

// ---- Competitor / reference verification ----
const VERIFY_TARGETS = [
    // [url, note]
    ['https://www.harmash.com/', 'هرمش — brand seen in Google suggests (اختبار سرعة الكتابة هرمش)'],
    ['https://harmash.com/typing-speed-test/', 'Harmash typing-speed-test page (candidate path)'],
    ['https://www.typingstudy.com/ar/', 'TypingStudy Arabic — confirmed 200 on 21 Nov 2026; re-check'],
    ['https://10fastfingers.com/ar', '10FastFingers Arabic — confirmed 200 on 21 Nov 2026; re-check'],
    ['https://www.ratatype.com/', 'Ratatype — 403 on 21 Nov 2026 (Cloudflare); retry'],
    ['https://www.typing.com/ar', 'Typing.com Arabic path probe'],
    ['https://ar.keybr.com/', 'keybr Arabic subdomain probe'],
    ['https://monkeytype.com/', 'Monkeytype — known English UI; check for Arabic word list mention'],
    ['https://ar.wikipedia.org/wiki/%D9%84%D9%88%D8%AD%D8%A9_%D9%85%D9%81%D8%A7%D8%AA%D9%8A%D8%AD_%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9', 'Arabic Wikipedia: Arabic keyboard layout (Arabic 101/102 source)'],
    ['https://ar.wikipedia.org/wiki/%D8%B1%D8%AE%D8%B5%D8%A9_%D8%AF%D9%88%D9%84%D9%8A%D8%A9_%D9%84%D9%82%D9%8A%D8%A7%D8%AF%D8%A9_%D8%A7%D9%84%D8%AD%D8%A7%D8%B3%D9%88%D8%A8', 'Arabic Wikipedia: ICDL (الرخصة الدولية) — Egypt school/certificate demand source'],
];

async function runVerify() {
    const outDir = resolve(OUT, 'verify');
    mkdirSync(outDir, { recursive: true });
    const out = [];
    for (const [url, note] of VERIFY_TARGETS) {
        const entry = { url, note, fetched: new Date().toISOString() };
        try {
            const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
            entry.status = res.status;
            entry.finalUrl = res.url;
            const text = await res.text();
            const title = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
            entry.title = title ? title.trim().slice(0, 200) : null;
            const lang = text.match(/<html[^>]*\slang="([^"]+)"/i)?.[1];
            entry.htmlLang = lang ?? null;
            const dir = text.match(/<html[^>]*\sdir="([^"]+)"/i)?.[1];
            entry.htmlDir = dir ?? null;
            // digit-script probe: Eastern Arabic-Indic vs Western digits in body text
            const body = text.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
            const eastern = (body.match(/[\u0660-\u0669]/g) ?? []).length;
            const western = (body.match(/[0-9]/g) ?? []).length;
            entry.digits = { easternArabicIndic: eastern, western: western };
            entry.bytes = text.length;
        } catch (e) {
            entry.error = String(e).slice(0, 160);
        }
        out.push(entry);
        console.log(`${entry.status ?? entry.error} ${url} ${entry.title ?? ''}`.slice(0, 160));
        await sleep(400);
    }
    writeFileSync(resolve(outDir, 'sites.json'), JSON.stringify(out, null, 2));
    console.log('verify done');
}

const [, , cmd, ...rest] = process.argv;
if (cmd === 'suggest') await runSuggest(rest.map((s) => s.toUpperCase()));
else if (cmd === 'trends') await runTrends();
else if (cmd === 'verify') await runVerify();
else console.log('usage: node scripts/research-arabic-keywords-harvest.mjs <suggest|trends|verify> [market codes...]');
