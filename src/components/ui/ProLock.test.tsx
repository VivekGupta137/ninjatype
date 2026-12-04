import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ProLockPreview } from "./ProLock";

test("locked previews present separate example copy and an accessible upgrade link", () => {
    const html = renderToStaticMarkup(<ProLockPreview feature="advancedStats" title="Review your key timings" preview={<button>Example timing</button>} />);
    expect(html).toContain('inert="" aria-hidden="true"');
    expect(html).toContain("Example · Included with Pro");
    expect(html).toContain("Review your key timings");
    expect(html).toContain('href="/pro/"');
});
