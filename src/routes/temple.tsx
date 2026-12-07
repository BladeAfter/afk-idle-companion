import { createFileRoute } from "@tanstack/react-router";
import { TempleScreen } from "@/components/game/TempleScreen";

export const Route = createFileRoute("/temple")({
  validateSearch: (search): { hero?: string; tab?: "ascension" | "mining" | "transcendence" | "resonance" | "reset" | "inheritance" } => ({
    ...(typeof search["hero"] === "string" ? { hero: search["hero"] } : {}),
    ...(typeof search["tab"] === "string" && ["ascension", "mining", "transcendence", "resonance", "reset", "inheritance"].includes(search["tab"])
      ? { tab: search["tab"] as "ascension" | "mining" | "transcendence" | "resonance" | "reset" | "inheritance" } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Templo da Ressonância — Idle Multiverse" },
      { name: "description", content: "Use a Ressonância do Templo para compartilhar temporariamente o maior nível da equipe sem custo." },
      { property: "og:title", content: "Templo da Ressonância — Idle Multiverse" },
      { property: "og:description", content: "Compartilhe temporariamente o maior nível da equipe sem consumir recursos nem alterar o progresso permanente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TempleScreen,
});
