/* ==========================================================================
   Convite digital · Chá Revelação
   Toda a personalização fica em js/config.js. Aqui não precisa mexer.
   ========================================================================== */
(() => {
  'use strict';

  const C = window.CONVITE || {};
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));
  const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const secaoAtiva = (nome) => !C.secoes || C.secoes[nome] !== false;
  const TELAS = ['capa', 'inicio', 'presenca', 'local', 'presentes', 'palpite', 'info'];

  // ------------------------------------------------------------------------
  // Utilidades
  // ------------------------------------------------------------------------
  // O que a pessoa fez neste aparelho (presença, presente, palpite). Separado por modo:
  // testes feitos sem planilha (demonstração) somem sozinhos quando a planilha é ligada.
  const PREFIXO = 'convite:' + (C.apiUrl ? 'real' : 'demo') + ':' + (C.data || '') + ':';
  const local = {
    get(chave, padrao) {
      try {
        const v = localStorage.getItem(PREFIXO + chave);
        return v === null ? padrao : JSON.parse(v);
      } catch { return padrao; }
    },
    set(chave, valor) {
      try { localStorage.setItem(PREFIXO + chave, JSON.stringify(valor)); } catch { /* modo privado */ }
    },
  };

  const normalizar = (s) =>
    String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
  const primeiroNome = (s) => String(s || '').trim().split(/\s+/)[0] || '';
  const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const pegar = (obj, caminho) => caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

  function el(tag, attrs = {}, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const f of filhos.flat()) if (f != null && f !== false) n.append(f);
    return n;
  }

  const dataEvento = new Date(C.data);
  const fimEvento = new Date(dataEvento.getTime() + (C.duracaoHoras || 4) * 3600e3);
  const fmt = (opcoes, data = dataEvento) =>
    new Intl.DateTimeFormat('pt-BR', { timeZone: C.fuso || 'America/Sao_Paulo', ...opcoes }).format(data);
  const horaTexto = () => {
    const [h, m] = fmt({ hour: '2-digit', minute: '2-digit', hour12: false }).split(':');
    return `${Number(h)}h${m}`;
  };
  const revelado = C.revelacao === 'menino' || C.revelacao === 'menina';
  const encerrado = () => Date.now() >= fimEvento || revelado;

  // ------------------------------------------------------------------------
  // Toast, confete, janelinhas
  // ------------------------------------------------------------------------
  let toastTimer;
  function toast(msg, erro = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('erro', erro);
    t.classList.add('visivel');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('visivel'), 3800);
  }

  let confeteRaf;
  function confete(cores = ['#e3d3b8', '#c4ae8a', '#f3ece0', '#d9bfb2', '#a08c76']) {
    if (semMovimento) return;
    const cv = $('#confete');
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth;
    const H = window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pecas = Array.from({ length: 150 }, (_, i) => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.4,
      y: H * 0.4,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 15 - 5,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      fase: Math.random() * 10,
      cor: cores[i % cores.length],
      circulo: Math.random() < 0.3,
    }));
    const inicio = performance.now();
    cv.classList.add('ativo');
    cancelAnimationFrame(confeteRaf);
    const quadro = (t) => {
      ctx.clearRect(0, 0, W, H);
      let vivos = 0;
      for (const p of pecas) {
        p.vx *= 0.985;
        p.vy = Math.min(p.vy + 0.35, 4.5);
        p.x += p.vx + Math.sin(t / 280 + p.fase) * 0.8;
        p.y += p.vy;
        p.r += p.vr;
        if (p.y > H + 20) continue;
        vivos++;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.cor;
        if (p.circulo) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(t / 200 + p.fase)));
        }
        ctx.restore();
      }
      if (vivos && t - inicio < 7000) confeteRaf = requestAnimationFrame(quadro);
      else { ctx.clearRect(0, 0, W, H); cv.classList.remove('ativo'); }
    };
    confeteRaf = requestAnimationFrame(quadro);
  }

  function abrirDialogo(d) {
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
  }
  function fecharDialogo(d) {
    if (typeof d.close === 'function') d.close();
    else d.removeAttribute('open');
  }
  function montarDialogos() {
    for (const d of $$('dialog')) {
      d.addEventListener('click', (e) => { if (e.target === d) fecharDialogo(d); });
    }
    for (const b of $$('[data-fechar]')) b.addEventListener('click', () => fecharDialogo(b.closest('dialog')));
    for (const b of $$('.stepper button')) {
      b.addEventListener('click', () => {
        const input = b.parentElement.querySelector('input');
        const v = (parseInt(input.value, 10) || 0) + Number(b.dataset.passo);
        input.value = Math.min(Number(input.max), Math.max(Number(input.min), v));
      });
    }
  }

  async function comCarregando(botao, fn) {
    botao.disabled = true;
    botao.classList.add('carregando');
    try { return await fn(); } finally {
      botao.disabled = false;
      botao.classList.remove('carregando');
    }
  }

  // Efeito de "digitando" nos títulos das telas
  function digitar(n, texto) {
    clearInterval(n._digitando);
    if (semMovimento) { n.textContent = texto; return; }
    n.textContent = '';
    let i = 0;
    n._digitando = setInterval(() => {
      n.textContent = texto.slice(0, ++i);
      if (i >= texto.length) clearInterval(n._digitando);
    }, 55);
  }

  // ------------------------------------------------------------------------
  // Dados: Google Sheets (apiUrl) ou modo demonstração (localStorage)
  // ------------------------------------------------------------------------
  function montarResumo(db) {
    const presentes = {};
    for (const p of db.presentes) presentes[p.id] = (presentes[p.id] || 0) + 1;
    const palpites = { menino: 0, menina: 0 };
    for (const p of db.palpites) if (p.palpite in palpites) palpites[p.palpite]++;
    const recados = db.rsvp
      .filter((r) => r.recado)
      .sort((a, b) => b.data - a.data)
      .map((r) => ({ nome: r.nome, recado: r.recado }));
    return { ok: true, presentes, palpites, recados };
  }

  const demo = {
    db() { return local.get('demo-db', { rsvp: [], presentes: [], palpites: [] }); },
    async resumo() {
      await espera(250);
      return montarResumo(this.db());
    },
    async enviar(acao, d) {
      await espera(600);
      const db = this.db();
      if (acao === 'rsvp') {
        const i = db.rsvp.findIndex((r) => normalizar(r.nome) === normalizar(d.nome));
        const linha = { ...d, data: Date.now() };
        if (i >= 0) db.rsvp[i] = linha; else db.rsvp.push(linha);
      } else if (acao === 'presente') {
        const usados = db.presentes.filter((p) => p.id === d.id).length;
        if (usados >= d.max) return { ok: false, erro: 'esgotado' };
        db.presentes.push({ id: d.id, nome: d.nome });
      } else if (acao === 'cancelar_presente') {
        for (let i = db.presentes.length - 1; i >= 0; i--) {
          if (db.presentes[i].id === d.id && normalizar(db.presentes[i].nome) === normalizar(d.nome)) {
            db.presentes.splice(i, 1);
            break;
          }
        }
      } else if (acao === 'palpite') {
        db.palpites.push({ palpite: d.palpite, nome: d.nome });
      }
      local.set('demo-db', db);
      return { ok: true };
    },
  };

  const api = {
    demo: !C.apiUrl,
    async resumo() {
      if (this.demo) return demo.resumo();
      const r = await fetch(C.apiUrl, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    },
    async enviar(acao, dados) {
      if (this.demo) return demo.enviar(acao, dados);
      // Corpo como texto simples: evita o "preflight" de CORS do Apps Script
      const r = await fetch(C.apiUrl, { method: 'POST', body: JSON.stringify({ acao, ...dados }) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    },
  };

  let resumo = { presentes: {}, palpites: { menino: 0, menina: 0 }, recados: [] };
  let resumoCarregado = false;

  async function atualizarResumo() {
    try {
      const r = await api.resumo();
      if (r && r.ok !== false) {
        resumo = {
          presentes: r.presentes || {},
          palpites: r.palpites || { menino: 0, menina: 0 },
          recados: r.recados || [],
        };
        resumoCarregado = true;
      }
    } catch (e) {
      console.warn('Não foi possível carregar os dados:', e);
    }
    renderPresentes();
    renderPalpite();
    renderRecados();
  }

  // ------------------------------------------------------------------------
  // Textos do config e partes ligadas/desligadas
  // ------------------------------------------------------------------------
  function aplicarTextos() {
    for (const n of $$('[data-c]')) {
      const v = pegar(C, n.dataset.c);
      if (v) n.textContent = v;
      else n.hidden = true;
    }
    document.title = `${C.titulo || 'Chá Revelação'} · ${C.pais || ''}`.trim();

    // Topo: nomes do bebê
    const nomes = C.nomes || {};
    $('#nome-menina').textContent = nomes.menina || 'Menina';
    $('#nome-menino').textContent = nomes.menino || 'Menino';
    if (revelado) {
      document.body.classList.add('revelado');
      const outro = C.revelacao === 'menina' ? '#nome-menino' : '#nome-menina';
      $(outro).classList.add('oculto');
      const quem = $('#cab-quem');
      quem.textContent = C.revelacao === 'menina' ? 'É menina! ' : 'É menino! ';
      quem.append(el('span', { class: 'coracao' + (C.revelacao === 'menino' ? ' azul' : ''), text: '♥' }));
      $('#env-selo').innerHTML = '<span>♥</span>';
    }

    // Frase da capa e do topo: a mesma para todos os convidados (sem link personalizado)
    if (C.convidamos) {
      for (const n of $$('[data-convidamos]')) n.textContent = C.convidamos;
    }

    const v = C.versiculo || {};
    if (v.texto) {
      const p = $('#versiculo');
      p.append(`“${v.texto}”`);
      if (v.referencia) p.append(el('small', { text: v.referencia }));
      p.hidden = false;
    }

    for (const n of $$('[data-secao]')) {
      if (!secaoAtiva(n.dataset.secao)) n.hidden = true;
    }
    if (encerrado()) {
      for (const n of $$('[data-secao="presenca"]')) n.hidden = true;
    }
    if (!C.pix || !C.pix.chave) $('#pix').hidden = true;
    if (!C.fraldas || !(C.fraldas.tabela || []).length) $('#fraldas').hidden = true;
    if (!(C.informacoes || []).length && !secaoAtiva('contagem')) {
      for (const n of $$('[data-secao="info"]')) n.hidden = true;
    }
  }

  // ------------------------------------------------------------------------
  // Navegação entre telas (capa → início → subtelas)
  // ------------------------------------------------------------------------
  // Tela desligada em secoes (ex.: link antigo com #presentes) cai na tela inicial
  function telaDisponivel(nome) { return TELAS.includes(nome) && secaoAtiva(nome); }

  function telaDoHash() {
    const h = location.hash.replace('#', '');
    return telaDisponivel(h) && h !== 'capa' ? h : 'inicio';
  }

  function mostrarTela(nome) {
    if (!telaDisponivel(nome)) nome = 'inicio';
    document.body.classList.toggle('tela-inicio', nome === 'inicio');
    for (const t of $$('.tela')) {
      const mostrar = t.dataset.tela === nome;
      if (mostrar && t.hidden) {
        t.hidden = false;
        // reinicia a animação de entrada
        t.style.animation = 'none';
        void t.offsetWidth;
        t.style.animation = '';
        const titulo = $('[data-digitar]', t);
        if (titulo) digitar(titulo, titulo.dataset.texto || titulo.textContent);
      } else if (!mostrar && !t.classList.contains('saindo')) t.hidden = true;
    }
    if (nome === 'local') carregarMapa();
    if (nome === 'info') animarInfo();
    window.scrollTo({ top: 0, behavior: semMovimento ? 'auto' : 'smooth' });
  }

  function irPara(nome, substituir = false) {
    const url = '#' + nome;
    if (substituir) history.replaceState({ app: true }, '', url);
    else history.pushState({ app: true }, '', url);
    mostrarTela(nome);
  }

  function voltar() {
    if (history.state && history.state.app && telaDoHash() !== 'inicio') history.back();
    else irPara('inicio', true);
  }

  function montarNavegacao() {
    for (const t of $$('[data-digitar]')) t.dataset.texto = t.textContent;
    for (const a of $$('[data-ir]')) {
      a.addEventListener('click', (e) => { e.preventDefault(); irPara(a.dataset.ir); });
    }
    for (const b of $$('[data-voltar]')) b.addEventListener('click', voltar);
    window.addEventListener('popstate', () => {
      if (document.body.classList.contains('na-capa')) return;
      mostrarTela(telaDoHash());
    });

    // Chegou por um link direto (#presentes etc.) ou já abriu antes neste aparelho? Pula o envelope.
    const hash = location.hash.replace('#', '');
    if (TELAS.includes(hash) && hash !== 'capa') {
      document.body.classList.remove('na-capa');
      history.replaceState({ app: true }, '', '#' + telaDoHash());
      mostrarTela(telaDoHash());
    } else {
      $('#envelope').addEventListener('click', abrirEnvelope, { once: true });
    }
  }

  function abrirEnvelope() {
    const capa = $('#tela-capa');
    $('#envelope').classList.add('aberto');
    if (audio) tocarMusica(true);
    // selo solta → aba abre enquanto o envelope já desce → conteúdo sobe em cascata (sem pausa)
    const t = semMovimento ? 0 : 1;
    setTimeout(() => {
      capa.style.top = capa.offsetTop + 'px'; // congela a posição para sair do fluxo sem pular
      capa.classList.add('saindo');
    }, 300 * t);
    setTimeout(() => { capa.hidden = true; capa.classList.remove('saindo'); }, 950 * t);
    setTimeout(() => {
      document.body.classList.remove('na-capa');
      document.body.classList.add('entrando');
      setTimeout(() => document.body.classList.remove('entrando'), 2000);
      history.replaceState({ app: true }, '', '#inicio');
      mostrarTela('inicio');
      if (revelado) setTimeout(() => confete(C.revelacao === 'menina'
        ? ['#e4c3c3', '#c98f8f', '#f6e3e3', '#e3d3b8']
        : ['#c4d3de', '#8fa9bd', '#e6eef3', '#e3d3b8']), 400);
    }, 450 * t);
  }

  // ------------------------------------------------------------------------
  // Música
  // ------------------------------------------------------------------------
  let audio = null;

  function montarMusica() {
    if (!C.musica) return;
    audio = new Audio(C.musica);
    audio.loop = true;
    audio.volume = 0.5;
    if (C.musicaCredito) {
      const cred = $('#credito-musica');
      cred.textContent = `♪ Música: ${C.musicaCredito}`;
      cred.hidden = false;
    }
    const btn = $('#btn-musica');
    btn.hidden = false;
    btn.addEventListener('click', () => tocarMusica(audio.paused));
  }

  function tocarMusica(ligar) {
    const btn = $('#btn-musica');
    if (ligar) audio.play().then(() => btn.classList.add('tocando')).catch(() => btn.classList.remove('tocando'));
    else { audio.pause(); btn.classList.remove('tocando'); }
    btn.setAttribute('aria-label', ligar ? 'Pausar música' : 'Tocar música');
  }

  // ------------------------------------------------------------------------
  // Tela principal: data
  // ------------------------------------------------------------------------
  function montarInicio() {
    $('#data-mes').textContent = maiuscula(fmt({ month: 'long' }));
    $('#data-semana').textContent = maiuscula(fmt({ weekday: 'long' }).replace('-feira', ''));
    $('#data-dia').textContent = fmt({ day: '2-digit' });
    $('#data-hora').textContent = `às ${horaTexto()}`;
  }

  // ------------------------------------------------------------------------
  // Localização
  // ------------------------------------------------------------------------
  function utcCompacto(d) {
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  let mapaCarregado = false;
  function carregarMapa() {
    if (mapaCarregado || !secaoAtiva('local')) return;
    mapaCarregado = true;
    const l = C.local || {};
    const busca = l.busca || [l.nome, l.endereco].filter(Boolean).join(', ');
    $('#mapa').append(el('iframe', {
      src: `https://maps.google.com/maps?q=${encodeURIComponent(busca)}&z=16&output=embed`,
      title: 'Mapa do local',
      loading: 'lazy',
      referrerpolicy: 'no-referrer-when-downgrade',
    }));
  }

  function montarLocal() {
    if (!secaoAtiva('local')) return;
    $('#local-quando').textContent = `${maiuscula(fmt({ weekday: 'long', day: 'numeric', month: 'long' }))}, às ${horaTexto()}`;

    const l = C.local || {};
    const busca = l.busca || [l.nome, l.endereco].filter(Boolean).join(', ');
    const q = encodeURIComponent(busca);
    $('#btn-maps').href = `https://www.google.com/maps/search/?api=1&query=${q}`;
    $('#btn-waze').href = `https://waze.com/ul?q=${q}&navigate=yes`;

    const titulo = `${C.titulo || 'Chá Revelação'} · ${C.pais || ''}`;
    const detalhes = `${C.mensagem || ''}\n\nConvite: ${location.href.split('#')[0]}`;
    const endereco = [l.nome, l.endereco].filter(Boolean).join(' - ');
    const g = new URL('https://calendar.google.com/calendar/render');
    g.searchParams.set('action', 'TEMPLATE');
    g.searchParams.set('text', titulo);
    g.searchParams.set('dates', `${utcCompacto(dataEvento)}/${utcCompacto(fimEvento)}`);
    g.searchParams.set('details', detalhes);
    g.searchParams.set('location', endereco);
    $('#btn-agenda-google').href = g.toString();

    const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Convite Digital//PT-BR', 'BEGIN:VEVENT',
      `UID:${utcCompacto(dataEvento)}-cha-revelacao@convite`,
      `DTSTAMP:${utcCompacto(new Date())}`,
      `DTSTART:${utcCompacto(dataEvento)}`,
      `DTEND:${utcCompacto(fimEvento)}`,
      `SUMMARY:${esc(titulo)}`,
      `LOCATION:${esc(endereco)}`,
      `DESCRIPTION:${esc(detalhes)}`,
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${esc(titulo)}`, 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    $('#btn-agenda-ics').href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
  }

  // ------------------------------------------------------------------------
  // Informações importantes + contagem regressiva
  // ------------------------------------------------------------------------
  function montarInfo() {
    $('#lista-info').replaceChildren(...(C.informacoes || []).map((t) => el('li', { text: t })));

    if (C.whatsapp) {
      const msg = `Oi! Recebi o convite do ${C.titulo || 'Chá Revelação'} 💕`;
      $('#btn-whats').href = `https://wa.me/${String(C.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
    } else $('#btn-whats').hidden = true;

    if (!secaoAtiva('contagem')) return;
    const c = $('#contagem');
    const tick = () => {
      const agora = Date.now();
      if (agora >= fimEvento) { c.textContent = 'Obrigado por fazer parte desse momento!'; return false; }
      if (agora >= dataEvento) { c.textContent = 'É hoje! 🎉'; return true; }
      let s = Math.floor((dataEvento - agora) / 1000);
      const d = Math.floor(s / 86400); s -= d * 86400;
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60);
      const partes = [];
      if (d) partes.push(`${d} ${d === 1 ? 'dia' : 'dias'}`);
      if (h || d) partes.push(`${h} ${h === 1 ? 'hora' : 'horas'}`);
      partes.push(`${m} min`);
      c.textContent = `${d === 0 && h === 0 ? 'Falta' : 'Faltam'} ${partes.join(', ').replace(/, ([^,]*)$/, ' e $1')}`;
      return true;
    };
    c.hidden = false;
    if (tick()) {
      const id = setInterval(() => { if (!tick()) clearInterval(id); }, 30000);
    }
  }

  let infoTimer = null;
  function animarInfo() {
    const itens = $$('#lista-info li');
    clearTimeout(infoTimer);
    if (semMovimento) { itens.forEach((li) => { li.textContent = li.dataset.texto || li.textContent; }); return; }
    for (const li of itens) { li.dataset.texto = li.dataset.texto || li.textContent; li.textContent = ''; li.style.animation = 'none'; }
    const titulo = ($('#tela-info [data-digitar]').dataset.texto || '').length;
    let i = 0;
    const proximo = () => {
      const li = itens[i++];
      if (!li) return;
      const texto = li.dataset.texto;
      let c = 0;
      const tick = () => {
        li.textContent = texto.slice(0, ++c);
        if (c < texto.length) infoTimer = setTimeout(tick, 28);
        else infoTimer = setTimeout(proximo, 250);
      };
      tick();
    };
    infoTimer = setTimeout(proximo, titulo * 55 + 350);
  }

  // ------------------------------------------------------------------------
  // Palpite
  // ------------------------------------------------------------------------
  function renderPalpite() {
    if (!secaoAtiva('palpite')) return;
    const meu = local.get('meu-palpite', null);
    const opcoes = $('#palpite-opcoes');
    opcoes.classList.toggle('votado', !!meu || revelado);
    for (const b of $$('.palpite-btn', opcoes)) {
      b.classList.toggle('escolhido', b.dataset.palpite === (revelado ? C.revelacao : meu));
      b.setAttribute('aria-pressed', String(b.dataset.palpite === meu));
    }
    if (revelado) {
      $('#palpite-texto').textContent = C.revelacao === 'menino'
        ? 'Deu menino! Veja como ficou a torcida:'
        : 'Deu menina! Veja como ficou a torcida:';
    }
    if (!meu && !revelado) { $('#palpite-resultado').hidden = true; return; }

    const { menino = 0, menina = 0 } = resumo.palpites;
    const total = menino + menina;
    const pf = total ? Math.round((menina / total) * 100) : 50;
    const pm = total ? 100 - pf : 50;
    $('#pct-menina').textContent = total ? `${pf}%` : '–';
    $('#pct-menino').textContent = total ? `${pm}%` : '–';
    $('#cabo-rosa').style.width = pf + '%';
    $('#cabo-azul').style.width = pm + '%';
    $('#cabo').setAttribute('aria-label', `Menina ${menina} votos, menino ${menino} votos`);
    $('#palpite-total').textContent = resumoCarregado
      ? `${total} ${total === 1 ? 'palpite' : 'palpites'} até agora`
      : 'Carregando palpites…';
    let txt = '';
    if (meu && revelado) txt = meu === C.revelacao ? 'Você acertou! 🎉' : 'Não foi dessa vez 😅';
    else if (meu) txt = meu === 'menino' ? 'Seu palpite: Time Menino 💙' : 'Seu palpite: Time Menina 💗';
    $('#palpite-meu').textContent = txt;
    $('#palpite-resultado').hidden = false;
  }

  function montarPalpite() {
    if (!secaoAtiva('palpite')) return;
    for (const b of $$('.palpite-btn')) {
      b.addEventListener('click', async () => {
        if (local.get('meu-palpite', null) || revelado) return;
        const palpite = b.dataset.palpite;
        const rsvp = local.get('meu-rsvp', null);
        local.set('meu-palpite', palpite);
        resumo.palpites[palpite] = (resumo.palpites[palpite] || 0) + 1;
        renderPalpite();
        confete(palpite === 'menino' ? ['#c4d3de', '#8fa9bd', '#e6eef3'] : ['#e4c3c3', '#c98f8f', '#f6e3e3']);
        try {
          const r = await api.enviar('palpite', { palpite, nome: (rsvp && rsvp.nome) || '' });
          if (r.ok === false) throw new Error(r.erro);
          atualizarResumo();
        } catch (e) {
          local.set('meu-palpite', null);
          resumo.palpites[palpite]--;
          renderPalpite();
          toast('Não conseguimos registrar seu palpite. Tente de novo 😕', true);
        }
      });
    }
  }

  // ------------------------------------------------------------------------
  // Presença (botão + janelinha rápida)
  // ------------------------------------------------------------------------
  let modoRsvp = 'sim';

  function tamanhoFralda(nome) {
    const tabela = (C.fraldas && C.fraldas.tabela) || [];
    const letra = normalizar(nome).charAt(0).toUpperCase();
    if (!letra) return '';
    const faixa = tabela.find((f) => letra >= f.de.toUpperCase() && letra <= f.ate.toUpperCase());
    return faixa ? faixa.tamanho : '';
  }

  function textoFralda(nome) {
    if (!secaoAtiva('fraldas')) return '';
    const t = tamanhoFralda(nome);
    return t ? `Sua fralda: tamanho ${t}` : '';
  }

  // Pedido de fralda que aparece para quem confirmou, com o tamanho pela inicial do nome
  function renderFraldaPedido(nome) {
    const f = C.fraldas || {};
    const t = nome ? tamanhoFralda(nome) : '';
    const mostrar = !!nome && secaoAtiva('fraldas') && !!f.pedido;
    $('#fralda-pedido').hidden = !mostrar;
    if (!mostrar) return;
    $('#fralda-pedido-texto').textContent = f.pedido;
    $('#fralda-pedido-tamanho').textContent = t ? `Tamanho ${t}` : '';
    $('#fralda-pedido-carinho').textContent = f.carinho || '';
  }

  function atualizarPresenca() {
    const salvo = local.get('meu-rsvp', null);
    for (const b of $$('[data-recado]')) {
      b.textContent = salvo && salvo.recado ? 'Editar recadinho' : 'Deixar recadinho';
    }
    renderFraldaDestaque();
    if (!secaoAtiva('presenca')) return;

    $('#presenca-acoes').hidden = !!salvo;
    $('#presenca-resposta').hidden = !salvo;
    if (!salvo) return;

    const vai = salvo.presenca === 'sim';
    $('#selo-resposta').textContent = vai
      ? `✓ Presença confirmada, ${primeiroNome(salvo.nome)}!`
      : 'Resposta enviada';
    const pessoas = (salvo.adultos || 0) + (salvo.criancas || 0);
    $('#resposta-info').textContent = vai
      ? (pessoas === 1 ? '1 pessoa' : `${pessoas} pessoas`)
      : 'Obrigado por avisar! Vamos sentir sua falta.';
    renderFraldaPedido(vai ? salvo.nome : '');
  }

  function abrirRsvp(modo) {
    modoRsvp = modo;
    const salvo = local.get('meu-rsvp', null);
    const f = $('#form-rsvp').elements;
    const textos = {
      sim: ['🥳', 'Oba! Que alegria!', `Te esperamos ${fmt({ weekday: 'long' })}, ${fmt({ day: 'numeric', month: 'long' })}, às ${horaTexto()}.`, 'Confirmar presença'],
      nao: ['😢', 'Que pena!', secaoAtiva('recados') ? 'Vamos sentir sua falta. Se quiser, deixe um recadinho 💕' : 'Vamos sentir sua falta 💕', 'Enviar resposta'],
      recado: ['💌', 'Recadinho para os papais', 'Ele vai aparecer no mural do convite.', 'Enviar recadinho'],
    }[modo];
    $('#rsvp-emoji').textContent = textos[0];
    $('#rsvp-titulo').textContent = textos[1];
    $('#rsvp-desc').textContent = textos[2];
    $('#rsvp-enviar').textContent = textos[3];
    $('#rsvp-campo-nome').hidden = modo === 'recado';
    $('#rsvp-contadores').hidden = modo !== 'sim';
    $('#rsvp-campo-recado').hidden = modo === 'sim' || !secaoAtiva('recados');
    $('#rsvp-erro').textContent = '';
    f.nome.classList.remove('invalido');

    f.nome.value = (salvo && salvo.nome) || f.nome.value || '';
    f.adultos.value = (salvo && salvo.adultos) || 1;
    f.criancas.value = (salvo && salvo.criancas) || 0;
    f.recado.value = (salvo && salvo.recado) || '';

    abrirDialogo($('#modal-rsvp'));
    if (modo === 'recado') f.recado.focus();
    else if (f.nome.value) $('#rsvp-enviar').focus();
    else f.nome.focus();
  }

  function montarPresenca() {
    if (!secaoAtiva('presenca')) { atualizarPresenca(); return; }

    if (C.confirmarAte && !encerrado()) {
      const prazo = new Date(C.confirmarAte + 'T12:00:00');
      const p = $('#presenca-prazo');
      p.textContent = `Confirme até ${fmt({ day: 'numeric', month: 'long' }, prazo)}`;
      p.hidden = false;
    }

    for (const b of $$('[data-rsvp]')) b.addEventListener('click', () => abrirRsvp(b.dataset.rsvp));
    for (const b of $$('[data-recado]')) b.addEventListener('click', () => abrirRsvp('recado'));
    $('#btn-alterar-presenca').addEventListener('click', () => {
      $('#presenca-resposta').hidden = true;
      $('#presenca-acoes').hidden = false;
    });

    $('#form-rsvp').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.currentTarget.elements;
      const erro = $('#rsvp-erro');
      erro.textContent = '';
      const salvo = local.get('meu-rsvp', null) || {};
      const modo = modoRsvp;

      let dados;
      if (modo === 'recado') {
        dados = { ...salvo, recado: f.recado.value.trim() };
      } else {
        const nome = f.nome.value.trim();
        if (nome.length < 3) {
          f.nome.classList.add('invalido');
          erro.textContent = 'Digite seu nome, por favor 😊';
          f.nome.focus();
          return;
        }
        const vai = modo === 'sim';
        dados = {
          nome,
          telefone: '',
          presenca: vai ? 'sim' : 'nao',
          adultos: vai ? Math.max(1, parseInt(f.adultos.value, 10) || 1) : 0,
          criancas: vai ? Math.max(0, parseInt(f.criancas.value, 10) || 0) : 0,
          acompanhantes: '',
          recado: vai ? (salvo.recado || '') : f.recado.value.trim(),
        };
      }

      await comCarregando($('#rsvp-enviar'), async () => {
        try {
          const r = await api.enviar('rsvp', dados);
          if (r.ok === false) throw new Error(r.erro);
          local.set('meu-rsvp', dados);
          fecharDialogo($('#modal-rsvp'));
          atualizarPresenca();
          if (modo === 'sim') {
            confete();
            toast(`Presença confirmada! Te esperamos, ${primeiroNome(dados.nome)} 🎉`);
            // Confirmou? Se a lista de presentes estiver ligada, já leva para ela (o confete continua caindo por cima).
            if (secaoAtiva('presentes')) setTimeout(() => irPara('presentes'), 1200);
          } else if (modo === 'recado') {
            toast('Recadinho enviado! Os papais vão amar 💕');
          } else {
            toast('Resposta enviada. Obrigado por avisar 💕');
          }
          atualizarResumo();
        } catch (err) {
          erro.textContent = 'Não conseguimos enviar agora 😕 Verifique sua internet e tente de novo.';
        }
      });
    });

    atualizarPresenca();
  }

  // ------------------------------------------------------------------------
  // Presentes, fraldas e Pix
  // ------------------------------------------------------------------------
  let presenteAberto = null;

  function meusPresentes() { return local.get('meus-presentes', []); }

  function renderFraldaDestaque() {
    if (!secaoAtiva('fraldas') || !secaoAtiva('presentes')) return;
    const rsvp = local.get('meu-rsvp', null);
    const nome = rsvp && rsvp.nome;
    $('#fralda-destaque').textContent = nome ? textoFralda(nome) : '';
  }

  function renderPresentes() {
    if (!secaoAtiva('presentes')) return;
    const lista = $('#lista-presentes');
    const meus = meusPresentes();
    const cartoes = (C.presentes || []).map((p) => {
      const qtd = Math.max(1, Number(p.quantidade) || 1);
      const usados = Math.min(qtd, resumo.presentes[p.id] || 0);
      const restante = qtd - usados;
      const meu = meus.find((m) => m.id === p.id);
      const esgotado = restante <= 0;

      let status = '';
      if (resumoCarregado) {
        if (esgotado) status = qtd > 1 ? 'Completo 💝' : 'Já escolhido 💝';
        else if (qtd > 1) status = `${restante === 1 ? 'Falta' : 'Faltam'} ${restante} de ${qtd}`;
        else status = 'Disponível';
      }

      return el('article', { class: `presente${esgotado ? ' esgotado' : ''}${meu ? ' meu' : ''}` },
        meu && el('span', { class: 'presente-selo', text: 'Seu ✓' }),
        el('div', { class: 'presente-emoji', 'aria-hidden': 'true', text: p.emoji || '🎁' }),
        el('h3', { text: p.nome }),
        p.descricao && el('p', { class: 'presente-desc', text: p.descricao }),
        el('p', { class: 'presente-status', text: status }),
        qtd > 1 && resumoCarregado && el('div', { class: 'presente-barra', 'aria-hidden': 'true' },
          el('span', { style: `width:${(usados / qtd) * 100}%` })),
        el('button', {
          class: 'botao',
          type: 'button',
          disabled: esgotado,
          text: esgotado ? 'Escolhido' : meu ? 'Dar mais um' : 'Presentear',
          onclick: () => abrirModal(p),
        }),
        meu && el('button', {
          class: 'desfazer',
          type: 'button',
          text: 'desfazer escolha',
          onclick: (e) => desfazerPresente(p, meu, e.currentTarget),
        }),
      );
    });
    lista.replaceChildren(...cartoes);
  }

  function abrirModal(p) {
    presenteAberto = p;
    const modal = $('#modal-presente');
    $('#modal-emoji').textContent = p.emoji || '🎁';
    $('#modal-titulo').textContent = p.nome;
    $('#modal-desc').textContent = p.descricao || '';
    const link = $('#modal-link');
    link.hidden = !p.link;
    if (p.link) link.href = p.link;
    $('#modal-erro').textContent = '';
    const rsvp = local.get('meu-rsvp', null);
    const input = $('#form-presente').elements.nome;
    input.classList.remove('invalido');
    input.value = (rsvp && rsvp.nome) || input.value || '';
    abrirDialogo(modal);
    if (input.value) $('button[type="submit"]', modal).focus();
  }

  function montarPresentes() {
    if (!secaoAtiva('presentes')) return;

    if (secaoAtiva('fraldas') && C.fraldas) {
      $('#fraldas-texto').textContent = C.fraldas.texto || '';
      $('#fraldas-tabela').replaceChildren(...(C.fraldas.tabela || []).map((f) =>
        el('div', {}, el('small', { text: `${f.de} – ${f.ate}` }), el('strong', { text: f.tamanho }))));
    }

    if (C.pix && C.pix.chave) {
      $('#pix-texto').textContent = C.pix.texto || '';
      $('#pix-tipo').textContent = C.pix.tipo ? `Chave (${C.pix.tipo})` : 'Chave';
      $('#pix-chave').textContent = C.pix.chave;
      const titular = [C.pix.titular, C.pix.banco].filter(Boolean).join(' · ');
      $('#pix-titular').textContent = titular;
      $('#pix-titular').hidden = !titular;
      $('#btn-copiar-pix').addEventListener('click', async () => {
        const ok = await copiar(C.pix.chave);
        toast(ok ? 'Chave Pix copiada! Obrigado pelo carinho 💕' : 'Não deu para copiar. Selecione a chave e copie manualmente.', !ok);
      });
      if (C.pix.qr) {
        $('#pix-qr').src = C.pix.qr;
        $('#pix-qr').hidden = false;
      }
      if (C.pix.copiaECola) {
        const b = $('#btn-copiar-codigo');
        b.hidden = false;
        b.addEventListener('click', async () => {
          const ok = await copiar(C.pix.copiaECola);
          toast(ok ? 'Código Pix copiado! Cole no app do seu banco em "Pix copia e cola" 💕' : 'Não deu para copiar. Use a chave acima.', !ok);
        });
      }
    }

    $('#form-presente').addEventListener('submit', async (e) => {
      e.preventDefault();
      const p = presenteAberto;
      if (!p) return;
      const input = e.currentTarget.elements.nome;
      const nome = input.value.trim();
      const erro = $('#modal-erro');
      erro.textContent = '';
      if (nome.length < 3) {
        input.classList.add('invalido');
        erro.textContent = 'Digite seu nome para os papais saberem 😊';
        input.focus();
        return;
      }
      const botao = $('button[type="submit"]', e.currentTarget);
      await comCarregando(botao, async () => {
        try {
          const r = await api.enviar('presente', {
            id: p.id,
            presente: p.nome,
            max: Math.max(1, Number(p.quantidade) || 1),
            nome,
          });
          if (r.ok === false) {
            if (r.erro === 'esgotado') {
              fecharDialogo($('#modal-presente'));
              toast('Poxa, alguém acabou de escolher esse presente. Que tal outro? 💝', true);
              await atualizarResumo();
              return;
            }
            throw new Error(r.erro);
          }
          const meus = meusPresentes();
          meus.push({ id: p.id, nome });
          local.set('meus-presentes', meus);
          resumo.presentes[p.id] = (resumo.presentes[p.id] || 0) + 1;
          fecharDialogo($('#modal-presente'));
          renderPresentes();
          toast(`Obrigado, ${primeiroNome(nome)}! "${p.nome}" está reservado para você 💝`);
          confete();
          atualizarResumo();
          // Presente escolhido? Volta para o início do convite (o confete continua por cima).
          setTimeout(() => irPara('inicio', true), 1400);
        } catch (err) {
          erro.textContent = 'Não conseguimos reservar agora 😕 Tente de novo.';
        }
      });
    });

    renderFraldaDestaque();
    renderPresentes();
  }

  async function desfazerPresente(p, meu, botao) {
    if (!confirm(`Desfazer a escolha de "${p.nome}"?`)) return;
    botao.disabled = true;
    try {
      const r = await api.enviar('cancelar_presente', { id: p.id, nome: meu.nome });
      if (r.ok === false) throw new Error(r.erro);
      const meus = meusPresentes();
      const i = meus.findIndex((m) => m.id === p.id);
      if (i >= 0) meus.splice(i, 1);
      local.set('meus-presentes', meus);
      resumo.presentes[p.id] = Math.max(0, (resumo.presentes[p.id] || 1) - 1);
      renderPresentes();
      toast('Escolha desfeita.');
      atualizarResumo();
    } catch {
      botao.disabled = false;
      toast('Não conseguimos desfazer agora. Tente de novo.', true);
    }
  }

  async function copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      const t = el('textarea', { style: 'position:fixed;opacity:0' });
      t.value = texto;
      document.body.append(t);
      t.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* ignora */ }
      t.remove();
      return ok;
    }
  }

  // ------------------------------------------------------------------------
  // Recados
  // ------------------------------------------------------------------------
  function renderRecados() {
    if (!secaoAtiva('recados') || !secaoAtiva('presenca')) return;
    const lista = $('#lista-recados');
    if (!resumoCarregado) {
      lista.replaceChildren(el('p', { class: 'vazio', text: 'Carregando recadinhos…' }));
      return;
    }
    if (!resumo.recados.length) {
      lista.replaceChildren(el('p', { class: 'vazio', text: 'Ainda não há recados. Confirme sua presença e deixe o primeiro!' }));
      return;
    }
    lista.replaceChildren(...resumo.recados.slice(0, 60).map((r) =>
      el('blockquote', { class: 'recado' }, el('p', { text: r.recado }), el('footer', { text: r.nome }))));
  }

  // ------------------------------------------------------------------------
  // Início
  // ------------------------------------------------------------------------
  function iniciar() {
    if (isNaN(dataEvento)) console.error('Data inválida em config.js:', C.data);
    if (api.demo) console.info('[Convite] Modo demonstração: respostas salvas só neste navegador. Configure apiUrl em js/config.js.');
    if (C.ilustracao) $('#ilustracao').src = C.ilustracao;
    aplicarTextos();
    montarMusica();
    montarDialogos();
    montarInicio();
    montarLocal();
    montarInfo();
    montarPalpite();
    montarPresenca();
    montarPresentes();
    montarNavegacao();
    renderPalpite();
    renderRecados();
    atualizarResumo();
    setInterval(() => { if (!document.hidden) atualizarResumo(); }, 60000);
  }

  iniciar();
})();
