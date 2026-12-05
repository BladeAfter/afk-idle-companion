import { createFileRoute } from "@tanstack/react-router";
import { WalletScreen } from "@/components/game/WalletScreen";
export const Route = createFileRoute("/wallet")({
  head: () => ({ meta: [
    { title: "Wallet TON — Idle Multiverse" },
    { name: "description", content: "Consulte sua carteira TON e o histórico de transações de gemas." },
    { property: "og:title", content: "Wallet TON — Idle Multiverse" },
    { property: "og:description", content: "Sua carteira TON e transações de gemas no Idle Multiverse." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: WalletScreen,
});
