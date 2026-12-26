/* ==========================================================================
   Convite em realidade aumentada (WebAR)

   - O MindAR reconhece o cartão impresso (assets/alvo.mind) pela câmera do celular.
   - O three.js desenha o convite "saindo" do cartão: ursinho, nuvens, nomes, envelope,
     data e os cinco ícones.
   - As telas do convite (presença, local, presentes, palpite, informações) são as MESMAS
     do index.html: este arquivo copia o <main> de lá, carrega o js/app.js normal e só faz
     a ponte: toque no envelope/ícone 3D → clique no elemento escondido correspondente.
     As telas aparecem numa "folha" que sobe por cima da câmera.

   Dica de desenvolvimento: ar.html?simular mostra a cena sem câmera, sobre a imagem do cartão.
   ========================================================================== */
import * as THREE from 'three';

const VERSAO = '20261226';
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));
const C = window.CONVITE || {};
const SIMULAR = new URLSearchParams(location.search).has('simular');

// ------------------------------------------------------------------------
// Medidas. No MindAR, 1 unidade = largura do cartão. O cartão (ferramentas/cartao-ar.html)
// tem 1181 × 1772 px; as posições abaixo são as de lá, convertidas.
// ------------------------------------------------------------------------
const PX = 1181;
const ALTURA = 1772 / PX;
const u = (px) => px / PX;
const X = (pxEsquerda) => u(pxEsquerda) - 0.5; // x a partir da borda esquerda do cartão
const Y = (pxTopo) => ALTURA / 2 - u(pxTopo); // y a partir do topo (y cresce para cima)
const RES = 1400; // px por unidade nas texturas desenhadas
const F = (pxCartao) => Math.round((pxCartao * RES) / PX * 1.08); // fonte: px do cartão → px da textura (8% maior)

const estado = { iniciado: false, alvo: false, surgiu: false, envelopeAberto: false, musicaPausadaPeloAlvo: false };
let renderer, scene, camera, grupo;
let video = null;
let recursos = null;
let cena = null;
const tocaveis = []; // malhas que respondem ao toque (userData.acao nelas ou num pai)
const animacoes = []; // tweens em andamento
const vivos = []; // animações contínuas: função(t em segundos) chamada a cada quadro

// ------------------------------------------------------------------------
// 1. O convite de verdade: copia o index.html e carrega o app.js
// ------------------------------------------------------------------------
async function montarDOM() {
  const r = await fetch('index.html', { cache: 'no-store' });
  if (!r.ok) throw new Error('index.html: HTTP ' + r.status);
  const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
  const pegar = (sel) => {
    const n = doc.querySelector(sel);
    if (!n) throw new Error(`não achei "${sel}" no index.html`);
    return document.adoptNode(n);
  };
  document.body.prepend(pegar('body > svg')); // símbolos reutilizados (estrela, laço, gravata, mãozinha)
  document.body.append(pegar('#confete'), pegar('#btn-musica'));
  $('#btn-musica').addEventListener('click', (e) => { if (e.isTrusted) estado.musicaPausadaPeloAlvo = false; });
  $('#folha').append(pegar('main.convite'));
  for (const d of Array.from(doc.querySelectorAll('dialog'))) document.body.append(document.adoptNode(d));
  document.body.append(pegar('#toast'));
  const app = doc.querySelector('script[src^="js/app.js"]');
  return app ? app.getAttribute('src') : 'js/app.js';
}

function carregarApp(src) {
  // Sem #hash o app.js entende que está na capa e fica esperando o clique no envelope (que vem do 3D)
  history.replaceState(null, '', location.pathname + location.search);
  return new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => erro(new Error('não carregou ' + src));
    document.body.append(s);
  });
}

const subtelas = () => $$('.tela[data-tela]').filter((t) => t.dataset.tela !== 'capa' && t.dataset.tela !== 'inicio');

// O app.js navega com pushState (#presenca, #presentes...). Para "fechar a folha" voltar direto
// à cena, contamos quantas telas ele empilhou desde que a folha abriu.
let profundidade = 0;
let voltando = false; // true durante um popstate (botão voltar do navegador ou history.go)
let telaAtual = null;

function ligarHistorico() {
  // Registrado ANTES do app.js, para rodar antes do popstate dele
  window.addEventListener('popstate', () => {
    voltando = true;
    setTimeout(() => { voltando = false; }, 0);
  });
}

// A folha sobe quando o app.js mostra uma subtela e desce quando ele volta ao início
function ligarFolha() {
  const folha = $('#folha');
  const obs = new MutationObserver(() => {
    const visivel = subtelas().find((t) => !t.hidden);
    const nome = visivel ? visivel.dataset.tela : null;
    if (nome !== telaAtual) {
      if (!nome) profundidade = 0;
      else if (voltando) profundidade = Math.max(0, profundidade - 1);
      else profundidade++;
      telaAtual = nome;
      if (nome) folha.scrollTop = 0;
    }
    document.body.classList.toggle('folha-aberta', !!nome);
    if (nome) cancelarPausaMusica(); // com a folha aberta o cartão sai de vista de propósito
    else if (estado.iniciado && !estado.alvo) agendarPausaMusica();
  });
  for (const t of subtelas()) obs.observe(t, { attributes: true, attributeFilter: ['hidden'] });
  $('#folha-fechar').addEventListener('click', fecharFolha);
  // "Voltar" dentro da folha fecha a folha (em vez de voltar só uma tela no histórico)
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-voltar]');
    if (b && folha.contains(b)) {
      e.stopPropagation();
      e.preventDefault();
      fecharFolha();
    }
  }, true);
}

