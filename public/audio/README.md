# Áudio do escritório

Os arquivos abaixo são placeholders curtos, gerados para o jogo tocar enquanto os sons definitivos não entram. Substitua cada um pelo áudio real **com o mesmo nome e caminho**. Formato: WAV, mono, 22050 Hz. Efeitos curtos (0,1–1,5 s). Ambiente e música podem ter vários segundos e devem fechar em loop.

O jogo escolhe uma das 3 variações ao acaso e altera o tom em até ±5%.

## Efeitos — `public/audio/sfx/`

| Arquivo | O que gravar |
| --- | --- |
| `move-1.wav` `move-2.wav` `move-3.wav` | Clique de tecla mecânica, um toque seco |
| `capture-1.wav` `capture-2.wav` `capture-3.wav` | Grampeador ou carimbo batendo no papel |
| `check-1.wav` `check-2.wav` `check-3.wav` | Sino de fim de linha de máquina de escrever |
| `castle-1.wav` `castle-2.wav` `castle-3.wav` | Dois cliques de tecla, um logo após o outro (roque) |
| `promotion-1.wav` `promotion-2.wav` `promotion-3.wav` | Carimbo mais longo ou gaveta abrindo (promoção) |
| `victory-1.wav` `victory-2.wav` `victory-3.wav` | Vitória: campainha curta de sucesso |
| `defeat-1.wav` `defeat-2.wav` `defeat-3.wav` | Derrota: tom grave de máquina desligando |
| `draw-1.wav` `draw-2.wav` `draw-3.wav` | Empate: dois toques iguais, sem festa |
| `illegal-1.wav` `illegal-2.wav` `illegal-3.wav` | Tecla travada ou erro curto de terminal |
| `start-1.wav` `start-2.wav` `start-3.wav` | Início da partida: ligar o monitor ou a máquina |
| `tick-1.wav` `tick-2.wav` `tick-3.wav` | Tique-taque de relógio de mesa (últimos 10 segundos) |
| `drawoffer-1.wav` `drawoffer-2.wav` `drawoffer-3.wav` | Oferta de empate: sino pequeno de recepção |
| `notify-1.wav` `notify-2.wav` `notify-3.wav` | Chat e entrada na sala: notificação baixa de escritório |

## Loops

| Arquivo | O que gravar |
| --- | --- |
| `public/audio/ambient/office-loop.wav` | Sala de escritório ao fundo: ventilação, teclado distante, papéis. Volume no jogo já sai baixo. Deixe em 0 no slider para desligar. |
| `public/audio/music/office-music.wav` | Música opcional, suave, que feche em loop. O slider começa em 0. |

Preferências (mudo, efeitos, ambiente, música) ficam em `localStorage`, chave `royale_chess_audio`. O botão de alto-falante continua sendo o mudo.
