---
# HackerNoon draft — "how I built" tech story for HackerNoon's readership
# Goal (plan/backlinks.md §2b): distribution/traffic/AI citations. HackerNoon links are UGC nofollow —
# don't spend time verifying rel; verify indexability + `site:` lookup after ~1 week, then add the §7 row.
# Suggested template: tech-stories ("How I Built"). Suggested tags: programming, web-development, productivity, javascript
# If the submission form offers a canonical URL, point it at the pillar post:
# https://www.ninjatype.com/blog/typing-analytics-explained/
title: "Your Typing Test Is Lying to You: Rebuilding Typing Metrics From the Text, Not the Keyboard"
---

**TL;DR** Most typing tests measure the events your operating system reports — and those events are fiction: autocorrected typos, skipped letters, mobile keyboards that deliver four letters in one batch. I rebuilt NinjaType's metrics the other way around: reconstruct what actually appeared in the text, then reason backward to the keystrokes. This is what changed, which traps it fixed, and the two numbers — Rhythm and burst-vs-sustained — that finally started telling the truth.

## Every typing test measures a fiction

The standard typing test works like this: listen for `keydown` events, check each one against the expected character, tick a counter. It feels rigorous. It's actually a measurement of what your *keyboard claims happened* — and keyboards lie constantly.

Autocorrect fixes a typo before the test ever sees it, and the test gives you credit for a word you didn't type. Spellcheck does the same at a distance. Dead keys and international layouts emit events that don't map cleanly to characters. Mobile keyboards batch letters together — one event, four characters, no timing information at all. And when you skip ahead and hit space early, most tests either crash your streak or pretend nothing happened.

The result is a number that flatters everyone. A flattering number is worse than no number: you can't improve against data you can't trust.

## Measure the text, then reconstruct the keystrokes

The fix in [NinjaType](https://www.ninjatype.com/) was to invert the pipeline. Instead of trusting events, the engine watches **what actually lands in the text box**, then reconstructs every keystroke from the difference between states.

That single inversion buys a surprising amount:

- **Autocorrect can't launder a typo.** If the character that arrived isn't the one expected, it's a mistake — whatever your OS thinks about it.
- **Skips are mistakes.** Press space before finishing a word, and the letters you skipped count as errors. Your accuracy reflects what a reader would actually receive, not what your fingers intended.
- **Backspace can't cheat twice.** It costs you time (it shows up as a slower gap before your next keystroke) but never invents phantom keystrokes — and correcting an error doesn't erase the error from the record. Otherwise, backspacing would hide exactly the keys a learner needs to see.

Reconstruction also makes measurement fair across input methods. Different keyboards and languages get measured the same way, because the measurement happens at the one place every input method converges: the text itself.

## Per-key timing: the four rules that matter

Once keystrokes are reconstructed, per-key latency seems trivial: time between presses. It isn't, and typing the naive version produced charts I simply didn't believe. Four rules fixed it:

1. **Latency is the interval before a correct character press** — measured against the intended key, not the received one. Mistakes are attributed to the key you *meant* to hit, because that's the movement that needs work.
2. **Pauses longer than five seconds are excluded.** You checked your phone. That's not a keyboard metric, and letting it in destroys the median for everyone who practices in short sprints.
3. **Zero-time batched inserts create no timing samples.** When a mobile keyboard delivers characters in one burst, there's no honest interval to record — so none is invented. Missing data stays missing instead of becoming fake speed.
4. **Corrections never erase metrics.** The backspace removes a character from the text, never from the statistics.

None of these rules is clever. All of them are the difference between a heatmap you'd act on and one you'd screenshot for fun.

## Median gap, not mean speed

The first honest number the results screen shows is a **Rhythm score from 0 to 100**, alongside your **median keystroke gap in milliseconds** — not the mean.

The mean is a terrible statistic for typing because it's hostage to a single lapse. One three-second freeze in an otherwise clean minute moves your mean gap enormously while telling you nothing about your typing. The median ignores the freeze entirely — and the freeze gets caught where it belongs: as a stall in the rhythm score, not as noise in a gap average.

Reading the Rhythm score is deliberately simple: **75+** is metronome territory, **50–74** surges and stalls, and **below 50** means long hesitations — not slow fingers — are eating the average. In practice, uneven rhythm is usually an error problem wearing a speed costume: the stalls happen exactly where you hesitate because a movement isn't automatic yet. So the coaching the screen gives for a low score is never "type faster." It's "type more evenly, at a speed where you never freeze."

## Burst vs. sustained: are you faster than you hold?

The second comparison is the one I wanted for years as a typist and never saw in any tool:

- **Burst** — your quickest ten keystrokes in a row.
- **Sustained** — your pace across the whole run.

A small gap means you've found your real speed. A large gap is the most actionable discovery in typing: **your fingers are faster than your habits.** The sprint you're capable of is not the pace you can hold — and the fix isn't grinding more speed, it's removing the pauses so the sustained number climbs toward the burst on its own.

This is also the metric that ends the "just type faster" plateau. Raw WPM is a scoreboard, and scoreboards don't coach. A gap number tells you *which direction* to push.

## What a typing app shouldn't do

Two deliberate omissions, because honesty cuts both ways:

- **No aggregate flattery.** The app never shows you a percentile against imaginary users, and the platform publishes no unverifiable "average WPM" claims dressed up as data. If a number can't be measured honestly, it doesn't ship.
- **No highlight reels.** Your best-ever run is stored, but the trend views on the [history page](https://www.ninjatype.com/history/) put every result side by side — speed, accuracy, and rhythm together — so a bad day reads as a data point instead of a verdict. One lucky personal best can't masquerade as progress.

Everything above runs client-side: metrics are computed as you type, history lives in your browser, and it's exportable any time. There's no account required to get the honest numbers — which is also why there's nothing to back up the numbers with. The measurement *is* the product.

## Try breaking it

The full engine is open source — [NinjaType on GitHub](https://github.com/VivekGupta137/ninjatype) — including the keystroke reconstruction and the metric guards described above. If you type on an unusual keyboard, a dead-key layout, or a phone, I genuinely want to know where the reconstruction gets your input wrong: that's the whole game, and the hard cases are the only interesting ones.

Take a test at [ninjatype.com](https://www.ninjatype.com/), then read what your Rhythm score says — and check it against the longer tour in [what your keystrokes reveal](https://www.ninjatype.com/blog/typing-analytics-explained/).

*Disclosure: I'm NinjaType's creator. This article was drafted with AI assistance using the project's documentation and source code.*
