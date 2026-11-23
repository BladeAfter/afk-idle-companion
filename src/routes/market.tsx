import { createFileRoute } from "@tanstack/react-router";
import { MarketScreen } from "@/components/game/MarketScreen";

export const Route = createFileRoute("/market")({
  head: () => ({
    meta: [
      { title: "Mercado Real — Aetherfall Idle RPG" },
      { name: "description", content: "Compre pacotes de ouro e energia no Mercado Real de Aetherfall." },
      { property: "og:title", content: "Mercado Real — Aetherfall Idle RPG" },
      { property: "og:description", content: "Compre pacotes de ouro e energia no Mercado Real de Aetherfall." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MarketScreen,
});
