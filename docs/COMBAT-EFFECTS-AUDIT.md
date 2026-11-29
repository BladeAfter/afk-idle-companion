# Revisão dos efeitos de combate

## Cobertura

| Grupo                                | Caminho ativo                                            | Correção                                                                                                                                                       |
| ------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 126 heróis, 100 inimigos e 30 chefes | `BattleView` → `CombatSpriteEffects`                     | Projéteis, cortes, impactos e clarão de especial usam quadros de atlas. Removidos os fallbacks de gradientes CSS e a rotação de imagens estáticas.             |
| 20 heróis Dragon Ball + 2 variantes  | `SpriteDragonBallSpecials` → `PaintedDragonBallSpecials` | Feixes coloridos, discos, projéteis, rajadas, cortes, Kikoho, barreira, telecinese e impactos usam arte bitmap animada.                                        |
| Goku e Vegeta                        | `ImportedActor` + camada Phaser                          | Transformação automática no intro e aura animada durante e depois do especial.                                                                                 |
| Especiais Godot                      | `dragon_ball_special.gd`                                 | Substituídos os desenhos de círculos, arcos e linhas por amostragem dos mesmos atlas. Mantidos os eventos de impacto, dano, status, cancelamento e movimentos. |

Os ataques compartilham famílias de sprites conforme elemento/tipo; esta revisão não cria uma ilustração exclusiva para cada um dos 256 personagens e criaturas.

## Nome do especial

O banner usa a variante executada. A esfera de Goku exibe **Genki Dama**, o feixe exibe **Kamehameha** e a variante de Buu exibe o nome localizado da transformação em biscoito. O texto acompanha a duração do especial. Há chaves correspondentes nos dez idiomas.

## Verificação

- `npm test`: inclui seleção de variantes e nomes, regras de dano e paridade de traduções.
- `tools/verify-phaser-specials.py`: executa os vinte especiais e duas variantes com as fábricas de formas geométricas bloqueadas; verifica o número original de impactos e a restauração após cancelamento.
- `tools/verify-battle-audit.py`: executa o `BattleView` real com heróis, inimigo e chefe; verifica nome Genki Dama, Super Saiyajin, sprites e ausência de gradientes de ataque.
- `tools/verify-kamehameha-aura.py` e `tools/verify-combat-browser.py`: conferem feixe e aura em desktop/celular e transformação automática.
- Teste nativo `dragon_ball_native_specials_qa.gd`: vinte heróis, Genki Dama, biscoito, dano, turnos e cancelamento.

As artes novas foram criadas com a skill imagegen. PNGs e prompts integrais ficam em `public/combat/assets/combat/` e `public/combat/assets/dragon-ball/vfx/`.
