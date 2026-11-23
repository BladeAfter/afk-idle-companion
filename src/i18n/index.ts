import { useSyncExternalStore } from "react";
import ptBR from "./messages/pt-BR";

/** The 10 supported locales; fa-IR and ar-SA render right-to-left. */
export const LOCALES = [
  { code: "pt-BR", name: "Português" }, { code: "en-US", name: "English" }, { code: "es-ES", name: "Español" },
  { code: "fr-FR", name: "Français" }, { code: "de-DE", name: "Deutsch" }, { code: "ru-RU", name: "Русский" },
  { code: "tr-TR", name: "Türkçe" }, { code: "fa-IR", name: "فارسی" }, { code: "ar-SA", name: "العربية" },
  { code: "id-ID", name: "Bahasa Indonesia" },
] as const;
export type Locale = (typeof LOCALES)[number]["code"];
export const RTL: ReadonlySet<Locale> = new Set(["fa-IR", "ar-SA"]);
const KEY = "game.locale";
type Dict = Record<string, string>;
const loaders = import.meta.glob<{ default: Dict }>("./messages/*.ts");

let locale: Locale = "pt-BR";
const cache: Partial<Record<Locale, Dict>> = { "pt-BR": ptBR };
let fallbackEn: Dict | undefined;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

async function load(code: Locale): Promise<Dict> {
  const hit = cache[code];
  if (hit) return hit;
  const mod = await loaders[`./messages/${code}.ts`]!();
  return (cache[code] = mod.default);
}

/** Maps a raw device/Telegram language tag to a supported locale, else English. */
export function matchLocale(tag: string | undefined | null): Locale {
  if (!tag) return "en-US";
  const lower = tag.toLowerCase();
  const hit = LOCALES.find((l) => l.code.toLowerCase() === lower) ?? LOCALES.find((l) => l.code.slice(0, 2) === lower.slice(0, 2));
  return hit ? hit.code : "en-US";
}

export async function setLocale(code: Locale, manual = true) {
  const dict = await load(code);
  fallbackEn ??= await load("en-US");
  void dict;
  locale = code;
  if (manual) localStorage.setItem(KEY, code);
  document.documentElement.lang = code;
  document.documentElement.dir = RTL.has(code) ? "rtl" : "ltr";
  emit();
}

/** Call once after hydration: manual choice > Telegram language > browser > English. */
export function initLocale() {
  const saved = localStorage.getItem(KEY) as Locale | null;
  if (saved && LOCALES.some((l) => l.code === saved)) return void setLocale(saved, false);
  const tg = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { language_code?: string } } } } }).Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
  void setLocale(matchLocale(tg ?? navigator.language), false);
}

export function translate(code: Locale, key: string, vars?: Record<string, string | number>): string {
  let s = cache[code]?.[key] ?? fallbackEn?.[key] ?? ptBR[key];
  if (s === undefined) { console.warn(`[i18n] missing key ${key} (${code})`); return ""; }
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? fmtNum(code, vars[k]!) : `{${k}}`));
  return s;
}
const fmtNum = (code: Locale, v: string | number) => (typeof v === "number" ? new Intl.NumberFormat(code).format(v) : v);

export function useI18n() {
  const code = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => locale, () => "pt-BR" as Locale);
  return {
    locale: code,
    t: (key: string, vars?: Record<string, string | number>) => translate(code, key, vars),
    n: (v: number) => new Intl.NumberFormat(code).format(v),
  };
}
