import { createFileRoute } from "@tanstack/react-router";
import { TempleScreen } from "@/components/game/TempleScreen";

export const Route = createFileRoute("/temple")({
  head: () => ({
    meta: [
      { title: "Templo da Ressonância — Aetherfall Idle RPG" },
      { name: "description", content: "Use a Ressonância do Templo para compartilhar temporariamente o maior nível da equipe sem custo." },
      { property: "og:title", content: "Templo da Ressonância — Aetherfall Idle RPG" },
      { property: "og:description", content: "Compartilhe temporariamente o maior nível da equipe sem consumir recursos nem alterar o progresso permanente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TempleScreen,
});
