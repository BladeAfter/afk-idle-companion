import { describe, expect, it } from "vitest";
import { LOCALES, matchLocale } from "./index";

const mods = import.meta.glob<{ default: Record<string, string> }>("./messages/*.ts", { eager: true });
const dict = (c: string) => mods[`./messages/${c}.ts`]!.default;
const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

describe("i18n", () => {
  it("has all 10 languages", () => expect(LOCALES.length).toBe(10));
  for (const { code } of LOCALES) {
    it(`${code} has every key, none empty, same variables`, () => {
      const base = dict("pt-BR"), d = dict(code);
      for (const k of Object.keys(base)) {
        expect(d[k], `${code}:${k}`).toBeTruthy();
        expect(vars(d[k]!), `${code}:${k}`).toBe(vars(base[k]!));
      }
    });
  }
  it("unknown languages fall back to English", () => { expect(matchLocale("ja")).toBe("en-US"); expect(matchLocale("ru")).toBe("ru-RU"); });
});
