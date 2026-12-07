import { createFileRoute } from "@tanstack/react-router";
import { botCall, webhookSecret } from "@/lib/promo.server";

type Update = {
  pre_checkout_query?: { id: string; from: { id: number }; currency: string; total_amount: number; invoice_payload: string };
  message?: { from?: { id: number }; successful_payment?: { currency: string; total_amount: number; invoice_payload: string; telegram_payment_charge_id: string } };
};
const UUID = /^[0-9a-f-]{36}$/;

/** Telegram bot webhook: verified by the secret token header; delivers Stars purchases atomically. */
export const Route = createFileRoute("/api/public/telegram-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = process.env["TELEGRAM_BOT_TOKEN"];
        if (!token || request.headers.get("x-telegram-bot-api-secret-token") !== (await webhookSecret(token))) return new Response("forbidden", { status: 403 });
        const update = (await request.json().catch(() => ({}))) as Update;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const q = update.pre_checkout_query;
        if (q) {
          let ok = false;
          if (q.currency === "XTR" && UUID.test(q.invoice_payload)) {
            const { data } = await supabaseAdmin.rpc("promo_pack_precheck", { p_order: q.invoice_payload, p_telegram_id: q.from.id, p_stars: q.total_amount });
            ok = data === true;
          }
          await botCall(token, "answerPreCheckoutQuery", ok ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: "Offer unavailable" });
          return new Response("ok");
        }
        const pay = update.message?.successful_payment;
        if (pay && update.message?.from && pay.currency === "XTR" && UUID.test(pay.invoice_payload)) {
          const { data, error } = await supabaseAdmin.rpc("promo_pack_deliver", { p_order: pay.invoice_payload, p_telegram_id: update.message.from.id, p_stars: pay.total_amount, p_charge: pay.telegram_payment_charge_id });
          if (error) { console.error("promo deliver", error.message); return new Response("retry", { status: 500 }); }
          if (data === "refund_needed") await botCall(token, "refundStarPayment", { user_id: update.message.from.id, telegram_payment_charge_id: pay.telegram_payment_charge_id }).catch(() => undefined);
        }
        return new Response("ok");
      },
    },
  },
});
