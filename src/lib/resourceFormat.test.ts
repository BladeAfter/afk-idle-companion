import { describe, expect, it } from "vitest";
import { resourceBalance } from "./resourceFormat";

describe("home resource abbreviations", () => {
  it("keeps K for thousands", () => expect(resourceBalance(352500)).toBe("352.5K"));
  it("keeps M for millions", () => expect(resourceBalance(12800000)).toBe("12.8M"));
  it("keeps B for billions", () => expect(resourceBalance(2500000000)).toBe("2.5B"));
  it("uses T for trillions", () => expect(resourceBalance(3200000000000)).toBe("3.2T"));
});