import { expect, it } from "vite-plus/test";

import { initialsFromName } from "../initials";

it("uses the first two words of a long actor name", () => {
  expect(initialsFromName("Alexandria Chen-Whitmore, Platform Reliability")).toBe("AC");
});

it("falls back to the first two letters of a single word", () => {
  expect(initialsFromName("Triage")).toBe("TR");
});
