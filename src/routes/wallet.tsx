import { createFileRoute } from "@tanstack/react-router";
import { WalletConnectionGate } from "@/components/game/WalletConnectionGate";

function WalletRouteView() {
  const { promo } = Route.useSearch();
  return <WalletConnectionGate promo={promo} />;
}

export const Route = createFileRoute("/wallet")({
  head: () => ({ meta: [
    { title: "Cofre do Multiverso — Idle Multiverse" },
    { name: "description", content: "Consulte seu patrimônio, conecte sua carteira TON e acompanhe transações reais de gemas." },
    { property: "og:title", content: "Cofre do Multiverso — Idle Multiverse" },
    { property: "og:description", content: "Seu patrimônio e suas transações TON no Idle Multiverse." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): { promo?: string } => (typeof s["promo"] === "string" && /^[a-z0-9-]{2,40}$/.test(s["promo"]) ? { promo: s["promo"] } : {}),
  component: WalletRouteView,
});
