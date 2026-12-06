import { createFileRoute } from "@tanstack/react-router";
import { VipScreen } from "@/components/game/VipScreen";

export const Route = createFileRoute("/vip")({
  head: () => ({
    meta: [
      { title: "Privilégios VIP — Idle Multiverse" },
      { name: "description", content: "Desbloqueie benefícios permanentes do VIP 1 ao VIP 15, acompanhe sua EXP VIP e resgate presentes exclusivos em Idle Multiverse." },
      { property: "og:title", content: "Privilégios VIP — Idle Multiverse" },
      { property: "og:description", content: "Desbloqueie benefícios permanentes do VIP 1 ao VIP 15 e resgate presentes exclusivos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VipScreen,
});