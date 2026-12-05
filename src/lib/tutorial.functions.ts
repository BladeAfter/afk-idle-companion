import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData, displayName } from "./telegram.server";
import { applyTutorialIntent, TUTORIAL_MODES } from "@/game/core/tutorial";
import { clientGameSnapshot } from "./economy-policy";

export const tutorialAction = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: z.string().min(1).max(4096), intent: z.enum(["continue", "pause", "resume", "context", "starter"]), mode: z.enum(TUTORIAL_MODES).optional() }).parse(input))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram not configured");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Invalid Telegram session");
    // The random sequence is server-generated once, reused if a CAS retry is necessary.
    const entropy = crypto.getRandomValues(new Uint32Array(10));
    const { updateGameSaveJson } = await import("./game-save-json.server");
    const saved = await updateGameSaveJson(user.id, current => {
      let index = 0;
      return applyTutorialIntent(current, data.intent, data.mode, Date.now(), () => (entropy[index++] ?? 0) / 4294967296);
    }, displayName(user));
    return { stateJson: JSON.stringify(clientGameSnapshot(saved)) };
  });