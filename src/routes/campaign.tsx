import { createFileRoute } from "@tanstack/react-router";
import { CampaignScreen } from "@/components/game/CampaignScreen";

export const Route = createFileRoute("/campaign")({
  head: () => ({
    meta: [
      { title: "Campaign — Aetherfall Idle RPG" },
      { name: "description", content: "Clear campaign stages, collect AFK rewards and push your heroes further." },
      { property: "og:title", content: "Campaign — Aetherfall Idle RPG" },
      { property: "og:description", content: "Clear campaign stages, collect AFK rewards and push your heroes further." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CampaignScreen,
});
