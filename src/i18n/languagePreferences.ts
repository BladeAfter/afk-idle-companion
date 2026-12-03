import { setLocale } from "./index";
import { languagePreference, type Locale, type LanguagePreference } from "./locales";
import { setLanguagePreference } from "@/game/core/store";

/** The authenticated server copy wins; legacy game.locale is only a fast display cache. */
export async function applyLanguagePreference(value: unknown) {
  const preference = languagePreference(value);
  setLanguagePreference(preference);
  if (preference) await setLocale(preference.preferred_language);
}
export async function confirmLanguage(locale: Locale): Promise<LanguagePreference> {
  const initData = window.Telegram?.WebApp?.initData;
  const preference = initData
    ? await (await import("@/lib/language.functions")).saveLanguage({ data: { initData, locale } })
    : {
        preferred_language: locale,
        language_selected: true as const,
        language_updated_at: new Date().toISOString(),
      };
  await applyLanguagePreference(preference);
  return preference;
}
