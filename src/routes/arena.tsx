import { createFileRoute } from "@tanstack/react-router";
import { ArenaScreen } from "@/components/game/ArenaScreen";

export const Route = createFileRoute("/arena")({
  head: () => ({
    meta: [
      { title: "Arena PvP — Aetherfall Idle RPG" },
      { name: "description", content: "Desafie defesas de jogadores reais, salve sua equipe e suba no ranking da Arena." },
      { property: "og:title", content: "Arena PvP — Aetherfall Idle RPG" },
      { property: "og:description", content: "Desafie defesas de jogadores reais, salve sua equipe e suba no ranking da Arena." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ArenaScreen,
});
