import { createFileRoute } from "@tanstack/react-router";
import { AscensionScreen } from "@/components/game/AscensionScreen";

export const Route = createFileRoute("/ascension/$heroId")({
  head: () => ({
    meta: [
      { title: "Ascensão de Herói — Aetherfall Idle RPG" },
      { name: "description", content: "Evolua seu herói de 1 a 10 estrelas, aumente seus atributos e libere efeitos supremos." },
      { property: "og:title", content: "Ascensão de Herói — Aetherfall Idle RPG" },
      { property: "og:description", content: "Evolua seu herói de 1 a 10 estrelas, aumente seus atributos e libere efeitos supremos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => {
    const { heroId } = Route.useParams();
    return <AscensionScreen heroId={heroId} />;
  },
});