function fecharFolha() {
  if (!document.body.classList.contains('folha-aberta')) return;
  const direto = () => {
    history.replaceState({ app: true }, '', '#inicio');
    window.dispatchEvent(new PopStateEvent('popstate', { state: { app: true } }));
  };
  if (profundidade > 0) {
    history.go(-profundidade);
    // Se o histórico não bateu com a conta, fecha mesmo assim
    setTimeout(() => { if (document.body.classList.contains('folha-aberta')) direto(); }, 400);
  } else direto();
}

function atualizarDica() {
  if (!estado.iniciado) return;
  const d = $('#ar-dica');
  d.hidden = false;
  if (!estado.alvo) d.textContent = 'Aponte para o cartão do convite';
  else if (!estado.envelopeAberto) d.textContent = 'Toque no envelope';
  else d.textContent = 'Toque nos ícones para interagir';
}

function mostrarErro(e) {
  console.error(e);
  $('#ar-carregando').hidden = true;
  const semCamera = !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia;
  $('#ar-erro-texto').textContent = semCamera
    ? 'Este navegador não deixa usar a câmera por aqui. Abra o link no Safari (iPhone) ou no Chrome (Android).'
    : 'Não conseguimos abrir a câmera. Confira se você permitiu o acesso e tente de novo. Se não der, o convite também funciona sem câmera.';
  $('#ar-erro').hidden = false;
}

async function main() {
  for (const a of $$('#ar-link-plano, #ar-erro-plano, #ar-sem-camera')) a.href = './' + location.search.replace(/[?&]simular\b/, '');
  try {
    const app = await montarDOM();
    ligarHistorico();
    await carregarApp(app);
  } catch (e) {
    $('#ar-abertura').hidden = true;
    $('#ar-erro-texto').textContent = 'Não foi possível carregar o convite. Confira sua internet e tente de novo.';
    $('#ar-erro').hidden = false;
    console.error(e);
    return;
  }
  ligarFolha();
  $('#ar-abrir').addEventListener('click', iniciar);
  $('#ar-tentar').addEventListener('click', () => location.reload());
  $('#ar-foto').addEventListener('click', tirarFoto);
  if (SIMULAR) iniciar();
}

// ------------------------------------------------------------------------
// 2. Câmera + cena
// ------------------------------------------------------------------------
async function iniciar() {
  if (estado.iniciado) return;
  estado.iniciado = true;
  $('#ar-abertura').hidden = true;
  $('#ar-carregando').hidden = false;
  document.body.classList.add('ar-ativo');
  try {
    await prepararRecursos();
    if (SIMULAR) await iniciarSimulacao();
    else await iniciarMindAR();
    $('#ar-carregando').hidden = true;
    $('#ar-sem-camera').hidden = false;
    atualizarDica();
  } catch (e) {
    estado.iniciado = false;
    mostrarErro(e);
  }
}

async function prepararRecursos() {
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('400 64px Parisienne'),
    document.fonts.load('300 64px "Josefin Sans"'),
    document.fonts.load('600 64px Quicksand'),
  ]).catch(() => {});
  const [urso, nuvem] = await Promise.all([
    textura(C.ilustracao || 'assets/ursinho-baloes.webp'),
    textura('assets/nuvem.webp'),
  ]);
  recursos = { urso, nuvem };
}

async function iniciarMindAR() {
  $('#ar-carregando-texto').textContent = 'Preparando a câmera…';
  // O MindAR (2,5 MB) só é baixado quando a pessoa pede a câmera
  const { MindARThree } = await import('mindar-image-three');
  const mindar = new MindARThree({
    container: $('#camera'),
    imageTargetSrc: 'assets/alvo.mind?v=' + VERSAO,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
    filterMinCF: 0.0005, // suavização do rastreio (menor = mais estável)
    filterBeta: 0.01,
    warmupTolerance: 3,
    missTolerance: 20, // quadros sem ver o cartão antes de esconder a cena
    maxTrack: 1,
  });
  renderer = mindar.renderer;
  scene = mindar.scene;
  camera = mindar.camera;
  const ancora = mindar.addAnchor(0);
  await montarCena(ancora.group);
  ancora.onTargetFound = alvoEncontrado;
  ancora.onTargetLost = alvoPerdido;
  await mindar.start();
  video = mindar.video;
  // O MindAR também cria uma camada CSS3D por cima do canvas; ela não pode engolir os toques
  mindar.cssRenderer.domElement.style.pointerEvents = 'none';
  renderer.setAnimationLoop(loop);
  ligarToque($('#camera'));
  exporDepuracao();
}

