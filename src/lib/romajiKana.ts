/**
 * Romaji → hiragana segmentation for the Japanese typing display.
 * Typing stays plain romaji (so stats, races and word lists are unchanged);
 * the UI shows each romaji chunk as the kana the user is producing.
 */
export type KanaSegment = { kana: string; romaji: string; start: number; end: number };

const BASE: Record<string, string> = {
    a: "あ", i: "い", u: "う", e: "え", o: "お",
    ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ",
    sa: "さ", shi: "し", si: "し", su: "す", se: "せ", so: "そ",
    ta: "た", chi: "ち", ti: "ち", tsu: "つ", tu: "つ", te: "て", to: "と",
    na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の",
    ha: "は", hi: "ひ", fu: "ふ", hu: "ふ", he: "へ", ho: "ほ",
    ma: "ま", mi: "み", mu: "む", me: "め", mo: "も",
    ya: "や", yu: "ゆ", yo: "よ",
    ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ",
    wa: "わ", wo: "を",
    ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご",
    za: "ざ", ji: "じ", zi: "じ", zu: "ず", ze: "ぜ", zo: "ぞ",
    da: "だ", di: "ぢ", du: "づ", de: "で", do: "ど",
    ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ",
    pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ",
    kya: "きゃ", kyu: "きゅ", kyo: "きょ",
    sha: "しゃ", shu: "しゅ", sho: "しょ", sya: "しゃ", syu: "しゅ", syo: "しょ",
    cha: "ちゃ", chu: "ちゅ", cho: "ちょ", tya: "ちゃ", tyu: "ちゅ", tyo: "ちょ",
    nya: "にゃ", nyu: "にゅ", nyo: "にょ",
    hya: "ひゃ", hyu: "ひゅ", hyo: "ひょ",
    mya: "みゃ", myu: "みゅ", myo: "みょ",
    rya: "りゃ", ryu: "りゅ", ryo: "りょ",
    gya: "ぎゃ", gyu: "ぎゅ", gyo: "ぎょ",
    ja: "じゃ", ju: "じゅ", jo: "じょ", jya: "じゃ", jyu: "じゅ", jyo: "じょ",
    zya: "じゃ", zyu: "じゅ", zyo: "じょ",
    bya: "びゃ", byu: "びゅ", byo: "びょ",
    pya: "ぴゃ", pyu: "ぴゅ", pyo: "ぴょ",
    fa: "ふぁ", fi: "ふぃ", fe: "ふぇ", fo: "ふぉ",
    we: "うぇ", wi: "うぃ",
    shya: "しゃ", shyu: "しゅ", shyo: "しょ", chya: "ちゃ", chyu: "ちゅ", chyo: "ちょ",
    "-": "ー",
};

const DOUBLING = /[kstcpfhmgzdbjr]/;

export const segmentRomaji = (text: string): KanaSegment[] => {
    const out: KanaSegment[] = [];
    let i = 0;
    const push = (len: number, kana: string) => {
        out.push({ kana, romaji: text.slice(i, i + len), start: i, end: i + len });
        i += len;
    };
    while (i < text.length) {
        const rest = text.slice(i).toLowerCase();
        // sokuon: doubled consonant (not "nn")
        if (rest.length > 1 && rest[0] === rest[1] && DOUBLING.test(rest[0])) { push(1, "っ"); continue; }
        // ん: "nn", "n'" or n not followed by a vowel/y
        if (/^nn[aiueoy]/.test(rest)) { push(1, "ん"); continue; }
        if (rest.startsWith("nn")) { push(2, "ん"); continue; }
        if (/^m[bmp]/.test(rest)) { push(1, "ん"); continue; }
        if (rest.startsWith("n'")) { push(2, "ん"); continue; }
        if (rest[0] === "n" && !/^n[aiueoy]/.test(rest)) { push(1, "ん"); continue; }
        let matched = false;
        for (const len of [4, 3, 2, 1]) {
            const kana = BASE[rest.slice(0, len)];
            if (kana && rest.length >= len) { push(len, kana); matched = true; break; }
        }
        if (!matched) push(1, text[i]); // unknown char stays as-is
    }
    return out;
};

/** True when the word is plain romaji that should be shown as kana. */
export const isRomajiWord = (text: string): boolean => /^[a-zA-Z'-]+$/.test(text);

export const romajiToKana = (text: string): string => segmentRomaji(text).map((s) => s.kana).join("");
