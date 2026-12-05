import { createFileRoute } from "@tanstack/react-router";
import { InventoryScreen } from "@/components/game/InventoryScreen";
export const Route = createFileRoute("/inventory")({
  head: () => ({ meta: [
    { title: "Inventário — Idle Multiverse" },
    { name: "description", content: "Seus recursos, fragmentos e equipamentos em um inventário de RPG Idle." },
    { property: "og:title", content: "Inventário — Idle Multiverse" },
    { property: "og:description", content: "Consulte seus recursos, fragmentos de heróis e equipamentos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: InventoryScreen,
});
