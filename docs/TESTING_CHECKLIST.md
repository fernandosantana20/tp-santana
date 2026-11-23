# Protocolo de Testes em Dispositivos Físicos — TP SANTANA

Execute os 17 cenários obrigatórios abaixo em **iPhone (iOS)** e **smartphone Android** usando Development Builds (`npx expo run:ios --device` / `npx expo run:android --device` ou EAS Build).

| # | Cenário | Resultado Esperado | iOS | Android |
|---|---|---|---|---|
| 1 | Leitura lenta (~80 ppm) | Destaque avança palavra por palavra acompanhando o ritmo lento sem adiantar sozinho. | [ ] | [ ] |
| 2 | Leitura rápida (~200 ppm) | Rolagem acompanha fluentemente sem atraso perceptível ou travamentos. | [ ] | [ ] |
| 3 | Pausa curta (respiração < tolerância) | Não interrompe nem reinicia abruptamente o fluxo de leitura. | [ ] | [ ] |
| 4 | Pausa prolongada (> 3s) | Status muda para "Pausa (Silêncio)", texto permanece parado e retoma no ponto exato ao voltar a falar. | [ ] | [ ] |
| 5 | Repetição de palavras | Alinhador mantém a posição estável sem saltar para trás ou para frente. | [ ] | [ ] |
| 6 | Omissão de 1–2 palavras | Alinhador avança suavemente para a palavra seguinte pronunciada. | [ ] | [ ] |
| 7 | Alteração / contração (`pra`, `pro`, `tá`, `né`) | Reconhece equivalência e continua sincronizado. | [ ] | [ ] |
| 8 | Interrupção por ligação telefônica | Sessão pausa preservando `lastWordIndex` e retoma ao voltar para o app. | [ ] | [ ] |
| 9 | Perda de conexão / erro de reconhecimento | Exibe aviso discreto, tenta reconexão automática e permite alternar para rolagem auxiliar. | [ ] | [ ] |
| 10 | Troca de câmera (frontal ↔ traseira) | Alterna pré-visualização corretamente antes de gravar. | [ ] | [ ] |
| 11 | Gravação simultânea com reconhecimento | Vídeo grava com áudio limpo enquanto roteiro sincroniza por voz; **texto NÃO aparece no vídeo final**. | [ ] | [ ] |
| 12 | Rotação da tela (vertical ↔ horizontal) | Layout do teleprompter e controles se adaptam corretamente. | [ ] | [ ] |
| 13 | Espelhamento horizontal e inversão vertical | Apenas o texto é espelhado/invertido; botões e HUD permanecem legíveis. | [ ] | [ ] |
| 14 | Gravação em 1080p | Arquivo salvo, reproduzido no player, salvo na galeria e compartilhável. | [ ] | [ ] |
| 15 | Gravação em 4K (quando suportado) | Grava em 4K ou informa fallback seguro em aparelhos sem suporte. | [ ] | [ ] |
| 16 | Roteiros longos (1.500+ palavras) | Rolagem suave, sem quedas de FPS ou estouro de memória. | [ ] | [ ] |
| 17 | Uso contínuo (5+ minutos) | Sessão de fala renova continuamente sem perda de sincronia ou travamento. | [ ] | [ ] |
