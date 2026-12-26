# 💌 Convite Digital: Chá Revelação

Convite interativo em formato de site (um link para mandar no WhatsApp), com:

- **Capa com envelope e selo de cera** que abre ao toque (e música opcional)
- **Topo com ursinho em aquarela, os nomes pensados e "BABY"**, igual nos convites de papelaria
- **Contagem regressiva**
- **Local** com mapa, botões do Google Maps e Waze, e **adicionar à agenda** (Google e iPhone)
- **Dica de traje** (azul ou rosa, conforme o palpite)
- **Palpite "Time Menino × Time Menina"** com placar ao vivo
- **Tela principal com 4 ícones**: Confirmar Presença, Localização, Palpite e Informações (há um quinto, Sugestões de Presentes, hoje desligado em `secoes.presentes`). Cada um abre uma tela própria com botão "Voltar"
- **Confirmar presença em 2 toques** (nome + quantas pessoas)
- **Recadinho opcional** para os papais, depois de confirmar
- **Lista de presentes com reserva** (desligada): quando alguém escolhe, o item é marcado e não se repete
- **Pedido de fralda depois de confirmar**, com o tamanho pela inicial do nome (textos em `fraldas`, no config)
- **Pix** com botão de copiar a chave (desligado; fica dentro da tela de presentes)
- **Mural de recadinhos**
- **Modo revelação**: depois do chá, o convite passa a mostrar "É menina! 💗" com confete

Todas as respostas vão para uma **planilha do Google Sheets** sua, com uma aba de resumo
(total de pessoas, quem vem, quem não vem, quem vai dar qual presente, placar dos palpites).

Não tem mensalidade nem servidor: o site é estático (HTML/CSS/JS) e o "backend" é um Google Apps Script gratuito.

```
index.html            → estrutura do convite
css/style.css         → visual (cores nas variáveis do topo)
js/config.js          → ⭐ TODOS os dados do evento: edite só este
js/app.js             → lógica (não precisa mexer)
apps-script/Codigo.gs → código que vai na planilha do Google
assets/               → favicon, imagem de prévia, música
ferramentas/og-image.html → gera a imagem de prévia do WhatsApp
```

---

## 1. Ver o convite no seu computador

```bash
cd Convite_Baby
python3 -m http.server 8000
```

Abra <http://localhost:8000> (no celular: use o modo responsivo do navegador, `F12` → ícone de celular).

> Sem a planilha configurada, o convite roda em **modo demonstração**: tudo funciona,
> mas as respostas ficam salvas só no seu navegador. Para zerar, abra o console (`F12`)
> e rode `localStorage.clear()`.

## 2. Personalizar

Edite **`js/config.js`**: nomes dos pais, **nomes pensados para o bebê** (`nomes: { menina, menino }`, aparecem no topo
como "Alice ou Théo"), a **frase da capa** (`convidamos`, a mesma para todos: o link é um só, sem nome de convidado),
data, endereço, WhatsApp, Pix, tabela de fraldas, lista de presentes, a lista de
**informações importantes** e o **versículo** do rodapé.

- **Ilustração do topo**: `assets/ursinho-baloes.webp` (aquarela gerada por IA, com fundo transparente; há também a versão `.png`). Pode trocar
  por outra arte PNG com fundo transparente em `ilustracao`. As nuvens são `assets/nuvem.webp`.

- **Data**: use o formato `'2027-02-20T15:00:00-03:00'` (o `-03:00` é o horário de Brasília).
- **Presentes**: cada item tem `id` (único, sem espaços), `emoji`, `nome`, `descricao`, `quantidade`
  e, se quiser, `link` (sugestão de loja). **Não mude o `id` depois de publicar**, porque é ele que liga a reserva ao item.
- **Seções**: em `secoes`, coloque `false` no que não quiser mostrar.
- **Cores**: no topo do `css/style.css` (`--azul`, `--rosa`, `--ouro`...).
- **Música**: coloque um `.mp3` em `assets/` e informe em `musica`. Ela começa a tocar quando o envelope
  é aberto (o navegador só deixa tocar depois de um toque) e o crédito em `musicaCredito` aparece no rodapé
  da tela inicial. A atual é **"Anunciação" na voz de Mariana Nolasco** (`assets/musica-anunciacao.mp3`,
  volume normalizado, com fade de entrada e saída, 112 kbps). Se trocar, use outro nome de arquivo: a pasta
  `assets/` fica em cache por 1 ano no navegador.
