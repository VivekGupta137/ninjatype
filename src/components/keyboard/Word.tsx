import { memo } from "react";
import Letter, { LetterState } from "./Letter";
import { hasArabicScript } from "@/lib/arabicScript";
import { isRomajiWord, segmentRomaji } from "@/lib/romajiKana";

const KanaWord = ({ text, typed, isActive, ghostTypedChars }: { text: string, typed: string, isActive: boolean, ghostTypedChars: number }) => {
    const segments = segmentRomaji(text);
    const extra = typed.slice(text.length).split("");
    const units = segments.map((seg, index) => {
        const typedPart = typed.slice(seg.start, seg.end);
        let state: LetterState;
        if (typed.length === 0 || (isActive && typed.length <= seg.start)) state = LetterState.NotVisited;
        else if (!isActive && typed.length <= seg.start) state = LetterState.Untyped;
        else if (typedPart.length < seg.romaji.length) state = isActive ? LetterState.NotVisited : LetterState.Untyped;
        else state = typedPart.toLowerCase() === seg.romaji.toLowerCase() ? LetterState.Correct : LetterState.Incorrect;
        const showPipe = isActive && typed.length >= seg.start && typed.length < seg.end;
        return (<div className="letter letter--kana" key={index} data-state={state} data-ghost-typed={seg.start < ghostTypedChars || undefined}>
            {showPipe && <div className="blink pipe"></div>}
            <span className="kana-char">{seg.kana}</span>
            <span className="kana-romaji">{seg.romaji.split("").map((c, k) => {
                const t = typedPart[k];
                const s = t === undefined ? undefined : t.toLowerCase() === c.toLowerCase() ? "ok" : "bad";
                return <span key={k} data-s={s}>{c}</span>;
            })}</span>
        </div>);
    });
    const extraTags = [...extra, "\u00A0"].map((char, index) => (
        <Letter state={char === "\u00A0" ? LetterState.Correct : LetterState.ExtraTyped} key={`x${index}`} char={char} ghostTyped={false}
            showPipe={isActive && index === typed.length - text.length} />
    ));
    return <div className="word word--kana">{units}{extraTags}</div>;
};

const Word = memo(({ text, typed, isActive, ghostTypedChars = 0, kana = false }: { text: string, typed: string, isActive: boolean, ghostTypedChars?: number, kana?: boolean }) => {
    if (kana && isRomajiWord(text)) {
        return <KanaWord text={text} typed={typed} isActive={isActive} ghostTypedChars={ghostTypedChars} />;
    }
    const joined = hasArabicScript(text);
    let letters = text.split('');
    let typedLetters = typed.split('');
    const extraTypedLetters = typedLetters.slice(letters.length);
    const spaceChar = "\u00A0"; // non-breaking space
    extraTypedLetters.push(spaceChar);

    const tags = [];
    const letterTags = letters.map((char, index) => {
        let characterState: LetterState = LetterState.NotVisited;

        if((isActive && typedLetters[index] === undefined) || typedLetters.length === 0){
            // if typedLetters is empty this means the word is not yet visited
            // if the word is active and the typed letters are not defined, it means the letter is not visited
            characterState = LetterState.NotVisited;
        }
        else if (!isActive && index >= typedLetters.length) {
            // if the user skipped to the next word, mark all untyped letters as untyped
            characterState = LetterState.Untyped;
        }
        else if (typedLetters[index] === char) {
            // if the typed letter matches
            characterState = LetterState.Correct;
        }
        else if (typedLetters[index] !== char) {
            // if the typed letter does not match
            characterState = LetterState.Incorrect;
        }
        
        
        return <Letter state={characterState} key={index} char={char} ghostTyped={index < ghostTypedChars} showPipe={index === typed.length && isActive} joined={joined} />
    });

    const extraLetterTags = extraTypedLetters.map((char, index) => (
        <Letter state={char === spaceChar ? LetterState.Correct: LetterState.ExtraTyped} key={letters.length + index} char={char} ghostTyped={char === spaceChar && ghostTypedChars > text.length} showPipe={index === (typed.length - text.length) && isActive} joined={joined} />
    ));

    tags.push(...letterTags);
    tags.push(...extraLetterTags);

    return (<div className={"word"}>
        {tags}
    </div>);
});

Word.displayName = 'Word';

export default Word;