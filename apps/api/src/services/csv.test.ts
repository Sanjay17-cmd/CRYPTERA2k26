import { describe, expect, it } from "vitest";
import { neutralizeCsvFormula } from "./csv";

describe("CSV formula injection", () => {
  it("neutralizes values beginning with formula characters", () => {
    expect(neutralizeCsvFormula("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
  });

  it("preserves ordinary values", () => {
    expect(neutralizeCsvFormula("Cryptera Participant")).toBe("\"Cryptera Participant\"");
  });
});
