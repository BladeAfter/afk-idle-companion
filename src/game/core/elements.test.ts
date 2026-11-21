import { describe, expect, it } from "vitest";
import { elementMultiplier, toElement } from "./elements";
describe("elements", () => {
  it("fire beats ice by +25%", () => expect(elementMultiplier("fire", "ice").mult).toBe(1.25));
  it("ice attacking fire is resisted -20%", () => expect(elementMultiplier("ice", "fire").mult).toBe(0.8));
  it("light and dark both deal +25% to each other", () => {
    expect(elementMultiplier("light", "dark").mult).toBe(1.25);
    expect(elementMultiplier("dark", "light").mult).toBe(1.25);
  });
  it("neutral pair is normal damage", () => expect(elementMultiplier("fire", "dark").mult).toBe(1));
  it("maps hero magic to elements", () => { expect(toElement("Water")).toBe("ice"); expect(toElement("Anti-Magic")).toBe("dark"); });
});
