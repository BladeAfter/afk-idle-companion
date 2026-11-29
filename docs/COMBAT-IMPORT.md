# Elenco importado do jogo Godot

Importação exclusiva de combate: 126 heróis (6 Black Clover, 100 originais e 20 Dragon Ball), 100 inimigos e 30 chefes. A cidade, menus, navegação, cenários, serviços e contratos do banco continuam no projeto de destino.

## Integração ativa no aplicativo web

- `src/game/heroes/cloverCombat.json`: elenco único usado pelas cartas, invocação, coleção e batalhas. Artes individuais transparentes extraídas dos atlas originais pelo Godot, sem redesenhar os personagens.
- `src/game/core/cloverMonsters.json`: todos os inimigos de campanha e torre. Chefes mantêm a cadência do aplicativo de destino (fases 5/10 e cada décimo andar).
- `ImportedActor.tsx`: articulação da textura original em malha WebGL, juntas independentes e transições suaves, rosto rígido, cabelo/roupa secundários e pés estáveis. Um desenho indexado por ator, 30 Hz, resolução limitada, pausa fora da tela, recursos liberados ao desmontar e fallback para a arte original.
- `CombatSpriteEffects.tsx`: efeitos animados de atlas compartilhados por heróis, inimigos e chefes, sem fallback de gradientes CSS.
- `PhaserSpecials.tsx` + `public/combat/phaser/battle-runtime.mjs`: execução ativa dos 20 especiais originais do módulo `DragonBallSpecials`, usando Phaser 4.2.1 local. Kamehameha, Final Flash, Kienzan, combos e demais ataques usam as linhas do tempo originais; Genki Dama usa os sprites ilustrados, e Buu transforma visualmente o alvo em biscoito. Goku alterna Kamehameha/Genki e Buu alterna biscoito/chuva de Ki por sequência individual.
- O combate aguarda o carregamento da engine e das artes antes de começar. Os atores do Phaser substituem temporariamente os corpos DOM durante o especial e os restauram ao finalizar/cancelar. Há uma única camada transparente, sem menus ou cenários novos. Os tempos originais acompanham a velocidade de reprodução; dano e progressão continuam sob responsabilidade do simulador, sem aplicação duplicada pelos callbacks do Phaser.
- Goku e Vegeta usam a arte Super Saiyajin com oito quadros de aura ilustrada. As cinco formas originais e seus perfis também estão incluídos no pacote.
- Nas batalhas, Goku e Vegeta iniciam a transformação no intro, sem esperar o primeiro especial: aura durante a carga e troca de arte após 650 ms. A aura continua na camada Phaser quando o corpo DOM é ocultado e retorna ao DOM ao terminar o ataque.
- A família Kamehameha usa `kamehameha-beam-v2.png`, atlas ilustrado de oito quadros a 20 FPS, com carga e impacto por sprites. O feixe acompanha a direção e a distância do alvo; os tempos, impactos e dano dos especiais são preservados. Arte criada com imagegen; prompt integral em `public/combat/assets/dragon-ball/vfx/kamehameha-beam-prompt.txt`.
- `migrateRoster.ts`: converte os IDs antigos da coleção e formação, preservando níveis, equipamentos, fragmentos e moedas. Executado no carregamento e na restauração dos saves, sem alteração de esquema ou serviços.

## Fontes preservadas para Godot e Phaser

`public/combat/assets` contém os atlas, artes individuais, poses, transformações, sprites de aura, Genki Dama/impacto e perfis esqueléticos. `public/combat/scripts` contém os componentes nativos de ator, esqueleto, transformação e especiais. `public/combat/phaser` contém os módulos originais de especiais e efeitos para Phaser 4. São bibliotecas de combate, sem projeto executável, cenas de menu ou save de jogador.

As implementações nativas conservam as definições completas de Kamehameha, Genki Dama, transformação em biscoito e demais especiais. Os especiais Phaser agora são executados no aplicativo web por uma camada visual conectada aos eventos da batalha. Os componentes Godot permanecem como fontes nativas. O Phaser não altera o resultado calculado pelo simulador.

## Verificação

`npm test`, `npx tsc --noEmit` e `npm run build`.

Prévia isolada das articulações, sem mudar as rotas do jogo:

```
npx vite --config tools/combat-vite.config.ts
```

Abrir `http://127.0.0.1:5195/combat-preview.html`. O botão alterna idle/ataque e permite verificar a transformação. É uma ferramenta de desenvolvimento, não um menu do jogo.

Os testes de importação verificam todos os assets/perfis, os 126 IDs únicos, as 130 criaturas, 600 formações de campanha e a migração idempotente do progresso.

Prévia e teste dos especiais reais: abrir `http://127.0.0.1:5195/phaser-preview.html` com o mesmo servidor de desenvolvimento isolado. `python tools/verify-phaser-specials.py` verifica os vinte especiais, Genki Dama, biscoito e cancelamento/restauração no navegador.