// Sem câmera: a cena sobre a imagem do cartão, com a "câmera na mão" balançando
async function iniciarSimulacao() {
  $('#ar-carregando-texto').textContent = 'Montando a simulação…';
  const cont = $('#camera');
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfc5b6');
  camera = new THREE.PerspectiveCamera(42, 1, 0.01, 50);
  const g = new THREE.Group();
  scene.add(g);
  const cartao = plano(await textura('assets/cartao-ar.png'), 1, ALTURA, { transparent: false, depthWrite: true });
  cartao.position.z = -0.001;
  g.add(cartao);
  await montarCena(g);
  const redimensionar = () => {
    renderer.setSize(cont.clientWidth, cont.clientHeight);
    camera.aspect = cont.clientWidth / cont.clientHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', redimensionar);
  redimensionar();
  cont.append(renderer.domElement);
  let mx = 0;
  let my = 0;
  cont.addEventListener('pointermove', (e) => {
    mx = e.clientX / window.innerWidth - 0.5;
    my = e.clientY / window.innerHeight - 0.5;
  });
  vivos.push((t) => {
    camera.position.set(Math.sin(t * 0.5) * 0.12 + mx * 0.8, -0.3 + Math.cos(t * 0.4) * 0.08 - my * 0.8, 2.7);
    camera.lookAt(0, -0.05, 0);
  });
  renderer.setAnimationLoop(loop);
  ligarToque(cont);
  setTimeout(alvoEncontrado, 500);
  exporDepuracao();
}

// Ganchos para testes automatizados (ferramentas de desenvolvimento)
function exporDepuracao() {
  window.__ar = {
    estado,
    alvoEncontrado,
    alvoPerdido,
    cena: () => cena,
    executar,
    projetar(obj) {
      const v = new THREE.Vector3();
      obj.getWorldPosition(v);
      v.project(camera);
      const r = renderer.domElement.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
  };
}

function loop(agora) {
  atualizarAnimacoes(agora);
  if (grupo && grupo.visible) {
    const t = agora / 1000;
    for (const f of vivos) f(t);
  }
  renderer.render(scene, camera);
}

function alvoEncontrado() {
  estado.alvo = true;
  document.body.classList.add('alvo');
  retomarMusicaPeloAlvo();
  $('#ar-foto').hidden = false;
  if (!estado.surgiu) {
    estado.surgiu = true;
    surgir();
  }
  atualizarDica();
}

function alvoPerdido() {
  estado.alvo = false;
  document.body.classList.remove('alvo');
  agendarPausaMusica();
  atualizarDica();
}

// ------------------------------------------------------------------------
// Música: some o cartão, para a música (com tolerância para a mão tremer);
// volta o cartão, volta a música. A música em si é do app.js: a ponte é o
// botão #btn-musica. Pausa manual do convidado é respeitada (clique de verdade
// limpa a marca musicaPausadaPeloAlvo).
// ------------------------------------------------------------------------
const PAUSA_MUSICA_MS = 1500;
let pausaMusicaTimer = 0;

function cancelarPausaMusica() {
  clearTimeout(pausaMusicaTimer);
  pausaMusicaTimer = 0;
}

function agendarPausaMusica() {
  cancelarPausaMusica();
  pausaMusicaTimer = setTimeout(() => {
    pausaMusicaTimer = 0;
    if (estado.alvo || document.body.classList.contains('folha-aberta')) return;
    const btn = $('#btn-musica');
    if (btn && btn.classList.contains('tocando')) {
      btn.click(); // app.js pausa
      estado.musicaPausadaPeloAlvo = true;
    }
  }, PAUSA_MUSICA_MS);
}

function retomarMusicaPeloAlvo() {
  cancelarPausaMusica();
  if (!estado.musicaPausadaPeloAlvo) return;
  estado.musicaPausadaPeloAlvo = false;
  const btn = $('#btn-musica');
  if (btn && !btn.classList.contains('tocando')) btn.click(); // app.js toca de novo
}

// ------------------------------------------------------------------------
// 3. Toque: envelope e ícones 3D acionam o convite escondido
// ------------------------------------------------------------------------
function ligarToque(el) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let x0 = 0;
  let y0 = 0;
  el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
  el.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 14) return; // arrastou, não tocou
    if (document.body.classList.contains('folha-aberta')) { fecharFolha(); return; }
    if (!grupo || !grupo.visible) return;
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const alvos = tocaveis.filter(visivelNaArvore);
    const hits = ray.intersectObjects(alvos, false);
    if (!hits.length) return;
    let o = hits[0].object;
    while (o && !o.userData.acao) o = o.parent;
    if (o) executar(o.userData.acao);
  });
}

