import { createFileRoute } from "@tanstack/react-router";
import { GuildScreen } from "@/components/game/GuildScreen";

export const Route = createFileRoute("/guild")({
  head: () => ({
    meta: [
      { title: "Guilda — Aetherfall Idle RPG" },
      { name: "description", content: "Entre na fortaleza da Guilda, enfrente guildas rivais e cumpra missões." },
      { property: "og:title", content: "Guilda — Aetherfall Idle RPG" },
      { property: "og:description", content: "Entre na fortaleza da Guilda, enfrente guildas rivais e cumpra missões." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GuildScreen,
});
