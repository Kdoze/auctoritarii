# A CASA QUE MORA EM MIM

> *Mesmo depois de sair de casa, algumas pessoas continuam vivendo dentro dela.*

Um jogo em primeira pessoa de horror psicológico e narrativa introspectiva sobre crescer sob uma
criação autoritária, controladora e emocionalmente manipuladora. Os pais nunca aparecem: estão nas
regras coladas na geladeira, nas vozes abafadas atrás das portas, nas mensagens no celular e,
principalmente, nos pensamentos que o protagonista nem sabe se são dele.

Visual PS1 com fita VHS dos anos 90, áudio inteiramente procedural e nenhuma interface de vida,
pontuação ou energia.

**Jogar:** https://kdoze.github.io/auctoritarii/

---

## Aviso de conteúdo

O jogo trata de controle parental, culpa, manipulação emocional e crises de ansiedade. Não há
violência gráfica, sangue ou sustos gratuitos. As sequências de ansiedade podem ser **reduzidas**
(Configurações → Crises de ansiedade) ou **puladas sem penalidade** pelo menu de pausa.

Se você estiver passando por um momento difícil, o **CVV** atende gratuitamente, 24h, pelo
telefone **188** ou em [cvv.org.br](https://cvv.org.br).

## Estrutura

| | Capítulo | |
|---|---|---|
| Prólogo | Antes que cheguem | 18h47. Deixe tudo em ordem. |
| I | A casa das regras | Regras que se contradizem. |
| II | A permissão | A porta que pede permissão. |
| III | O tribunal invisível | Uma mesa que cresce a cada justificativa. |
| IV | O peso de um telefone | “Precisamos conversar.” |
| V | O espelho | As palavras que colaram no rosto. |
| VI | O quarto que nunca mudou | Fitas: “Quando eu crescer…” |
| VII | A porta aberta | E se… |
| Epílogo | Aprender a existir | Amanhecer. Sem objetivos. |

O progresso fica salvo no navegador, e capítulos já alcançados podem ser escolhidos no menu.

## Controles

**Computador**

| Ação | Teclas |
|---|---|
| Andar | W A S D ou setas |
| Olhar | mouse (clique na tela para capturar o cursor) |
| Interagir | E, F, Espaço, Enter ou clique — algumas ações pedem para **segurar** |
| Andar mais rápido | Shift |
| Pausar | Esc ou P |
| Escolhas | clique, setas + Enter ou teclas numéricas |

**Celular / tablet** (melhor na horizontal, com fones)

- Lado esquerdo da tela: joystick para andar.
- Lado direito: arraste para olhar; toque rápido para interagir.
- Botão ✋ para interagir (segure quando a ação pedir); botão **II** para pausar.

Às vezes, ficar parado também é uma forma de jogar.

## Acessibilidade e opções

- Volumes separados (geral, música, efeitos, vozes).
- Legendas de sons (falas, fitas e pensamentos sempre aparecem como texto) e tamanho do texto.
- Intensidade do efeito VHS, da granulação e da aberração cromática; resolução (240p, 360p ou nítida).
- Balanço da câmera, sensibilidade e eixo invertido.
- Crises de ansiedade: padrão, reduzida ou mínima. Nada pisca de forma intensa.

## Tecnologia

- HTML, CSS e JavaScript (módulos ES), sem etapa de build. Basta servir a pasta como arquivos
  estáticos.
- [three.js](https://threejs.org) r187 (incluído em `vendor/`, licença MIT).
- Texturas geradas em `<canvas>`; música, vozes e efeitos sintetizados com Web Audio em tempo real.
- Fontes VT323 e Caveat (SIL Open Font License, em `fonts/`).

```
index.html          ponto de entrada
css/style.css       interface, pensamentos, menus, controles de toque
js/main.js          ciclo do jogo, capítulos, pausa
js/core/            renderizador (PS1 + VHS), áudio, entrada, jogador, pensamentos, ansiedade, UI
js/chapters/        um arquivo por capítulo (house.js é a casa da infância compartilhada)
```

### Rodar localmente

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`. Para testar um capítulo direto, use `?cap=N`
(0 = prólogo, 8 = epílogo).

### Publicação

O site é servido pelo GitHub Pages a partir da raiz da branch `main`.