function visivelNaArvore(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

function executar(acao) {
  if (acao === 'envelope') { abrirEnvelope3D(); return; }
  const a = $(`#tela-inicio .icone[data-ir="${acao}"]`);
  if (a) a.click(); // app.js: irPara(acao) → a folha sobe com a tela
}

function abrirEnvelope3D() {
  if (estado.envelopeAberto) return;
  estado.envelopeAberto = true;
  $('#envelope').click(); // app.js: toca a música e abre o convite (coreografia escondida)
  const { env, selo, abaPivo } = cena;
  const y0 = env.userData.casa.y;
  selo.userData.ignorarFade = true;
  // selo solta → aba abre enquanto o envelope já desce → data e ícones sobem em cascata
  animar({ dur: 350, passo: (k) => { const s = 1 - 0.8 * k; selo.scale.set(s, s, 1); selo.rotation.z = -0.7 * k; selo.material.opacity = 1 - k; } });
  animar({ dur: 550, atraso: 150, ease: facilInOut, passo: (k) => { abaPivo.rotation.x = -Math.PI * k; } });
  animar({
    dur: 550,
    atraso: 300,
    passo: (k) => { env.position.y = y0 - 0.14 * k; env.scale.setScalar(1 - 0.06 * k); setOpacidade(env, 1 - k); },
    fim: () => { env.visible = false; },
  });
  mostrarMenu(450);
  const cred = $('#credito-musica');
  if (cred && !cred.hidden && cred.textContent) {
    $('#ar-credito').textContent = cred.textContent;
    $('#ar-credito').hidden = false;
  }
  atualizarDica();
}

// ------------------------------------------------------------------------
// 4. Foto: vídeo da câmera + cena 3D num JPG para compartilhar
// ------------------------------------------------------------------------
async function tirarFoto() {
  const cont = $('#camera');
  const W = cont.clientWidth;
  const H = cont.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const saida = document.createElement('canvas');
  saida.width = Math.round(W * dpr);
  saida.height = Math.round(H * dpr);
  const ctx = saida.getContext('2d');
  ctx.scale(dpr, dpr);
  if (video) {
    const rv = video.getBoundingClientRect();
    const rc = cont.getBoundingClientRect();
    ctx.drawImage(video, rv.left - rc.left, rv.top - rc.top, rv.width, rv.height);
  } else {
    ctx.fillStyle = '#cfc5b6';
    ctx.fillRect(0, 0, W, H);
  }
  renderer.render(scene, camera); // garante o quadro atual no canvas 3D
  ctx.drawImage(renderer.domElement, 0, 0, W, H);
  ctx.font = '600 14px Quicksand';
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 6;
  ctx.textAlign = 'center';
  ctx.fillText(`${C.titulo || 'Chá Revelação'} · ${nomesTexto()}`, W / 2, H - 16);

  const flash = $('#ar-flash');
  flash.classList.remove('ativo');
  void flash.offsetWidth;
  flash.classList.add('ativo');

  const blob = await new Promise((ok) => saida.toBlob(ok, 'image/jpeg', 0.92));
  const arquivo = new File([blob], 'cha-revelacao.jpg', { type: 'image/jpeg' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      await navigator.share({ files: [arquivo], title: C.titulo || 'Chá Revelação' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = arquivo.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
  } catch { /* a pessoa cancelou o compartilhamento */ }
}

function nomesTexto() {
  const n = C.nomes || {};
  if (C.revelacao === 'menina') return n.menina || 'Menina';
  if (C.revelacao === 'menino') return n.menino || 'Menino';
  return `${n.menina || 'Menina'} ou ${n.menino || 'Menino'}`;
}

// ------------------------------------------------------------------------
// 5. Animações (tweens simples, baseados no tempo)
// ------------------------------------------------------------------------
const facil = (t) => 1 - Math.pow(1 - t, 3);
const facilInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const salto = (t) => 1 + 2.3 * Math.pow(t - 1, 3) + 1.3 * Math.pow(t - 1, 2); // passa um pouco do ponto e volta

function animar({ dur, atraso = 0, ease = facil, passo, fim }) {
  return new Promise((ok) => {
    animacoes.push({ ini: null, dur, atraso, ease, passo, fim: () => { if (fim) fim(); ok(); } });
  });
}

function atualizarAnimacoes(agora) {
  for (let i = animacoes.length - 1; i >= 0; i--) {
    const a = animacoes[i];
    if (a.ini === null) a.ini = agora + a.atraso;
    if (agora < a.ini) continue;
    const t = Math.min(1, (agora - a.ini) / a.dur);
    a.passo(a.ease(t), t);
    if (t >= 1) {
      animacoes.splice(i, 1);
      a.fim();
    }
  }
}

function setOpacidade(obj, k) {
  obj.traverse((m) => {
    if (m.material && !m.userData.ignorarFade) m.material.opacity = k * (m.userData.opacidadeBase ?? 1);
  });
}

// Entrada de um elemento: sobe, cresce e aparece. Depois disso ele fica "vivo" (animação contínua).
function entrada(obj, atraso, { dy = 0.1, de = 0.7, dur = 800, ease = facil } = {}) {
  const casa = obj.userData.casa;
  const base = obj.userData.escala ?? 1; // sprites (estrelas) têm escala própria
  obj.visible = true;
  setOpacidade(obj, 0);
  return animar({
    dur,
    atraso,
    ease,
    passo: (k, t) => {
      obj.position.y = casa.y - dy * (1 - k);
      const s = base * (de + (1 - de) * k);
      obj.scale.set(s, s, obj.scale.z);
      setOpacidade(obj, Math.min(1, t * 2.2));
    },
    fim: () => {
      obj.position.y = casa.y;
      obj.scale.set(base, base, obj.scale.z);
      setOpacidade(obj, 1);
      obj.userData.vivo = true;
    },
  });
}

// O cartão foi reconhecido pela primeira vez: tudo surge em cascata
function surgir() {
  const { papel, urso, nuvens, estrelas, textos, env } = cena;
  entrada(papel, 0, { dy: 0, de: 0.97, dur: 500 });
  nuvens.forEach((n, i) => entrada(n, i * 70, { dy: 0.02, de: 0.85, dur: 700 }));
  estrelas.forEach((e, i) => entrada(e, 200 + i * 40, { dy: 0, de: 0.2, dur: 500 }));
  entrada(urso, 150, { dy: 0.2, de: 0.55, dur: 950, ease: salto });
  const ordem = ['menina', 'ou', 'menino', 'baby', 'quem', 'pre', 'titulo'];
  const atrasos = { menina: 520, ou: 600, menino: 520, baby: 680, quem: 800, pre: 900, titulo: 960 };
  for (const k of ordem) if (textos[k]) entrada(textos[k], atrasos[k], { dy: 0.05, de: 0.8, dur: 700 });
  entrada(env, 1150, { dy: 0.12, de: 0.5, dur: 900, ease: salto });
}

// Envelope aberto: data e ícones
function mostrarMenu(atraso) {
  const { data, icones } = cena;
  entrada(data, atraso, { dy: 0.06, de: 0.8, dur: 650 });
  icones.forEach((ic, i) => entrada(ic, atraso + 120 + i * 110, { dy: 0.07, de: 0.5, dur: 650, ease: salto }));
}

// ------------------------------------------------------------------------
// 6. Cena 3D
// ------------------------------------------------------------------------
const textura = (src) => new Promise((ok, erro) => {
  new THREE.TextureLoader().load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, () => erro(new Error('imagem não carregou: ' + src)));
});

function plano(tex, largura, altura, extra = {}) {
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, ...extra });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largura, altura), mat);
  m.userData.opacidadeBase = 1;
  m.userData.largura = largura;
  m.userData.altura = altura;
  return m;
}

