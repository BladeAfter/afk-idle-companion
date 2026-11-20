import { createFileRoute } from "@tanstack/react-router";
import { HeroesScreen } from "@/components/game/HeroesScreen";

export const Route = createFileRoute("/heroes")({
  head: () => ({
    meta: [
      { title: "Heroes — Aetherfall Idle RPG" },
      { name: "description", content: "Heroes: manage your Black Clover heroes in Aetherfall." },
      { property: "og:title", content: "Heroes — Aetherfall Idle RPG" },
      { property: "og:description", content: "Heroes: manage your Black Clover heroes in Aetherfall." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HeroesScreen,
});
