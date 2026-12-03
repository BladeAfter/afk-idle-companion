import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isLocale, type LanguagePreference } from "@/i18n/locales";

/** Existing authenticated save JSON; no new table, migration, client key or schema. */
export const saveLanguage = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ initData: z.string().min(1).max(4096), locale: z.string().refine(isLocale) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { verifyInitData } = await import("./telegram.server");
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram not configured");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Invalid Telegram session");
    if (!isLocale(data.locale)) throw new Error("Invalid language");
    const preference: LanguagePreference = {
      preferred_language: data.locale,
      language_selected: true,
      language_updated_at: new Date().toISOString(),
    };
    const { updateGameSaveJson } = await import("./game-save-json.server");
    await updateGameSaveJson(user.id, (current) => ({
      ...current,
      languagePreference: preference,
    }));
    return preference;
  });
