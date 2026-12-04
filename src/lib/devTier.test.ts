import { expect, test } from "bun:test";
import { devTier } from "./devTier";

test("devTier is inert outside astro dev", () => {
    expect(devTier()).toBeNull();
});
