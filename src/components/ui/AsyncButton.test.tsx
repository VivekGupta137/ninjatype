import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import AsyncButton from "./AsyncButton";

test("idle async buttons render the label, a keycap and an empty live region", () => {
    const html = renderToStaticMarkup(<AsyncButton onAction={async () => {}} successMessage="Saved" errorMessage="Failed">Save</AsyncButton>);
    expect(html).toContain("Save");
    expect(html).toContain("async-btn");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("Saved");
});
