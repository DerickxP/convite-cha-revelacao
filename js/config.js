/* ==========================================================================
   CONFIGURAÇÃO DO CONVITE
   Para personalizar o convite, edite só este arquivo.
   ========================================================================== */
window.CONVITE = {
  // ---------- Quem convida ----------
  pais: 'Derick & Eduarda',

  // Nomes pensados para o bebê (aparecem como "Alice ou Théo" no topo).
  // Deixe '' nos dois para mostrar "Menina ou Menino".
  nomes: { menina: 'Antonella', menino: 'Bernardo' },

  titulo: 'Chá Revelação',
  // Frase acima do título, na capa e no topo (a mesma para todos os convidados)
  convidamos: 'Convidamos você para o',
  // Recadinho na tela principal (escrito como se fosse o bebê falando)
  mensagem: 'Papai e Mamãe estão muito felizes com a minha chegada e querem compartilhar esse momento com você!',

  // Versículo/frase no rodapé da tela principal. Deixe texto '' para ocultar.
  versiculo: {
    texto: 'Por este filho orava eu, e o Senhor ouviu a minha oração.',
    referencia: '1 Samuel 1:27',
  },

  // ---------- Quando ----------
  // Formato: AAAA-MM-DDTHH:MM:SS-03:00  (o -03:00 é o fuso de Brasília)
  data: '2027-01-10T11:00:00-03:00',
  duracaoHoras: 4,
  fuso: 'America/Sao_Paulo',
  confirmarAte: '2027-01-03', // prazo para confirmar presença ('' para ocultar)

  // ---------- Onde ----------
  local: {
    // nome: aparece em destaque. Se o lugar tiver nome (salão, sítio, casa de alguém),
    // coloque aqui e deixe o endereço completo em 'endereco'.
    nome: 'Rua Paris, 3416',
    endereco: 'Cuités, Campina Grande - PB',
    complemento: '', // ex.: 'Estacionamento no local' ('' para ocultar)
    busca: '', // texto para o mapa; se vazio, usa "nome, endereço"
  },

  // Tela "Informações importantes": um item por linha
  informacoes: [
    'Venha de branco, bege ou off white.',
    'A revelação acontece às 11h, não se atrase!',
    'Se puder, traga um pacote de fraldas. Ao confirmar presença, você descobre o tamanho.',
  ],

  // WhatsApp dos papais: só números, com 55 + DDD ('' = sem botão de WhatsApp)
  whatsapp: '',

  // ---------- Pix ----------
  pix: {
    chave: '2cfa4285-1ed0-4c25-a1f8-6a52a8fbf80f',
    tipo: 'aleatória', // aparece como "Chave (aleatória)"
    titular: 'Derick Gutemberg Barbosa Portela', // nome que aparece para quem for pagar ('' para ocultar)
    banco: 'Nubank', // '' para ocultar
    // QR code do Pix (imagem em assets/) e o código "copia e cola" que ele contém. '' para não mostrar.
    qr: 'assets/pix-qr.png',
    copiaECola: '00020126580014BR.GOV.BCB.PIX01362cfa4285-1ed0-4c25-a1f8-6a52a8fbf80f5204000053039865802BR5924Derick Gutemberg Barbosa6009SAO PAULO62140510gRNoJoHTDB630438EF',
    texto: 'Prefere contribuir com qualquer valor? Ficaremos muito felizes!',
  },

  // ---------- Fraldas pela inicial do nome ----------
  // Depois de confirmar presença, a pessoa vê o pedido com o tamanho calculado pelo nome dela.
  fraldas: {
    pedido: 'Se puder, traga um pacote de fraldas',
    carinho: 'Sua presença já é o nosso maior presente 💕',
    // texto e tabela completa: só aparecem na tela de presentes, se ela estiver ligada
    texto: 'Se puder, traga também um pacote de fraldas. O tamanho vai pela inicial do seu nome:',
    tabela: [
      { de: 'A', ate: 'F', tamanho: 'P' },
      { de: 'G', ate: 'M', tamanho: 'M' },
      { de: 'N', ate: 'S', tamanho: 'G' },
      { de: 'T', ate: 'Z', tamanho: 'M' },
    ],
  },

  // ---------- Lista de presentes ----------
  // id: identificador único (sem espaços). NÃO mude o id depois de publicar.
  // quantidade: quantas pessoas podem escolher o mesmo item.
  // link: opcional, sugestão de loja/modelo.
  presentes: [
    { id: 'lencos', emoji: '🧻', nome: 'Lenços umedecidos', descricao: 'Pacote grande, sem perfume', quantidade: 8 },
    { id: 'pomada', emoji: '🧴', nome: 'Pomada para assaduras', descricao: 'Qualquer marca', quantidade: 4 },
    { id: 'bodies', emoji: '👕', nome: 'Kit de bodies', descricao: 'Tamanho RN ou P, cores neutras', quantidade: 4 },
    { id: 'mijao', emoji: '👖', nome: 'Kit de mijões', descricao: 'Tamanho P', quantidade: 3 },
    { id: 'meias', emoji: '🧦', nome: 'Kit de meias e luvas', descricao: 'Tamanho RN', quantidade: 3 },
    { id: 'manta', emoji: '🧣', nome: 'Manta macia', descricao: 'Algodão ou soft', quantidade: 2 },
    { id: 'toalha', emoji: '🛁', nome: 'Toalha com capuz', descricao: 'Fralda ou felpuda', quantidade: 3 },
    { id: 'lencol', emoji: '🛏️', nome: 'Jogo de lençol de berço', descricao: 'Berço padrão', quantidade: 2 },
    { id: 'higiene', emoji: '🪮', nome: 'Kit higiene', descricao: 'Pente, escova e cortador de unhas', quantidade: 1 },
    { id: 'mamadeiras', emoji: '🍼', nome: 'Kit de mamadeiras', descricao: 'Bico ortodôntico', quantidade: 1 },
    { id: 'banheira', emoji: '🫧', nome: 'Banheira', descricao: 'Com suporte', quantidade: 1 },
    { id: 'mobile', emoji: '🌙', nome: 'Móbile para berço', descricao: 'Tons neutros', quantidade: 1 },
  ],

  // ---------- Extras ----------
  // Ilustração do topo (pode trocar por um PNG com fundo transparente)
  ilustracao: 'assets/ursinho-baloes.webp',

  // Música de fundo: coloque um .mp3 em assets/ e informe o caminho. '' = sem música.
  // Começa a tocar quando a pessoa abre o envelope; há um botão para pausar.
  musica: 'assets/musica-anunciacao.mp3',
  // Crédito da música, mostrado no rodapé da tela inicial ('' para ocultar).
  musicaCredito: '"Anunciação" · Mariana Nolasco',

  // URL do Google Apps Script (ver README). Vazio = MODO DEMONSTRAÇÃO
  // (as respostas ficam só no navegador, para testar).
  apiUrl: 'https://script.google.com/macros/s/AKfycbzd6WhKmWejjLmKzReqNgY0hniKZoCFGuYZXSRiwCWki92WMwivmjUk73MEd3guw-Ec/exec',

  // Depois do chá: coloque 'menino' ou 'menina' para o convite mostrar a revelação.
  revelacao: '',

  // Liga/desliga botões e partes do convite
  secoes: {
    presenca: true, // botão "Confirmar presença"
    local: true, // botão "Localização"
    presentes: false, // botão "Sugestões de presentes" (desligado: os mimos ficam para o chá de fraldas)
    palpite: true, // botão "Menino ou menina?"
    info: true, // botão "Informações importantes"
    contagem: true, // contagem regressiva (dentro de Informações)
    fraldas: true, // pedido de fralda depois de confirmar presença
    pix: false, // Pix (dentro de Presentes)
    recados: true, // mural de recados (dentro de Presença)
  },
};
