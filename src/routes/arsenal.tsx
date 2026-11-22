import { createFileRoute } from "@tanstack/react-router";
import { ArsenalScreen } from "@/components/game/ArsenalScreen";

export const Route = createFileRoute("/arsenal")({
  head: () => ({
    meta: [
      { title: "Arsenal — Aetherfall Idle RPG" },
      { name: "description", content: "Explore 200 equipamentos premium por raridade, elemento e classe." },
      { property: "og:title", content: "Arsenal — Aetherfall Idle RPG" },
      { property: "og:description", content: "Explore 200 equipamentos premium por raridade, elemento e classe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ArsenalScreen,
});
