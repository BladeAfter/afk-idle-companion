import { createFileRoute } from "@tanstack/react-router";
import { FortuneScreen } from "@/components/game/FortuneScreen";

export const Route = createFileRoute("/fortune")({
  head: () => ({
    meta: [
      { title: "Fortuna — Idle Multiverse" },
      { name: "description", content: "Gire a roleta mágica da Fortuna e ganhe heróis SSR, fragmentos, ouro e mais." },
      { property: "og:title", content: "Fortuna — Idle Multiverse" },
      { property: "og:description", content: "Gire a roleta mágica da Fortuna e ganhe heróis SSR, fragmentos, ouro e mais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FortuneScreen,
});
