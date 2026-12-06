import { createFileRoute } from "@tanstack/react-router";
import { GameHome } from "@/components/game/GameHome";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Idle Multiverse — Idle RPG" },
      { name: "description", content: "Enter a world of floating isles, crystal ruins and magic in this premium anime idle RPG." },
      { property: "og:title", content: "Idle Multiverse — Idle RPG" },
      { property: "og:description", content: "Enter a world of floating isles, crystal ruins and magic in this premium anime idle RPG." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GameHome,
});
