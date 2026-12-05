import { createFileRoute } from "@tanstack/react-router";
import { JourneyScreen } from "@/components/game/tutorial/JourneyScreen";

export const Route = createFileRoute("/journey")({
  head: () => ({ meta: [
    { title: "Summoner Journey — Idle Multiverse" },
    { name: "description", content: "Follow Astra through your first heroes, formation, real battles and progression in Idle Multiverse." },
    { property: "og:title", content: "Summoner Journey — Idle Multiverse" },
    { property: "og:description", content: "Learn the Multiverse with your own heroes and follow your saved learning journey." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: JourneyScreen,
});