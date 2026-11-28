# Elenco importado do jogo Godot

Importação exclusiva de combate: 126 heróis (6 Black Clover, 100 originais e 20 Dragon Ball), 100 inimigos e 30 chefes. A cidade, menus, navegação, cenários, serviços e contratos do banco continuam no projeto de destino.

## Integração ativa no aplicativo web

- `src/game/heroes/cloverCombat.json`: elenco único usado pelas cartas, invocação, coleção e batalhas. Artes individuais transparentes extraídas dos atlas originais pelo Godot, sem redesenhar os personagens.
- `src/game/core/cloverMonsters.json`: todos os inimigos de campanha e torre. Chefes mantêm a cadência do aplicativo de destino (fases 5/10 e cada décimo andar).
- `ImportedActor.tsx`: articulação da textura original em malha WebGL, juntas independentes e transições suaves, rosto rígido, cabelo/roupa secundários e pés estáveis. Um desenho indexado por ator, 30 Hz, resolução limitada, pausa fora da tela, recursos liberados ao desmontar e fallback para a arte original.
- `ImportedSpecial.tsx`: apresentação por sprites conectada aos eventos do combate existente; não calcula nem aplica dano. O simulador original continua responsável por dano, status e progressão. As linhas do tempo web acompanham a duração dos eventos do aplicativo de destino.
- Goku e Vegeta trocam para a arte Super Saiyajin ao usar uma habilidade, com oito quadros de aura ilustrada. As cinco formas originais e seus perfis também estão incluídos no pacote.
- `migrateRoster.ts`: converte os IDs antigos da coleção e formação, preservando níveis, equipamentos, fragmentos e moedas. Executado no carregamento e na restauração dos saves, sem alteração de esquema ou serviços.

## Fontes preservadas para Godot e Phaser

`public/combat/assets` contém os atlas, artes individuais, poses, transformações, sprites de aura, Genki Dama/impacto e perfis esqueléticos. `public/combat/scripts` contém os componentes nativos de ator, esqueleto, transformação e especiais. `public/combat/phaser` contém os módulos originais de especiais e efeitos para Phaser 4. São bibliotecas de combate, sem projeto executável, cenas de menu ou save de jogador.

As implementações nativas conservam as definições completas de Kamehameha, Genki Dama, transformação em biscoito e demais especiais. Elas não são executadas pelo React: o adaptador web usa os eventos e regras já existentes neste repositório. Não há uma segunda engine alterando o resultado da batalha.

## Verificação

`npm test`, `npx tsc --noEmit` e `npm run build`.

Prévia isolada das articulações, sem mudar as rotas do jogo:

```
npx vite --config tools/combat-vite.config.ts
```

Abrir `http://127.0.0.1:5195/combat-preview.html`. O botão alterna idle/ataque e permite verificar a transformação. É uma ferramenta de desenvolvimento, não um menu do jogo.

Os testes de importação verificam todos os assets/perfis, os 126 IDs únicos, as 130 criaturas, 600 formações de campanha e a migração idempotente do progresso.
