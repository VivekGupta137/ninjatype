import { expect, test } from "bun:test";
import { FEATURES, accessFor, entitlementFor, materialLimit } from "./entitlements";

test("accessFor maps account state to gate behaviour", () => {
    expect(accessFor({ status: "loading" })).toBe("loading");
    expect(accessFor({ status: "error" })).toBe("error");
    expect(accessFor({ status: "out" })).toBe("out");
    expect(accessFor({ status: "in", user: { emailVerified: false } })).toBe("unverified");
    expect(accessFor({ status: "in", user: { emailVerified: true } })).toBe("ok");
});

test("Pro gates lock non-Pro accounts, stay inert when switched off, and never flash for pending accounts", () => {
    expect(entitlementFor("historyExport", { status: "out" }).locked).toBe(FEATURES.historyExport.enabled);
    expect(entitlementFor("historyExport", { status: "out" }, false, false).locked).toBe(false);
    expect(entitlementFor("historyExport", { status: "out" }, true, true).locked).toBe(true);
    expect(entitlementFor("historyExport", { status: "in", pro: true }, false, true).locked).toBe(false);
    for (const status of ["loading", "error"] as const) {
        expect(entitlementFor("historyExport", { status }, true, true)).toMatchObject({ pending: true, pro: true, locked: false });
    }
});

test("material capacity distinguishes rollback, Free and Pro", () => {
    expect(materialLimit(false, false)).toBe(20);
    expect(materialLimit(true, false)).toBe(20);
    expect(materialLimit(false, true)).toBe(3);
    expect(materialLimit(true, true)).toBe(500);
});
