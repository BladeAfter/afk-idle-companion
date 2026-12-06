# Hero EXP — verificação inicial, 6 de dezembro de 2026

## Implementação e premissas

- Custos aprovados interpolados linearmente entre os pontos enviados; limite de nível preservado em 200.
- Ouro e EXP são consumidos juntos em uma operação validada e persistida. EXP existente e níveis antigos não foram convertidos nem apagados.
- Poções são consumíveis: compra/recompensa entrega itens; apenas o uso explícito no Inventário converte em EXP disponível.
- Recompensa complementar determinística: base × (1 + 0,1 × (tier − 1)), teto por atividade, participação entre 0 e 1; arredondamento para unidades de 100 EXP. Tier de Campanha/Torre = capítulo/mundo de dez fases; Arena = rating do adversário por mil; Guilda = capítulo e dano efetivo até 1% da vida inimiga. Nenhuma recompensa adicional é dada ao inativo.
- Campanha e Torre preservam seus limites existentes de 300 vitórias e 60 andares diários. Arena limita apenas EXP complementar a 100 vitórias por dia, sem mudar ataques ou Ouro. Guilda mantém 5 guerras/dia e 3 ataques de chefe + benefícios VIP existentes.
- Campanha, Torre, Arena e Guilda integradas. Masmorra de EXP, chefe mundial e eventos especiais não existem como atividades independentes neste projeto; valores estão catalogados, sem criar sistemas fictícios.
- AFK, missões e presentes existentes já dão EXP e continuam dando as mesmas quantidades, incluindo benefícios VIP. Não duplicamos essa produção.
- Pacotes em Gemas usam exatamente preços, quantidades, limites e capítulos enviados. Ofertas em Ouro não ativadas: as ofertas antigas usam taxas diferentes e novos limites não foram aprovados.
- Configuração salva na nuvem; nenhum painel ou acesso administrativo novo foi aberto.

## Custo acumulado para cinco heróis, todos partindo do nível 1

| Nível alvo | Ouro | EXP |
| --- | ---: | ---: |
| 10 | 18.500 | 9.250 |
| 20 | 85.500 | 42.750 |
| 40 | 475.500 | 237.750 |
| 60 | 1.503.000 | 751.500 |
| 80 | 3.953.000 | 1.976.500 |
| 100 | 9.353.000 | 4.676.500 |
| 150 | 49.540.500 | 24.770.250 |
| 200 | 154.915.500 | 77.457.750 |

## Produção existente por coleta AFK cheia de 12 horas, VIP 0

| Fase | Ouro AFK | EXP AFK | EXP antiga de uma vitória | EXP complementar em poções |
| --- | ---: | ---: | ---: | ---: |
| 1 | 43.200 | 21.600 | 500 | 100 |
| 10 | 72.720 | 33.840 | 919 | 1.500 |
| 50 | 750.960 | 236.160 | 13.765 | 2.100 |
| 100 | 13.828.320 | 2.705.040 | 405.475 | 2.800 |
| 200 | 4.691.923.920 | 355.733.280 | 351.837.206 | 4.300 |

Estes valores são uma coleta cheia, não uma promessa de renda diária: o tempo, a fase alcançada, as batalhas e os limites reais precisam ser considerados. Não pressupõem que um iniciante vença conteúdo avançado.

## Resultado e limite da análise

A evolução inicial da equipe é acessível. A produção exponencial antiga de Campanha/AFK em conteúdo avançado excede muito os novos custos: uma vitória na fase 200 supera todo o custo de EXP para cinco heróis do nível 1 ao 200. Assim, **não é correto afirmar que o rebalanceamento global está concluído ou sustentável**. Preservamos essa produção porque o usuário pediu para não substituir ou reduzir as recompensas existentes; uma revisão econômica separada exige aprovação.

Os pacotes da loja, mesmo com desbloqueios e limites, não corrigem a produção antiga. As novas poções são complementares e limitadas, não uma correção retroativa.

## Verificações

- 300 testes em 59 arquivos passaram, incluindo custos, lotes, teto 200, duas moedas, replay/stale quote, consumíveis, limites diários, capítulos e paridade dos dez idiomas.
- Fluxo local real no navegador em 320×568, 390×844 e 1280×800: comprar 20 Básicas por 200 Gemas, manter EXP, usar uma (+100 EXP), subir de 10 para 15 por 5.200 Ouro e 2.600 EXP, ler estado persistido.
- Validação transacional na nuvem com rollback: 2.500 EXP entregue como poção Avançada, replay zero, inativo zero, saldos preservados e somente 100 vitórias de Arena premiadas de 101 tentativas fictícias.
- Sessão Telegram real e compra/evolução real de uma conta Telegram não verificadas; nenhum saldo real foi gasto.
