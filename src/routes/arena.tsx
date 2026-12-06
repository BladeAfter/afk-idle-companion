import { createFileRoute } from "@tanstack/react-router";
import { ArenaScreen } from "@/components/game/ArenaScreen";

export const Route = createFileRoute("/arena")({
  head: () => ({
    meta: [
      { title: "Arena PvP — Idle Multiverse" },
      { name: "description", content: "Desafie defesas de jogadores reais, salve sua equipe e suba no ranking da Arena." },
      { property: "og:title", content: "Arena PvP — Idle Multiverse" },
      { property: "og:description", content: "Desafie defesas de jogadores reais, salve sua equipe e suba no ranking da Arena." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ArenaScreen,
});