- **Pix**: `chave`, `tipo`, `titular` e `banco` (vazios ficam ocultos). `qr` é a imagem do QR code
  (`assets/pix-qr.png`) e `copiaECola` é o código que está dentro dele (o "Pix copia e cola" do app do banco).
  Deixe os dois vazios para mostrar só a chave.

## 3. Ligar a planilha do Google (confirmações, presentes e palpites)

1. Crie uma planilha nova em <https://sheets.new> (ex.: "Chá Revelação – Respostas").
2. Menu **Extensões → Apps Script**.
3. Apague o que estiver lá e cole todo o conteúdo de `apps-script/Codigo.gs`. Salve (💾).
4. No topo, selecione a função **`configurar`** e clique em **Executar**.
   O Google vai pedir autorização: *Revisar permissões → sua conta → Avançado → Acessar projeto (não seguro) → Permitir*.
   (Esse aviso aparece porque o script é seu e não foi verificado pelo Google. É normal.)
   Isso cria as abas **Resumo**, **Confirmações**, **Presentes** e **Palpites**.
5. Clique em **Implantar → Nova implantação** → engrenagem → **App da Web**:
   - *Executar como*: **Eu**
   - *Quem pode acessar*: **Qualquer pessoa**
6. Copie a **URL do app da Web** (termina em `/exec`) e cole em `apiUrl` no `js/config.js`.

Pronto: as respostas passam a cair na planilha.

> **Alterou o `Codigo.gs` depois?** Vá em *Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão → Implantar*.
> A URL continua a mesma.

**O que fica público e o que fica só na planilha:** o convite mostra só o placar dos palpites, quantos
de cada presente já foram escolhidos e os recados (nome + mensagem). Telefone, acompanhantes e
quem escolheu cada presente aparecem **só na planilha**.

## 4. Publicar (de graça)

> **Este convite está publicado em <https://charevelacaoantonellaoubenjamin.netlify.app/>** (Netlify, site
> `charevelacaoantonellaoubenjamin`). Para publicar uma mudança: `netlify deploy --prod --dir .` dentro da pasta
> (precisa da Netlify CLI logada). O repositório GitHub `DerickxP/convite-cha-revelacao` guarda o código e o
> endereço antigo do GitHub Pages redireciona para o oficial.

Outras opções, se quiser começar do zero:

**Netlify Drop (mais fácil, sem conta de programador)**
1. Acesse <https://app.netlify.com/drop>.
2. Arraste a pasta `Convite_Baby` inteira.
3. Ele gera um link do tipo `https://nome-aleatorio.netlify.app`. Dá para trocar o nome em *Site settings*.

**GitHub Pages**
1. Crie um repositório e envie os arquivos.
2. *Settings → Pages → Branch: main / root*.
3. Link: `https://seu-usuario.github.io/nome-do-repo/`.

**Vercel**: `npx vercel` dentro da pasta.

## 5. Prévia bonita no WhatsApp

Quando você manda o link, o WhatsApp mostra a imagem `assets/og-image.png`. Para isso funcionar:

1. No `index.html`, troque `content="assets/og-image.png"` pelo **endereço completo**, por exemplo:
   `content="https://cha-revelacao-ana-pedro.netlify.app/assets/og-image.png"`
2. Publique de novo.

Para **gerar a imagem de novo** com seus nomes e data (depois de editar o `config.js`), com o servidor do passo 1 rodando:

```bash
chromium --headless --hide-scrollbars --window-size=1200,630 --virtual-time-budget=5000 \
  --screenshot=assets/og-image.png http://localhost:8000/ferramentas/og-image.html
```

(No Windows/Mac dá para abrir `http://localhost:8000/ferramentas/og-image.html` no Chrome,
ajustar a janela para 1200×630 e tirar um print.)

> O WhatsApp guarda a prévia em cache. Se trocou a imagem, teste com `?v=2` no fim do link.

## 6. Mandar o convite no WhatsApp

O link é um só para todo mundo (sem nome de convidado): é só copiar e colar. Sugestão de mensagem:

```
Você é nosso convidado(a) especial para o Chá Revelação da Antonella ou do Benjamin! 🧸
Domingo, 10 de janeiro, às 11h.
Abra o convite aqui: https://charevelacaoantonellaoubenjamin.netlify.app/
```

Cada pessoa digita o próprio nome ao confirmar presença ou escolher um presente (o celular guarda o nome
para as próximas vezes).

## 7. Depois do chá: revelação 🎉

Em `js/config.js`, coloque `revelacao: 'menino'` ou `revelacao: 'menina'` e publique de novo.
O convite passa a abrir com "É menina! 💗" + confete, mostra o placar final dos palpites e, para quem votou
pelo mesmo celular, diz se acertou.
É um ótimo jeito de contar para quem não pôde ir.

