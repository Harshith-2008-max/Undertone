import { describe, expect, it } from "vitest";
import { instantChecks, readTimeSeconds } from "./instant-checks";
const get = (m: string, id: string) => instantChecks(m).find((c) => c.id === id)?.ok;
describe("instant checks", () => {
  it("flags all caps", () => expect(get("I SAID NO", "caps")).toBe(false));
  it("allows up to two exclamation marks", () => { expect(get("hi!!", "bang")).toBe(true); expect(get("hi!!!", "bang")).toBe(false); });
  it("detects greeting", () => expect(get("Hey there", "greet")).toBe(true));
  it("flags lol", () => expect(get("sorry lol", "lol")).toBe(false));
  it("read time", () => expect(readTimeSeconds("")).toBe(0));
});
import { scoreTier, streakDays } from "./instant-checks";
describe("new checks", () => {
  it("flags you always", () => expect(get("you always do this", "absolute")).toBe(false));
  it("flags ellipsis", () => expect(get("ok...", "ellipsis")).toBe(false));
  it("tiers", () => { expect(scoreTier(90)).toBe("Lands beautifully"); expect(scoreTier(30)).toBe("Disaster zone"); });
  it("streak", () => { const now = Date.now(); expect(streakDays([now, now - 864e5])).toBe(2); expect(streakDays([])).toBe(0); });
});
