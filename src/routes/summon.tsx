import { createFileRoute } from "@tanstack/react-router";
import { SummonScreen } from "@/components/game/SummonScreen";

export const Route = createFileRoute("/summon")({
  head: () => ({
    meta: [
      { title: "Invocação — Aetherfall Idle RPG" },
      { name: "description", content: "Invoque heróis no círculo mágico e receba fragmentos para evoluir sua coleção." },
      { property: "og:title", content: "Invocação — Aetherfall Idle RPG" },
      { property: "og:description", content: "Invoque heróis no círculo mágico e receba fragmentos para evoluir sua coleção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SummonScreen,
});