// Posiciona, guarda a "casa" (posição de descanso) e deixa invisível até a entrada
function colocar(obj, x, y, z, ordem = 0) {
  obj.position.set(x, y, z);
  obj.userData.casa = { x, y, z };
  obj.userData.escala = obj.scale.x;
  obj.visible = false;
  const base = Math.round(z * 1000) + ordem;
  obj.traverse((o) => { o.renderOrder = base + (o.userData.ordem || 0); });
  return obj;
}

async function montarCena(g) {
  grupo = g;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  recursos.urso.anisotropy = aniso;
  recursos.nuvem.anisotropy = aniso;

  // ---------- Papel: cobre o cartão impresso para o convite "vivo" ficar limpo em cima ----------
  const papel = plano(tex(canvasPapel()), 1 - 2 * u(53), ALTURA - 2 * u(53));
  colocar(papel, 0, 0, 0.004);
  g.add(papel);

  // ---------- Ursinho com balões (sobre o do cartão, 10% maior e flutuando) ----------
  const img = recursos.urso.image;
  const ursoW = u(440) * 1.06;
  const urso = plano(recursos.urso, ursoW, (ursoW * img.height) / img.width);
  colocar(urso, 0, Y(80 + 769 / 2 - 25), 0.16);
  g.add(urso);

  // ---------- Nuvens em volta, em profundidades diferentes ----------
  const nuvens = [
    { x: -0.46, y: 0.6, z: 0.08, w: 0.24, vel: 0.25 },
    { x: 0.47, y: 0.5, z: 0.12, w: 0.2, vel: 0.2 },
    { x: -0.47, y: 0.08, z: 0.2, w: 0.2, vel: 0.3 },
    { x: 0.48, y: -0.12, z: 0.06, w: 0.22, vel: 0.22 },
    { x: -0.44, y: -0.5, z: 0.14, w: 0.22, vel: 0.28 },
    { x: 0.45, y: -0.62, z: 0.1, w: 0.2, vel: 0.24 },
  ].map((n, i) => {
    const m = plano(recursos.nuvem, n.w, (n.w * 347) / 600);
    m.userData.opacidadeBase = 0.92;
    m.userData.vel = n.vel;
    colocar(m, n.x, n.y, n.z, i);
    g.add(m);
    return m;
  });

  // ---------- Estrelinhas (sprites: sempre viradas para a câmera) ----------
  const estrelaTex = tex(canvasEstrela());
  const estrelas = [
    [-0.3, 0.55], [0.32, 0.6], [-0.4, 0.28], [0.42, 0.22], [-0.36, -0.22], [0.38, -0.3], [-0.2, -0.72], [0.22, -0.74],
  ].map(([x, y], i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: estrelaTex, transparent: true, depthWrite: false }));
    const tam = 0.028 + (i % 3) * 0.006;
    s.scale.set(tam, tam, 1);
    s.userData.opacidadeBase = 0.9;
    colocar(s, x, y, 0.1, i);
    g.add(s);
    return s;
  });

  // ---------- Textos do topo (os mesmos do cabeçalho do site) ----------
  const revelado = document.body.classList.contains('revelado');
  const textos = {};
  const nomeMenina = $('#nome-menina');
  const nomeMenino = $('#nome-menino');
  const nomeOpts = (n) => (revelado ? { familia: 'Parisienne', tam: 80, cor: '#7a6756' } : { familia: 'Parisienne', tam: 64, cor: '#a3917f' });
  if (nomeMenina && !nomeMenina.classList.contains('oculto')) {
    textos.menina = planoTexto(tex, nomeMenina.textContent, nomeOpts());
    colocar(textos.menina, X(225) + textos.menina.userData.largura / 2, Y(466), 0.19);
  }
  if (!revelado) {
    textos.ou = planoTexto(tex, $('#cab-ou').textContent || 'ou', { familia: 'Parisienne', tam: 49, cor: '#7a6756', fundo: 'rgba(251,248,242,.82)' });
    colocar(textos.ou, X(622) + textos.ou.userData.largura / 2, Y(432), 0.2);
  }
  if (nomeMenino && !nomeMenino.classList.contains('oculto')) {
    textos.menino = planoTexto(tex, nomeMenino.textContent, nomeOpts());
    colocar(textos.menino, X(956) - textos.menino.userData.largura / 2, Y(466), 0.19);
  }
  textos.baby = planoBaby(tex);
  colocar(textos.baby, X(590.5 + 28), Y(616), 0.03);
  const quem = $('#cab-quem');
  if (quem && quem.textContent.trim()) {
    textos.quem = planoTexto(tex, quem.textContent.trim(), { familia: 'Josefin Sans', peso: 300, tam: 31, cor: revelado ? '#7a6756' : '#a3917f', espaco: 0.04 });
    colocar(textos.quem, X(949) - textos.quem.userData.largura / 2, Y(730), 0.19);
  }
  const pre = $('[data-convidamos]');
  textos.pre = planoTexto(tex, (pre ? pre.textContent : 'Convidamos você para o').toUpperCase(), { familia: 'Josefin Sans', peso: 300, tam: 30, cor: '#a3917f', espaco: 0.14, maxLargura: 0.92 });
  colocar(textos.pre, 0, Y(896), 0.06);
  textos.titulo = planoTexto(tex, C.titulo || 'Chá Revelação', { familia: 'Parisienne', tam: 118, cor: '#7a6756', maxLargura: 0.95 });
  colocar(textos.titulo, 0, Y(971), 0.065);
  for (const t of Object.values(textos)) g.add(t);

  // ---------- Data (aparece quando o envelope abre) ----------
  const cData = canvasData({
    mes: $('#data-mes').textContent,
    semana: $('#data-semana').textContent,
    dia: $('#data-dia').textContent,
    hora: $('#data-hora').textContent,
  });
  const data = plano(tex(cData), cData.width / RES, cData.height / RES);
  colocar(data, 0, Y(1090), 0.06);
  g.add(data);

  // ---------- Envelope (flutua sobre o QR code do cartão) ----------
  const envelope = montarEnvelope(tex, u(420) * 1.05, revelado);
  colocar(envelope.g, 0, Y(1350), 0.2);
  g.add(envelope.g);

  // ---------- Ícones (os mesmos do index.html; os desligados no config nem existem aqui) ----------
  const toqueSvg = $('#toque') ? $('#toque').innerHTML : '';
  const ancoras = $$('#tela-inicio .icone').filter((a) => !a.hidden);
  const posicoes = distribuir(ancoras.length);
  const icones = [];
  for (const [i, a] of ancoras.entries()) {
    const c = await canvasIcone(a.querySelector('.icone-bola > svg:first-child').innerHTML, a.querySelector('.icone-rotulo').textContent, toqueSvg);
    const m = plano(tex(c), c.width / RES, c.height / RES);
    m.userData.acao = a.dataset.ir;
    const [dx, linha] = posicoes[i];
    colocar(m, dx, Y(1365) - linha * 0.255, 0.18, i + 1);
    tocaveis.push(m);
    icones.push(m);
    g.add(m);
  }

  // ---------- Animações contínuas (só depois que cada elemento "entrou") ----------
  vivos.push((t) => {
    if (urso.userData.vivo) {
      urso.rotation.z = Math.sin(t * 0.9) * 0.012;
      urso.position.y = urso.userData.casa.y + Math.sin(t * 0.9) * 0.006;
    }
    nuvens.forEach((n, i) => {
      if (n.userData.vivo) n.position.x = n.userData.casa.x + Math.sin(t * n.userData.vel + i) * 0.025;
    });
    estrelas.forEach((e, i) => {
      if (e.userData.vivo) e.material.opacity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 1.7));
    });
    if (envelope.g.userData.vivo && !estado.envelopeAberto) {
      envelope.g.position.y = envelope.g.userData.casa.y + Math.sin(t * 1.57) * 0.01;
    }
    icones.forEach((ic, i) => {
      if (ic.userData.vivo) {
        const s = 1 + 0.03 * Math.sin(t * 1.75 - i * 1.2);
        ic.scale.set(s, s, 1);
      }
    });
  });

  cena = { papel, urso, nuvens, estrelas, textos, data, env: envelope.g, selo: envelope.selo, abaPivo: envelope.abaPivo, icones };
}

