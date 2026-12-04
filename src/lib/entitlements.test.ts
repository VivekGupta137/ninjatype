import { expect, test } from "bun:test";
import { accessFor } from "./entitlements";

test("accessFor maps account state to gate behaviour", () => {
    expect(accessFor({ status: "loading" })).toBe("loading");
    expect(accessFor({ status: "error" })).toBe("error");
    expect(accessFor({ status: "out" })).toBe("out");
    expect(accessFor({ status: "in", user: { emailVerified: false } })).toBe("unverified");
    expect(accessFor({ status: "in", user: { emailVerified: true } })).toBe("ok");
});
