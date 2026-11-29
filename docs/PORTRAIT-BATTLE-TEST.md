# Teste de batalha vertical

O formato vertical é experimental e opt-in. Adicionar `?battleLayout=portrait` à URL permite testá-lo; sem o parâmetro, a batalha horizontal permanece como padrão.

O teste usa o mesmo `BattleView`, simulador, sprites, cenário e especiais. O enquadramento ocupa a altura do celular e recompõe a formação 2–3 para a largura disponível. Os controles continuam sendo os existentes. O gerenciamento central de orientação libera a rotação nesse experimento, inclusive no Telegram, sem exigir que o telefone fique horizontal.

Prévia local 5×5, com repetição e comparação dos formatos:

```
npx vite --config tools/combat-vite.config.ts
```

Abrir `http://127.0.0.1:5195/portrait-battle.html?battleLayout=portrait`.

As pequenas artes de interface hospedadas pelo Lovable não são servidas por esse servidor isolado. Na ferramenta de prévia, imagens desse endpoint indisponível ficam ocultas; os personagens, cenário e efeitos são os assets locais reais. O aplicativo publicado continua usando a hospedagem de interface existente.

Verificação: `python tools/verify-portrait-battle.py` testa 390×844, 412×915, 360×800 e a moldura vertical no desktop. Confere dez atores, altura do viewport, pausa, velocidade e ausência de erros JavaScript. O formato horizontal e a ancoragem continuam cobertos pelos testes anteriores.