// Linhas de até 3 ícones: 5 → 3 + 2, 4 → 2 + 2, 3 → 3...
function distribuir(n) {
  const linhas = n <= 3 ? [n] : n === 4 ? [2, 2] : [3, n - 3];
  const pos = [];
  linhas.forEach((qtd, linha) => {
    for (let i = 0; i < qtd; i++) pos.push([(i - (qtd - 1) / 2) * 0.27, linha]);
  });
  return pos;
}

// ------------------------------------------------------------------------
// 7. Desenhos em canvas que viram texturas
// ------------------------------------------------------------------------
function fonte(familia, peso, tam) {
  return `${peso} ${tam}px ${/\s/.test(familia) ? `"${familia}"` : familia}`;
}

function medir(ctx, texto, espaco) {
  if (!espaco) return ctx.measureText(texto).width;
  let w = 0;
  for (const ch of texto) w += ctx.measureText(ch).width + espaco;
  return w - espaco;
}

function escrever(ctx, texto, x, y, espaco) {
  if (!espaco) { ctx.fillText(texto, x, y); return; }
  for (const ch of texto) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + espaco;
  }
}

function arredondado(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Texto numa textura. tam = tamanho no cartão (px); espaco = letter-spacing em "em"; maxLargura em unidades.
function planoTexto(tex, texto, { familia, peso = 400, tam, cor, espaco = 0, fundo = null, maxLargura = 0 }) {
  let px = F(tam);
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const medida = () => { ctx.font = fonte(familia, peso, px); return medir(ctx, texto, espaco * px); };
  let largura = medida();
  if (maxLargura && largura > maxLargura * RES) {
    px = Math.floor((px * maxLargura * RES) / largura);
    largura = medida();
  }
  const pad = Math.round(px * 0.25);
  c.width = Math.ceil(largura + pad * 2);
  c.height = Math.ceil(px * 1.45 + pad);
  ctx.font = fonte(familia, peso, px);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (fundo) {
    ctx.fillStyle = fundo;
    arredondado(ctx, 0, c.height * 0.1, c.width, c.height * 0.8, Math.round(px * 0.3));
    ctx.fill();
  }
  ctx.fillStyle = cor;
  escrever(ctx, texto, pad, c.height / 2 + px * 0.04, espaco * px);
  return plano(tex(c), c.width / RES, c.height / RES);
}

// "BA   BY" com o vão onde fica o ursinho, como no cabeçalho do site
function planoBaby(tex) {
  const px = F(151);
  const espaco = px * 0.2;
  const vao = Math.round((180 * RES) / PX);
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = fonte('Josefin Sans', 300, px);
  const w1 = medir(ctx, 'BA', espaco);
  const w2 = medir(ctx, 'BY', espaco);
  c.width = Math.ceil(w1 + vao + w2 + espaco * 2);
  c.height = Math.ceil(px * 1.3);
  ctx.font = fonte('Josefin Sans', 300, px);
  ctx.fillStyle = '#c4ae8a';
  ctx.textBaseline = 'middle';
  escrever(ctx, 'BA', 0, c.height / 2 + px * 0.06, espaco);
  escrever(ctx, 'BY', w1 + espaco + vao, c.height / 2 + px * 0.06, espaco);
  return plano(tex(c), c.width / RES, c.height / RES);
}

// Fundo bege com cantos arredondados, igual ao do cartão (fica por cima do cartão impresso)
function canvasPapel() {
  const W = 600;
  const H = Math.round(W * ALTURA);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(W / 2, H * 0.32, 10, W / 2, H * 0.32, H * 0.8);
  g.addColorStop(0, '#fffdf9');
  g.addColorStop(0.55, '#fbf8f2');
  g.addColorStop(1, '#f3ece0');
  arredondado(ctx, 0, 0, W, H, 14);
  ctx.fillStyle = g;
  ctx.fill();
  return c;
}

function canvasEstrela() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e3d6bf';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 12 : 30;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

// Bloco da data: mês | Domingo / dia | hora (como na tela principal do site)
function canvasData({ mes, semana, dia, hora }) {
  const W = 620;
  const H = 150;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [x, txt] of [[W * 0.18, mes], [W * 0.82, hora]]) {
    ctx.strokeStyle = '#dccfb7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 92, H / 2 - 27);
    ctx.lineTo(x + 92, H / 2 - 27);
    ctx.moveTo(x - 92, H / 2 + 27);
    ctx.lineTo(x + 92, H / 2 + 27);
    ctx.stroke();
    ctx.fillStyle = '#a3917f';
    ctx.font = fonte('Josefin Sans', 300, 28);
    ctx.textAlign = 'left';
    const w = medir(ctx, txt, 2.4);
    escrever(ctx, txt, x - w / 2, H / 2 + 2, 2.4);
    ctx.textAlign = 'center';
  }
  ctx.fillStyle = '#7a6756';
  ctx.font = fonte('Parisienne', 400, 38);
  ctx.fillText(semana, W / 2, 30);
  ctx.fillStyle = '#c4ae8a';
  ctx.font = fonte('Josefin Sans', 300, 86);
  ctx.fillText(dia, W / 2, 98);
  return c;
}

