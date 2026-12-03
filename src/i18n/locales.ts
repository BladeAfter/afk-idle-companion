export const LOCALES = [
  { code: "en-US", name: "English", short: "EN", flag: "us" },
  { code: "pt-BR", name: "Português", short: "PT-BR", flag: "br" },
  { code: "es-ES", name: "Español", short: "ES", flag: "es" },
  { code: "ru-RU", name: "Русский", short: "RU", flag: "ru" },
  { code: "tr-TR", name: "Türkçe", short: "TR", flag: "tr" },
  { code: "fa-IR", name: "فارسی", short: "FA", flag: "ir" },
  { code: "de-DE", name: "Deutsch", short: "DE", flag: "de" },
  { code: "fr-FR", name: "Français", short: "FR", flag: "fr" },
  { code: "id-ID", name: "Bahasa Indonesia", short: "ID", flag: "id" },
  { code: "ar-SA", name: "العربية", short: "AR", flag: "sa" },
] as const;
export type Locale = (typeof LOCALES)[number]["code"];
export const RTL: ReadonlySet<Locale> = new Set(["fa-IR", "ar-SA"]);
export const isLocale = (code: unknown): code is Locale => LOCALES.some((l) => l.code === code);
export type LanguagePreference = {
  preferred_language: Locale;
  language_selected: true;
  language_updated_at: string;
};
export function languagePreference(value: unknown): LanguagePreference | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  return isLocale(p["preferred_language"]) &&
    p["language_selected"] === true &&
    typeof p["language_updated_at"] === "string" &&
    Number.isFinite(Date.parse(p["language_updated_at"]))
    ? (p as LanguagePreference)
    : null;
}
