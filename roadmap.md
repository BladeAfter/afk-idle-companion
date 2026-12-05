# Roadmap — Correção Global Interface Vertical Premium

- [x] 35. Novas contas sem Ouro, Gemas ou heróis; contas antigas preservadas, coleção/formação vazias verificadas em 390×844 e 902×610.
- [ ] 36. Tutorial interativo e Jornada do Invocador conforme arquivo; chances iniciais N55/R30/SR15 aprovadas, sem painel administrativo conforme resposta; recompensas opcionais de sete dias não ativadas.
- [x] 37. Pacote de Fragmentos indicado no Mercado alterado para 100.000 Gemas, sem desconto inventado e sem habilitar compra; testes e navegador confirmados.
- [ ] 38. Fortuna: 1 giro por 10.000 Diamantes e 10 por 85.000; manter prêmios, chances e marcos e validar cobrança.
- [ ] 39. Auditar fontes/consumos, saldos/histórico, obrigações TON e reservas reais; comparar economia atual e proposta em 1/7/30/90/180 dias, sem ativar valores nem alterar direitos existentes.
- [ ] 40. Preparar rebalanceamento do Templo, lojas, convocação básica e produção somente em teste; painel Economia do Multiverso exige conta administradora autorizada e aprovação após relatório.
- [ ] 41. Restringir Heroica de Gemas a SSR/UR/LR, mantendo Básica e sorteio gratuito; relatório econômico sem painel conforme escolha.

- [x] 20. Remover a janela de Mercado dos cards de ouro e gemas; preservar saldos e Mercado (cliques verificados no navegador).
- [x] 21. Substituir BAG por inventário premium vertical com categorias, detalhes, ordenação, paginação e recursos reais, sem alterações econômicas; 22 testes passaram e navegação verificada em 390×844, 320×568 e 902×610. Telegram real não testado.

- [x] Redesign exclusivamente visual da tela AFK da Campanha: cenário compacto, molduras, cabeçalho, poder, recompensas e cinco botões; lógica preservada, animações/coleta/entrada na batalha verificadas no navegador (Telegram real não testado).

