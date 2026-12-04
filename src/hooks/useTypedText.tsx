import { recordBigramInput } from "@/store/bigramAnalytics";
import { KEYBOARD_TEXT_KEYS } from "@/constants/keyboard";
import { KBSTATE, KBTYPINGSTATE } from "@/constants/keyboardState";
import { $kbSentence, $kbState, $kbTypedText, $kbTypingState, $runChallenge, $strictFailure } from "@/store/keyboard";
import { useStore } from "@nanostores/react";
import { useEffect, useRef, useState } from "react";
import { evaluateStrictEdit, isStrict } from "@/lib/strictPractice";

const useTypedText = ({ focusKeyboard }: { focusKeyboard: () => void }) => {
    const kbState = useStore($kbState);
    const isFocused = kbState === KBSTATE.FOCUSSED;
    const storeTypedText = useStore($kbTypedText);
    const kbTypingState = useStore($kbTypingState);
    const kbSentence = useStore($kbSentence);

    // Use refs to avoid recreating the event listener
    const isFocusedRef = useRef(isFocused);
    const kbTypingStateRef = useRef(kbTypingState);
    const kbSentenceRef = useRef(kbSentence);

    const lastTypedWordRef = useRef<string>("");
    const lastSentenceWordsRef = useRef<string>("");

    // Buffer for batching updates
    const textBufferRef = useRef<string>("");
    const isUpdateScheduledRef = useRef(false);
    const attempts = useRef({ attempted: 0, errors: 0 });
    const composing = useRef(false);
    const [composition, setComposition] = useState<string | null>(null);
    useEffect(() => $kbTypingState.subscribe(state => {
        if (state === KBTYPINGSTATE.IDLE) {
            attempts.current = { attempted: 0, errors: 0 };
            textBufferRef.current = "";
            composing.current = false;
            setComposition(null);
        }
    }), []);

    // Keep refs in sync with current values
    useEffect(() => {
        isFocusedRef.current = isFocused;
    }, [isFocused]);

    useEffect(() => {
        kbTypingStateRef.current = kbTypingState;
    }, [kbTypingState]);
    
    // Sync buffer with store text
    useEffect(() => {
        textBufferRef.current = storeTypedText;
        const typedWords = storeTypedText.trim().split(/\s+/);
        lastTypedWordRef.current = typedWords[typedWords.length - 1] || "";
        const sentenceWords = kbSentenceRef.current.trim().split(/\s+/);
        lastSentenceWordsRef.current = sentenceWords[typedWords.length - 1] || "";
    }, [storeTypedText]);

    useEffect(() => {
        kbSentenceRef.current = kbSentence;
    }, [kbSentence]);

    //  Focus on text key press
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (kbTypingStateRef.current === KBTYPINGSTATE.COMPLETED) return;
            // Space/Enter on practice links and buttons must keep their native action.
            const target = event.target;
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
                (target instanceof HTMLElement && target.id !== "kb-hidden-input" &&
                    target.closest("a, button, input, textarea, select, summary, [contenteditable=true], [role=button]"))) return;
            // if not focussed then make it focussed
            if (!isFocusedRef.current && KEYBOARD_TEXT_KEYS.includes(event.key)) {
                focusKeyboard();
                return;
            }

        }

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        }
    }, [focusKeyboard]);

    const applyInput = (value: string, input: InputEvent) => {
        if (!isFocusedRef.current) {
            focusKeyboard();
            return;
        }

        if ($kbTypingState.get() === KBTYPINGSTATE.COMPLETED) {
            return;
        }

        let newValue = value.trimStart();
        
        // Prevent adding multiple consecutive spaces
        newValue = newValue.replace(/  +/g, ' ');
        
        // Check word length limit
        const typedWords = newValue.trim().split(/\s+/);
        const lastTypedWord = typedWords[typedWords.length - 1] || "";
        const sentenceWords = kbSentenceRef.current.trim().split(/\s+/);
        const lastSentenceWord = sentenceWords[typedWords.length - 1] || "";

        // if it is last word being typed, then don't allow spaces at the end
        if (typedWords.length === sentenceWords.length && newValue.endsWith(' ')) {
            newValue = newValue.slice(0, -1);
        }
        
        if (lastTypedWord.length - lastSentenceWord.length >= 10) {
            // Don't allow more than 10 incorrect letters
            return;
        }
        
        const challenge = $runChallenge.get();
        if (isStrict(challenge)) {
            const evaluation = evaluateStrictEdit(challenge, textBufferRef.current, newValue, kbSentenceRef.current, attempts.current.attempted, attempts.current.errors);
            if (evaluation.blocked) return;
            attempts.current = evaluation;
            if (evaluation.failure) {
                $strictFailure.set({ reason: evaluation.failure, accuracy: Math.round(100 * (evaluation.attempted - evaluation.errors) / evaluation.attempted), errors: evaluation.errors });
                $kbTypingState.set(KBTYPINGSTATE.COMPLETED);
                return;
            }
        }

        // Measure each native input before multiple events can share one render frame.
        recordBigramInput(textBufferRef.current, newValue, kbSentenceRef.current,
            input.timeStamp, input.inputType, input.isComposing);

        // Update buffer and schedule flush
        textBufferRef.current = newValue;
        if (isStrict(challenge)) {
            $kbTypedText.set(newValue);
            return;
        }
        if (!isUpdateScheduledRef.current) {
            isUpdateScheduledRef.current = true;
            requestAnimationFrame(() => {
                if (textBufferRef.current !== $kbTypedText.get()) {
                    $kbTypedText.set(textBufferRef.current);
                }
                isUpdateScheduledRef.current = false;
            });
        }
    };

    // Only strict runs wait for a committed composition, so IME candidates are not judged as mistakes.
    // Normal runs keep per-character input (Android keyboards compose Latin words too).
    const buffersComposition = () => isStrict($runChallenge.get());
    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const input = event.nativeEvent as InputEvent;
        if (buffersComposition() && (composing.current || input.isComposing)) { setComposition(event.currentTarget.value); return; }
        setComposition(null);
        applyInput(event.currentTarget.value, input);
    };
    const handleCompositionStart = () => { if (buffersComposition()) composing.current = true; };
    const handleCompositionEnd = (event: React.CompositionEvent<HTMLInputElement>) => {
        if (!composing.current) return;
        composing.current = false;
        setComposition(null);
        applyInput(event.currentTarget.value, event.nativeEvent as unknown as InputEvent);
    };
    return { typedText: storeTypedText, inputValue: composition ?? storeTypedText, handleInputChange, handleCompositionStart, handleCompositionEnd };
}

export default useTypedText;
