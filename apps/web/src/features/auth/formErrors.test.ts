import { describe, expect, it } from "vitest";
import { safeRedirectTarget } from "./formErrors";

describe("safeRedirectTarget", () => {
  it("follows in-app paths", () => {
    expect(safeRedirectTarget("/profile")).toBe("/profile");
  });
  it.each(["https://evil.example", "//evil.example", "profile", undefined, 42, null])(
    "falls back to / for %s",
    (value) => {
      expect(safeRedirectTarget(value)).toBe("/");
    },
  );
});
