/** Maps known server error texts (which stay stable on the server) to translation keys. */
const KEYS: Record<string, string> = {
 "Você já está em uma guilda": "server.m0",
 "Guilda não encontrada": "server.m1",
 "Guilda cheia": "server.m2",
 "Não foi possível pedir entrada": "server.m3",
 "Você não pode desafiar sua própria defesa": "server.m4",
 "Formação inválida": "server.m5",
 "Oponente não encontrado": "server.m6",
 "Este oponente ainda não salvou uma defesa": "server.m7",
 "Esta tentativa já foi usada em outra batalha": "server.m8",
 "Não foi possível registrar a batalha": "server.m9",
 "Telegram não configurado": "server.m10",
 "Sessão do Telegram inválida": "server.m11",
 "Muitos pedidos agora. Tente em instantes.": "server.m12",
 "Créditos de IA esgotados.": "server.m13",
 "Não foi possível gerar a recomendação.": "server.m14",
 "Não foi possível ler o progresso": "server.m15",
 "Não foi possível abrir a Arena": "server.m16",
 "Não foi possível entrar na Arena": "server.m17",
 "Não foi possível atualizar o perfil da Arena": "server.m18",
 "Escolha pelo menos um herói válido": "server.m19",
 "Não foi possível salvar a defesa": "server.m20",
 "Perfil da Arena não encontrado": "server.m21",
 "Diamantes insuficientes": "server.m22",
 "A compra não pôde ser concluída": "server.m23",
 "Telegram not configured": "server.m10",
 "Invalid Telegram session": "server.m11",
 "Invalid market offer": "server.m24",
 "Invalid hero": "server.m25",
 "Load failed": "server.m26",
 "Save failed": "server.m27",
 "Nome já usado": "server.m28",
 "Não foi possível criar": "server.m29",
 "Não foi possível entrar": "server.m30",
 "Limite diário de guerras atingido": "server.m31",
 "Limite diário de ataques atingido": "server.m32",
 "Não foi possível registrar": "server.m33",
 "Não foi possível criar o depósito": "server.m34",
 "Saque mínimo de 5000 gemas": "server.m35",
 "Carteira TON inválida": "server.m36",
 "Não foi possível solicitar o saque": "server.m37",
 "Saques temporariamente indisponíveis": "server.m38"
 ,"VIP já desbloqueado": "vip.err_already_unlocked"
 ,"Presente VIP já resgatado": "vip.err_gift_claimed"
 ,"Nível VIP insuficiente": "vip.err_level_required"
 ,"Não foi possível resgatar o presente VIP": "vip.err_claim_failed"
 ,"Sem tentativas disponíveis na Arena hoje": "arena.err_no_attempts"
 ,"Limite diário de compras na Arena atingido": "arena.err_buy_limit"
 ,"Não foi possível comprar a tentativa": "arena.err_buy_failed"
 ,"Limite diário de 2 combates contra este oponente atingido": "arena.err_repeat_limit"
 ,"É necessário completar o mínimo de combates da temporada": "arena.err_season_ineligible"
 ,"Não foi possível resgatar a recompensa da temporada": "arena.err_season_claim"
};

export function serverMessage(t: (key: string, vars?: Record<string, string | number>) => string, message: string): string {
  const clean = message.replace(/\.$/, "");
  if (/^(guild|potion|point|mining|shop)\.[a-z_]+$/.test(clean)) return t(clean) || t("common.error");
  const key = KEYS[message] ?? KEYS[clean];
  if (key) return t(key);
  const lv = /^Requer nível (\d+) para entrar$/.exec(message);
  if (lv?.[1]) return t("server.min_level", { n: lv[1] });
  return message;
}
