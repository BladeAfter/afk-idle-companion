import { createFileRoute } from "@tanstack/react-router";
import { TowerScreen } from "@/components/game/TowerScreen";

export const Route = createFileRoute("/tower")({
  head: () => ({
    meta: [
      { title: "Torre dos Desafios — Aetherfall Idle RPG" },
      { name: "description", content: "Suba os andares da Torre dos Desafios, enfrente inimigos cada vez mais fortes e ganhe recompensas." },
      { property: "og:title", content: "Torre dos Desafios — Aetherfall Idle RPG" },
      { property: "og:description", content: "Suba os andares da Torre dos Desafios, enfrente inimigos cada vez mais fortes e ganhe recompensas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TowerScreen,
});
