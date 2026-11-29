# Formação e apoio no chão

A raiz visual de cada ator representa o ponto dos pés no terreno. As duas equipes usam a mesma formação 2–3 espelhada; as posições ficam dentro da área útil da arena, com espaço livre no centro.

As artes originais são preservadas. `spriteGrounding.json` registra limites visíveis e apoio medidos em 266 sprites/poses; o renderizador compensa margens transparentes sem esticar ou redesenhar os personagens. A escala é uniforme e varia suavemente com a profundidade. Sombras e HP usam o mesmo eixo dos pés. Apenas as 23 criaturas explicitamente marcadas como voadoras conservam elevação.

O adaptador visual do Phaser mantém o ponto no chão quando troca poses/texturas ou desloca o ator em um especial. As barras acompanham esse deslocamento e retornam ao lugar ao terminar. Os módulos de ataques, efeitos e simulação permanecem intactos. O componente visual Godot usa os mesmos dados de apoio.

Validação: formação 5×5 em seis resoluções, medidas dos pés/sombras/HP em idle e ataque, adversário espelhado, testes dos especiais e verificação nativa dos 256 atores em ambos os lados e com rotações de ataque.

Escopo de revisão: componentes de sprites, dados de ancoragem, formação visual, adaptador de desenho do ator e ferramentas de verificação. Imagens de cenário, menus, botões, rotas, economia e regras de combate não fazem parte da alteração.