---

## 8. Convite em realidade aumentada (WebAR) 🐻📱

Além do link normal, existe uma versão em **realidade aumentada**: a pessoa aponta a câmera do celular para o
**cartão impresso** e o convite "sai" dele: o ursinho flutua com os balões, as nuvens passam, os nomes e o
"BABY" aparecem, o envelope abre (com a música) e os cinco ícones ficam no ar. Tocar num ícone abre a tela
correspondente (presença, local, presentes, palpite, informações) numa folha por cima da câmera. Tudo roda
no navegador, sem instalar app, e as respostas vão para a mesma planilha.

```
ar.html                        → página da realidade aumentada (endereço /ar)
js/ar.js                       → cena 3D + ponte com o app.js (as telas são as do index.html, copiadas em tempo real)
css/ar.css                     → folha, mira, dicas
vendor/three, vendor/mindar    → three.js r160 e MindAR 1.2.5 (MIT), servidos daqui para não depender de CDN
assets/cartao-ar.png           → cartão impresso 10 × 15 cm (300 dpi), é ele que a câmera reconhece
assets/alvo.mind               → cartão compilado para o MindAR
assets/qr-ar.png               → QR code do cartão (leva para /ar)
ferramentas/cartao-ar.html     → modelo do cartão (nomes, data e título vêm do config.js)
ferramentas/gerar-cartao-ar.sh → gera QR + cartão + alvo
```

**Como funciona para o convidado:** escaneia o QR code do cartão com a câmera do celular → abre o link `/ar` →
toca em "Abrir câmera" → aponta de novo para o cartão. Quem não quiser usar a câmera tem o botão
"ver sem câmera", que abre o convite normal. Depois de abrir o envelope, o botão de foto guarda uma imagem
(câmera + convite 3D) para compartilhar.

**Testar no computador, sem câmera:** abra `http://localhost:8000/ar.html?simular`. A cena aparece sobre a
imagem do cartão, com a "câmera na mão" balançando; o mouse muda o ângulo.

**Testar no celular:** a câmera só funciona em **https** (ou localhost), então use o site publicado
(ou `netlify deploy --dir .` para gerar um endereço de rascunho). Aponte para o cartão impresso ou
para `assets/cartao-ar.png` aberto na tela de outro aparelho.

**Regenerar o cartão** (depois de mudar nomes, data ou endereço do site):

```bash
ferramentas/gerar-cartao-ar.sh          # QR + cartão + alvo (precisa de python3 + qrcode, node, Chromium e playwright-core)
node ferramentas/gerar-cartao-ar.mjs --so-cartao   # só o PNG do cartão
node ferramentas/gerar-cartao-ar.mjs --so-alvo     # só compilar o alvo
```

Se preferir, abra `ferramentas/compilar-alvo.html` pelo servidor local e compile pelo navegador.
Imprima `assets/cartao-ar.png` em papel fosco (brilho atrapalha a câmera) no tamanho 10 × 15 cm.
As posições em `js/ar.js` são as mesmas do `cartao-ar.html` (1 unidade 3D = 1181 px do cartão), então
se mexer no desenho do cartão, ajuste lá também.

### Dúvidas comuns

- **Quer apagar os testes?** Sem a planilha ligada (modo demonstração), nada sai do celular de quem testou:
  não há o que apagar do seu lado. Com a planilha ligada, abra o Apps Script, selecione a função **`limparTestes`**
  e clique em **Executar**: apaga todas as confirmações, presentes e palpites (ou apague só as linhas que quiser).
  Quem testou no celular volta a ver o convite "zerado" assim que a planilha é ligada; se o teste já foi
  com a planilha ligada, a pessoa usa *Alterar resposta* / *desfazer escolha*, ou limpa os dados do site no navegador.
- **A pessoa confirmou duas vezes?** A planilha atualiza a linha existente se o nome for igual.
- **Alguém quer trocar o presente?** No próprio aparelho aparece "desfazer escolha". Ou apague a linha na aba *Presentes*.
- **Duas pessoas clicaram no mesmo presente ao mesmo tempo?** O script trava a planilha durante a reserva. A segunda pessoa recebe "alguém acabou de escolher esse presente".
- **Quero mudar textos fixos** (ex.: "Confirmar presença", "Não poderei ir"): estão no `index.html`.
- **A pessoa abriu o convite pelo celular de outra pessoa?** O convite lembra a resposta por aparelho. Em "Alterar resposta" dá para confirmar outro nome.
