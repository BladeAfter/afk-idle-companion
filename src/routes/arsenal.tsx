import { createFileRoute } from "@tanstack/react-router";
import { ArsenalScreen } from "@/components/game/ArsenalScreen";

export const Route = createFileRoute("/arsenal")({
  head: () => ({
    meta: [
      { title: "Arsenal — Idle Multiverse" },
      { name: "description", content: "Consulte seus equipamentos conquistados e a coleção de equipamentos por raridade, elemento e classe." },
      { property: "og:title", content: "Arsenal — Idle Multiverse" },
      { property: "og:description", content: "Consulte seus equipamentos conquistados e a coleção de equipamentos por raridade, elemento e classe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ArsenalScreen,
});
