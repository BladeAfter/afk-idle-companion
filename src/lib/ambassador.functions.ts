import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { checkAmbassadorName } from "./ambassador-name.server";
import { clientGameSnapshot } from "./economy-policy";

export const ambassadorMission = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: z.string().min(1).max(4096), action: z.enum(["verify", "claim"]) }).parse(input))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) return { status: "unavailable" as const, stateJson: "", credited: false };
    const user = await verifyInitData(data.initData, token);
    if (!user) return { status: "unauthenticated" as const, stateJson: "", credited: false };
    const nameStatus = await checkAmbassadorName(token, user.id);
    if (nameStatus !== "eligible") return { status: nameStatus, stateJson: "", credited: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.action === "verify") {
      const { data: rows, error } = await supabaseAdmin.from("ambassador_claims").select("day").eq("telegram_id", user.id).eq("day", new Date().toISOString().slice(0, 10)).limit(1);
      if (error) return { status: "unavailable" as const, stateJson: "", credited: false };
      return { status: rows?.length ? "claimed" as const : "eligible" as const, stateJson: "", credited: false };
    }
    // The unique day constraint and row lock credit and record the reward in one transaction.
    const { data: result, error } = await supabaseAdmin.rpc("claim_ambassador_daily", { p_telegram_id: user.id });
    if (error || !result || typeof result !== "object" || Array.isArray(result)) return { status: "unavailable" as const, stateJson: "", credited: false };
    const record = result as Record<string, unknown>;
    const save = record["data"];
    if (!save || typeof save !== "object" || Array.isArray(save)) return { status: "unavailable" as const, stateJson: "", credited: false };
    return { status: "claimed" as const, credited: record["credited"] === true, stateJson: JSON.stringify(clientGameSnapshot(save as Record<string, unknown>)) };
  });