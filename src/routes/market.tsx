import { createFileRoute } from "@tanstack/react-router";
import { MarketScreen } from "@/components/game/MarketScreen";

export const Route = createFileRoute("/market")({
  head: () => ({
    meta: [
      { title: "Mercado Real — Idle Multiverse" },
      { name: "description", content: "Compre pacotes de ouro e energia no Mercado Real de Idle Multiverse." },
      { property: "og:title", content: "Mercado Real — Idle Multiverse" },
      { property: "og:description", content: "Compre pacotes de ouro e energia no Mercado Real de Idle Multiverse." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MarketScreen,
});