// ---------- Envelope: corpo + aba (que gira) + selo ----------
function canvasEnvelopeCorpo() {
  const W = 600;
  const H = 400;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  arredondado(ctx, 0, 0, W, H, 16);
  ctx.fillStyle = '#c9bb9e';
  ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.1)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fffdf9';
  arredondado(ctx, W * 0.06, H * 0.07, W * 0.88, H * 0.88, 10);
  ctx.fill();
  ctx.restore();
  ctx.save();
  arredondado(ctx, 0, 0, W, H, 16);
  ctx.clip();
  let g = ctx.createLinearGradient(0, 0, W * 0.6, H);
  g.addColorStop(0, '#ebe3d0');
  g.addColorStop(1, '#d8ccb1');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W / 2, H * 0.54);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  g = ctx.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0, '#dacdb2');
  g.addColorStop(1, '#e9e0cc');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(W / 2, H * 0.48);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return c;
}

function canvasEnvelopeAba() {
  const W = 600;
  const H = 240;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#e8dfcb');
  g.addColorStop(1, '#cfc1a3');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W / 2, H);
  ctx.closePath();
  ctx.fill();
  return c;
}

function canvasSelo(revelado) {
  const S = 220;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2;
  const r = S * 0.42;
  ctx.save();
  ctx.shadowColor = 'rgba(110,80,70,.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  const g = ctx.createRadialGradient(cx - r * 0.25, cx - r * 0.35, r * 0.1, cx, cx, r);
  g.addColorStop(0, '#d9bfb2');
  g.addColorStop(0.7, '#b7978a');
  g.addColorStop(1, '#a8887b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cx, r * 1.02, r * 0.98, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,.2)';
  ctx.beginPath();
  ctx.arc(cx, cx, r - 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(120,90,80,.15)';
  ctx.beginPath();
  ctx.arc(cx, cx, r - 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff8f2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (revelado) {
    ctx.font = fonte('Quicksand', 700, 70);
    ctx.fillText('♥', cx, cx + 4);
  } else {
    ctx.font = fonte('Parisienne', 400, 40);
    ctx.fillText('Clique', cx, cx - 18);
    ctx.fillText('aqui!', cx, cx + 22);
  }
  return c;
}

function montarEnvelope(tex, w, revelado) {
  const h = (w * 2) / 3;
  const g = new THREE.Group();
  g.userData.acao = 'envelope';
  const corpo = plano(tex(canvasEnvelopeCorpo()), w, h);
  corpo.userData.ordem = 0;
  g.add(corpo);
  const abaPivo = new THREE.Group();
  abaPivo.position.set(0, h / 2, 0.003);
  g.add(abaPivo);
  const aba = plano(tex(canvasEnvelopeAba()), w, h * 0.6, { side: THREE.DoubleSide });
  aba.position.y = -h * 0.3;
  aba.userData.ordem = 2;
  abaPivo.add(aba);
  const selo = plano(tex(canvasSelo(revelado)), w * 0.32, w * 0.32);
  selo.position.set(0, h * (0.5 - 0.58), 0.006);
  selo.userData.ordem = 4;
  g.add(selo);
  tocaveis.push(corpo, aba, selo);
  return { g, corpo, aba, abaPivo, selo };
}

// ---------- Ícone redondo (como .icone-bola do site) + rótulo ----------
function imagemSvg(svg) {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error('svg inválido'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

async function canvasIcone(svgInterno, rotulo, toqueSvg) {
  const W = 300;
  const H = 400;
  const R = 108;
  const cx = W / 2;
  const cy = 122;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.shadowColor = 'rgba(120,100,75,.28)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#fffdf9';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(cx, cy - R * 0.3, 4, cx, cy, R);
  g.addColorStop(0, '#fffdf9');
  g.addColorStop(1, '#efe6d8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, R - 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#dccfb7';
  ctx.beginPath();
  ctx.arc(cx, cy, R - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="104" height="104">
    <style>path,circle,rect{fill:none;stroke:#a08c76;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.cheio{fill:#a08c76;stroke:none}.traco-claro{stroke:#fff;stroke-width:1.4}</style>
    ${svgInterno}</svg>`;
  ctx.drawImage(await imagemSvg(svg), cx - 52, cy - 52, 104, 104);

  if (toqueSvg) {
    const toque = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="44" height="44">
      <circle cx="12" cy="12" r="11.2" fill="#fffdf9" stroke="#e8dfcf" stroke-width="1"/>
      <g transform="translate(3.6 3.6) scale(0.7)" fill="none" stroke="#a08c76" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${toqueSvg}</g></svg>`;
    ctx.drawImage(await imagemSvg(toque), cx + R - 50, cy + R - 46, 44, 44);
  }

  ctx.fillStyle = '#a3917f';
  ctx.font = fonte('Josefin Sans', 300, 27);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const palavras = rotulo.trim().split(/\s+/);
  const linhas = palavras.length > 2 ? [palavras.slice(0, -1).join(' '), palavras.at(-1)] : palavras;
  linhas.forEach((l, i) => ctx.fillText(l, cx, cy + R + 24 + i * 32));
  return c;
}

main();
