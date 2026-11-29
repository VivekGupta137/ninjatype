const Letter = ({ char, showPipe, state, ghostTyped = false, joined = false }: { char: string, showPipe: boolean, state: LetterState, ghostTyped?: boolean, joined?: boolean }) => {
    if (joined) {
        // Arabic: plain inline elements keep one text run per word, so letters still join.
        return (<span className={"letter letter--joined"} data-state={state} data-ghost-typed={ghostTyped || undefined}>
            {showPipe && <span className={"blink pipe"} ></span>}
            <span >{char}</span>
        </span>);
    }

    return (<div className={"letter"} data-state={state} data-ghost-typed={ghostTyped || undefined}>
        {showPipe && <div className={"blink pipe"} ></div>}
        <span >{char}</span>
    </div>);
}

export default Letter;

export enum LetterState {
    Correct,
    Incorrect,
    Untyped,
    ExtraTyped,
    NotVisited
}