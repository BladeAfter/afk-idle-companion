import { createFileRoute } from "@tanstack/react-router";
import { FormationScreen } from "@/components/game/FormationScreen";

export const Route = createFileRoute("/formation")({
  head: () => ({
    meta: [
      { title: "Formation 5v5 — Idle Multiverse" },
      { name: "description", content: "Formation 5v5: manage your Black Clover heroes in Idle Multiverse." },
      { property: "og:title", content: "Formation 5v5 — Idle Multiverse" },
      { property: "og:description", content: "Formation 5v5: manage your Black Clover heroes in Idle Multiverse." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FormationScreen,
});
