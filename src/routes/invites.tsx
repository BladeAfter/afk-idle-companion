import { createFileRoute } from "@tanstack/react-router";
import { InvitesScreen } from "@/components/game/InvitesScreen";

export const Route = createFileRoute("/invites")({
  head: () => ({
    meta: [
      { title: "Convites de Amigos — Idle Multiverse" },
      { name: "description", content: "Convide amigos pelo Telegram com seu código único e acompanhe suas indicações em 3 níveis." },
      { property: "og:title", content: "Convites de Amigos — Idle Multiverse" },
      { property: "og:description", content: "Convide amigos pelo Telegram com seu código único e acompanhe suas indicações em 3 níveis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InvitesScreen,
});
