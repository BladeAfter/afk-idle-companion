import { createFileRoute } from "@tanstack/react-router";
import { AdminEconomyScreen } from "@/components/game/AdminEconomyScreen";

export const Route = createFileRoute("/admin-economy")({
  head: () => ({
    meta: [
      { title: "Economia do Multiverso — Idle Multiverse" },
      { name: "description", content: "Painel econômico administrativo restrito para métricas e balanceamento de diamantes." },
      { property: "og:title", content: "Economia do Multiverso — Idle Multiverse" },
      { property: "og:description", content: "Métricas econômicas, controle de mineração e revisão de segurança." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminEconomyScreen,
});