import { createFileRoute } from "@tanstack/react-router";
import { ProgressScreen } from "@/components/game/ProgressScreen";

export const Route = createFileRoute("/progress")({
  head: () => ({
    meta: [
      { title: "Progresso — Idle Multiverse" },
      { name: "description", content: "Acompanhe seu nível, VIP, heróis evoluídos e conquistas em Idle Multiverse." },
      { property: "og:title", content: "Progresso — Idle Multiverse" },
      { property: "og:description", content: "Acompanhe seu nível, VIP, heróis evoluídos e conquistas em Idle Multiverse." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProgressScreen,
});
