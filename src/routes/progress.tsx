import { createFileRoute } from "@tanstack/react-router";
import { ProgressScreen } from "@/components/game/ProgressScreen";

export const Route = createFileRoute("/progress")({
  head: () => ({
    meta: [
      { title: "Progresso — Aetherfall Idle RPG" },
      { name: "description", content: "Acompanhe seu nível, VIP, heróis evoluídos e conquistas em Aetherfall." },
      { property: "og:title", content: "Progresso — Aetherfall Idle RPG" },
      { property: "og:description", content: "Acompanhe seu nível, VIP, heróis evoluídos e conquistas em Aetherfall." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProgressScreen,
});
