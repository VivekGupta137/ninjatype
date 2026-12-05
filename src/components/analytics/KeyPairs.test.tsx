import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import KeyPairs from "./KeyPairs";

const totals = {
    rg: { attempts: 10, errors: 0, timed: 10, totalMs: 2860 },
    th: { attempts: 10, errors: 4, timed: 6, totalMs: 858 },
};

test("key pairs render ranked bars with the real values for screen readers before animating", () => {
    const html = renderToStaticMarkup(<KeyPairs totals={totals} locale="en" />);
    expect(html).toContain("Slowest pairs");
    expect(html).toContain("Most errors");
    // Bars scale against the slowest pair; the animated counter starts at 0 but the final value is in the HTML.
    expect(html).toContain("--kp-fill:1");
    expect(html).toContain("--kp-fill:0.5");
    expect(html).toContain('<span class="sr-only">286</span>');
    expect(html).toContain('<span class="sr-only">40</span>');
    expect(html).not.toContain("data-inview");
});

test("key pairs show the empty message without enough samples", () => {
    const html = renderToStaticMarkup(<KeyPairs totals={{ ab: { attempts: 1, errors: 0, timed: 1, totalMs: 100 } }} locale="en" />);
    expect(html).toContain("Keep practising");
});