- [x] 1. Sistema de Batalha (Crítico): eliminar tela branca nos ataques (Phaser Canvas 2D + remoção de 10 contextos WebGL simultâneos em ImportedActor), corrigir heróis invisíveis na transformação SSJ, centralizar equipes e truncar cabeçalho longo.
- [x] 2. Roleta da Fortuna: roda perfeitamente circular e concêntrica na moldura, prêmios e quantidades centralizados nos 8 segmentos sem encostar no núcleo ou na borda, textos e preços centralizados dentro de Spin 1X / Spin 10X.
- [x] 3. Mercado: removidos fragmentos residuais de spritesheet em 5 ícones de produtos, `object-fit: contain` padronizado, corrigido corte superior da 1ª linha e uniformizados os cards na grade de 3 colunas.
- [x] 4. Torre de Provas: todos os blocos (banner, poder, 5 inimigos, 3 recompensas iguais, Challenge e Best Floor) 100% dentro da moldura dourada e abas superiores sem cortes.
- [x] 5. Arena: painel do jogador compactado, cards de defesa e adversários sem sobreposição de estrelas/níveis/nomes longos, botão Challenge alinhado e 5 botões inferiores proporcionais.
- [x] 6. Formação de Heróis: redesenhada no estilo premium roxo-escuro e dourado (cabeçalho, zonas Front 2 / Back 3, botão dourado, lista rolável interna, formação sempre visível).
- [x] 7. Testes em 6 resoluções (320×568, 360×640, 360×800, 390×844, 412×915, 430×932) + verificação de batalha com Dragon Ball (Goku/Vegeta SSJ + especiais) sem tela branca ou heróis invisíveis.
- [x] 8. Criar `public/tonconnect-manifest.json` para `https://idle-multiverse.lovable.app` e conectar `TonConnectUIProvider` no app.
- [x] 9. Configurar o link de indicação usando o novo `@secret:TELEGRAM_BOT_TOKEN` do jogo Idle Multiverse.
- [x] 10. Registrar a hot wallet pública do jogo (`UQAGe-kEE3bzQ81G8iupOJ4q4l4Xt_cx-mq1IRPUBLodLfwH`) na configuração TON.
- [x] 11. Wallet premium: Depositar/Sacar Gemas em TON (10.000 Gems = 1 TON; saque mín. 5.000, taxa 10%), crédito só após confirmação on-chain, saque automático com reserva atômica, histórico com status.
- [ ] 12. Saques automáticos: aguardando as 24 palavras corretas da hot wallet (o segredo salvo não é a frase de recuperação).
- [x] 13. Perfil/Progresso: afastar o herói do banner e do medalhão VIP para evitar cortes em heróis mais largos.
- [x] 14. Detalhes do Herói: centralizar toda a tela vertical, impedir corte dos recursos no topo e ajustar as abas inferiores (Informação, Habilidades, Equipamento) dentro das molduras.
- [x] 15. Campanha AFK: reduzir o tamanho dos heróis e inimigos na cena de combate automático.
- [x] 16. Fortuna: centralizar a placa do título e o texto "Fortuna" na tela vertical.
- [x] 17. Autoridade do servidor sobre Gemas, Ouro, XP e Heróis: valores salvos na nuvem e validados no servidor, ignorando edições feitas via inspecionar elemento no cliente.
- [x] 18. Todo o jogo na nuvem: Invocação (1x/10x/100x), Fortuna (1x/10x), energia/batalhas da Campanha, equipamentos do Arsenal, formação, herói do perfil, missões da Guilda, VIP/nível e inicialização confirmada sem armazenamento local de progresso no Telegram.
- [x] 19. Renderização dos ataques (AFK e batalha 5v5): movida a animação AFK para fora do clipPath de GroundedArt e elevada a camada (z-index) do atacante durante avanço, golpe e retorno sem alterar movimentação ou lógica.
- [x] 22. Missões reconstruídas, contagem e resgate coletivo verificados em 390×844, 320×568 e 902×610; 46 testes passaram. Resgate real do Telegram não verificado.
- [x] 23. Embaixador implementado com API oficial e crédito atômico de 2.000 ouros; duplicidade testada na nuvem sem manter dados de teste. Verificação com perfil Telegram real não disponível neste ambiente.
- [x] 24. Nome Inventário aplicado e verificado na Home.
- [x] 25. Ascender removido do menu de Equipamento; ascensão no Templo preservada.
- [x] 26. Convocação Amiga isolada com amigos/corações privados, custos 100/1.000/10.000 e chances N/R/SR/SSR 55/30/12/3; Básica/Heroica preservadas. 21 testes e verificações atômicas na nuvem passaram; tela em 390×844, 320×568, 902×610 sem cortes. Fluxo entre contas Telegram reais não verificado (sem sessões disponíveis).
- [x] Guilda: cards de ouro e gemas removidos da tela; só o botão de voltar para a Home permanece. Torre intacta.
- [x] Opção de 100 convocações removida da Invocação e da Convocação Amiga; preços e custos existentes preservados.
- [x] Convocação Amiga aberta dentro da mesma tela de invocação: coração com brilho e faíscas no lugar do círculo, saldo de corações no topo e amigos/pedidos em janela; Básica e Heroica inalteradas.
- [x] 27. Wallet reconstruída como Cofre do Multiverso: patrimônio unificado, conexão TON personalizada sem endereço visível, abas compactas e histórico com detalhes; regras financeiras preservadas. Build, tipagem e 19 testes passaram; Chromium verificou 390×844, 320×568 e 902×610 e o seletor oficial TON, sem overflow ou erros. Transações reais e Telegram Android não testados.
- [x] 28. Foto de perfil do bot @IdleMultiversebot definida pelo Telegram (método oficial setMyProfilePhoto, Bot API 9.4); JPG de 1024×1024 enviado e confirmado com ok:true. Telegram Android não verificado.
- [ ] 29. Criar fotos premium oficiais para @IdleMultiverseNews, @IdleMultiversePayouts e @IdleMultiverseChat e aplicar via bot administrador no Telegram.
- [x] 30. Remover a exibição de Ouro na tela Wallet.
- [x] 31. Refazer o botão Inventário na barra inferior da Home com arte de mochila premium e texto limpo sem sobreposição.
- [x] 32. Remover os dígitos "0" indesejados que aparecem nos textos.
- [x] 33. Deixar os cards da Invocação mais premium sem ícones genéricos (usando arte ilustrada de coração) e exibir o card compacto premium de Ouro na Convocação Básica e de Gemas na Convocação Heroica.
- [x] 34. Garantir que, ao trocar o idioma, todos os textos das telas, placas e ícones da Home mudem para o idioma escolhido.
