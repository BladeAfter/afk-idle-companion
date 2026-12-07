import { createFileRoute } from "@tanstack/react-router";
import { WalletConnectionGate } from "@/components/game/WalletConnectionGate";

function WalletRouteView() {
  return <WalletConnectionGate />;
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
  component: WalletRouteView,
});
