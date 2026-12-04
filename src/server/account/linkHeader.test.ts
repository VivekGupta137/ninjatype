import { expect, test } from "bun:test";
import { signLink, verifyLink } from "./linkHeader";

const SECRET = "s3cret";
test("round-trips an account id", async () => {
    const header = await signLink("user_1", SECRET, 1000);
    expect(await verifyLink(header, SECRET, 1500)).toBe("user_1");
});
test("rejects forged, expired, missing and wrong-secret headers", async () => {
    const header = await signLink("user_1", SECRET, 1000);
    expect(await verifyLink(header.replace("user_1", "user_2"), SECRET, 1500)).toBeNull();
    expect(await verifyLink(header, SECRET, 1000 + 61_000)).toBeNull();
    expect(await verifyLink(header, "other", 1500)).toBeNull();
    expect(await verifyLink(null, SECRET)).toBeNull();
    expect(await verifyLink(header, undefined, 1500)).toBeNull();
    expect(await verifyLink("a.b", SECRET)).toBeNull();
});
