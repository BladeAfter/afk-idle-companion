import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  heroes: z.array(z.object({
    id: z.string().max(40), name: z.string().max(60), element: z.string().max(20), role: z.string().max(20),
    level: z.number(), hp: z.number(), atk: z.number(), def: z.number(), spd: z.number(),
    skill: z.string().max(300), ultimate: z.string().max(300),
  })).min(1).max(20),
  opponent: z.string().trim().min(1).max(300),
  objective: z.string().trim().min(1).max(300),
  language: z.string().max(40).optional(),
});

export interface AdvisorResult { formation: string[]; strategy: string; reasons: { id: string; reason: string }[] }

/** Asks the AI model for a 5-slot formation (slots 0-1 front, 2-4 back) and a battle strategy. */
export const recommendFormation = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<AdvisorResult | { error: string }> => {
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    const ids = data.heroes.map((h) => h.id);
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions:
          "Você é um estrategista de um RPG idle de turnos automáticos. Times têm 5 posições: 0 e 1 são linha de frente (recebem ataques primeiro), 2, 3 e 4 são retaguarda. Velocidade decide a ordem de ação; skills e ultimates causam dano multiplicado. Escolha até 5 heróis APENAS da lista fornecida, pelo id, colocando tanques/alta DEF/HP na frente e atacantes/suporte atrás. Responda de forma curta e prática no idioma solicitado.",
        input: `Idioma da resposta: ${data.language ?? "Português (Brasil)"}\nHeróis disponíveis (JSON): ${JSON.stringify(data.heroes)}\nOponente: ${data.opponent}\nObjetivo: ${data.objective}`,
        text: {
          format: {
            type: "json_schema", name: "advice", strict: true,
            schema: {
              type: "object", additionalProperties: false, required: ["formation", "strategy", "reasons"],
              properties: {
                formation: { type: "array", items: { type: "string", enum: ids }, description: "Até 5 ids na ordem das posições 0..4" },
                strategy: { type: "string" },
                reasons: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "reason"], properties: { id: { type: "string", enum: ids }, reason: { type: "string" } } } },
              },
            },
          },
        },
      });
      let text = "";
      for (const item of res.output ?? []) if (item.type === "message") for (const c of item.content) if (c.type === "output_text") text += c.text;
      const parsed = JSON.parse(text) as AdvisorResult;
      parsed.formation = [...new Set(parsed.formation.filter((id) => ids.includes(id)))].slice(0, 5);
      return parsed;
    } catch (e) {
      console.error("advisor failed", e);
      if (e instanceof GatewayError && e.httpStatus === 429) return { error: "Muitos pedidos agora. Tente em instantes." };
      if (e instanceof GatewayError && e.httpStatus === 402) return { error: "Créditos de IA esgotados." };
      return { error: "Não foi possível gerar a recomendação." };
    }
  });
