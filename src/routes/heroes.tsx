import { createFileRoute } from "@tanstack/react-router";
import { HeroesScreen } from "@/components/game/HeroesScreen";

export const Route = createFileRoute("/heroes")({
  head: () => ({
    meta: [
      { title: "Heroes — Idle Multiverse" },
      { name: "description", content: "Manage all 100 heroes, their original rarities and 1–10 evolution stars in Idle Multiverse." },
      { property: "og:title", content: "Heroes — Idle Multiverse" },
      { property: "og:description", content: "Manage all 100 heroes, their original rarities and 1–10 evolution stars in Idle Multiverse." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HeroesScreen,
});
