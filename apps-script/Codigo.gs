/**
 * ============================================================================
 *  Backend do convite: salva tudo numa planilha do Google Sheets.
 * ============================================================================
 *
 *  COMO INSTALAR (passo a passo completo no README.md):
 *   1. Crie uma planilha nova no Google Sheets.
 *   2. Menu Extensões > Apps Script. Apague o conteúdo e cole este arquivo.
 *   3. Selecione a função "configurar" e clique em Executar (autorize o acesso).
 *   4. Implantar > Nova implantação > tipo "App da Web"
 *        - Executar como: Eu
 *        - Quem pode acessar: Qualquer pessoa
 *   5. Copie a URL que termina em /exec e cole em apiUrl no js/config.js.
 *
 *  Fez testes? Selecione a função "limparTestes" e clique em Executar para
 *  apagar todas as respostas (os cabeçalhos ficam).
 *
 *  Se alterar este código depois: Implantar > Gerenciar implantações >
 *  editar (lápis) > Versão: "Nova versão" > Implantar. A URL continua a mesma.
 */

var ABAS = {
  confirmacoes: {
    nome: 'Confirmações',
    cabecalho: ['Atualizado em', 'Nome', 'WhatsApp', 'Presença', 'Adultos', 'Crianças', 'Acompanhantes', 'Recado'],
  },
  presentes: {
    nome: 'Presentes',
    cabecalho: ['Data', 'ID', 'Presente', 'Quem vai dar'],
  },
  palpites: {
    nome: 'Palpites',
    cabecalho: ['Data', 'Palpite', 'Nome'],
  },
};

// Colunas (base 0) usadas na leitura
var COL = {
  conf: { nome: 1, presenca: 3, recado: 7 },
  pres: { id: 1, nome: 3 },
  palp: { palpite: 1 },
};

/* ------------------------------------------------------------------------ */
/*  Rotas                                                                    */
/* ------------------------------------------------------------------------ */

function doGet() {
  return responder(resumo_());
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return responder({ ok: false, erro: 'ocupado' });
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    switch (d.acao) {
      case 'rsvp': return responder(salvarConfirmacao_(d));
      case 'presente': return responder(reservarPresente_(d));
      case 'cancelar_presente': return responder(cancelarPresente_(d));
      case 'palpite': return responder(salvarPalpite_(d));
      default: return responder({ ok: false, erro: 'acao_invalida' });
    }
  } catch (err) {
    return responder({ ok: false, erro: String((err && err.message) || err) });
  } finally {
    lock.releaseLock();
  }
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------------ */
/*  Ações                                                                    */
/* ------------------------------------------------------------------------ */

function salvarConfirmacao_(d) {
  var nome = limparNome_(d.nome);
  if (nome.length < 2) return { ok: false, erro: 'nome_obrigatorio' };
  var vai = d.presenca === 'sim';
  var linha = [
    new Date(),
    nome,
    limpar_(d.telefone, 20),
    vai ? 'Sim' : 'Não',
    vai ? numero_(d.adultos, 1, 20) : 0,
    vai ? numero_(d.criancas, 0, 20) : 0,
    vai ? limpar_(d.acompanhantes, 300) : '',
    limpar_(d.recado, 400),
  ];

  // Se a mesma pessoa responder de novo, atualiza a linha em vez de duplicar
  var aba = aba_(ABAS.confirmacoes);
  var dados = linhas_(aba);
  var chave = normalizar_(nome);
  for (var i = 0; i < dados.length; i++) {
    if (normalizar_(dados[i][COL.conf.nome]) === chave) {
      aba.getRange(i + 2, 1, 1, linha.length).setValues([linha]);
      return { ok: true, atualizado: true };
    }
  }
  aba.appendRow(linha);
  return { ok: true, atualizado: false };
}

function reservarPresente_(d) {
  var id = limpar_(d.id, 60);
  var nome = limparNome_(d.nome);
  var max = numero_(d.max, 1, 999);
  if (!id || nome.length < 2) return { ok: false, erro: 'dados_invalidos' };

  var aba = aba_(ABAS.presentes);
  var usados = linhas_(aba).filter(function (l) { return String(l[COL.pres.id]) === id; }).length;
  if (usados >= max) return { ok: false, erro: 'esgotado' };

  aba.appendRow([new Date(), id, limpar_(d.presente, 120), nome]);
  return { ok: true, restante: max - usados - 1 };
}

function cancelarPresente_(d) {
  var id = limpar_(d.id, 60);
  var chave = normalizar_(d.nome);
  var aba = aba_(ABAS.presentes);
  var dados = linhas_(aba);
  for (var i = dados.length - 1; i >= 0; i--) {
    if (String(dados[i][COL.pres.id]) === id && normalizar_(dados[i][COL.pres.nome]) === chave) {
      aba.deleteRow(i + 2);
      return { ok: true };
    }
  }
  return { ok: true, naoEncontrado: true };
}

function salvarPalpite_(d) {
  var palpite = d.palpite === 'menino' ? 'Menino' : d.palpite === 'menina' ? 'Menina' : '';
  if (!palpite) return { ok: false, erro: 'palpite_invalido' };
  aba_(ABAS.palpites).appendRow([new Date(), palpite, limparNome_(d.nome)]);
  return { ok: true };
}

/* ------------------------------------------------------------------------ */
/*  Resumo público (o que o convite mostra)                                  */
/* ------------------------------------------------------------------------ */

function resumo_() {
  var presentes = {};
  linhas_(aba_(ABAS.presentes)).forEach(function (l) {
    var id = String(l[COL.pres.id]);
    if (id) presentes[id] = (presentes[id] || 0) + 1;
  });

  var palpites = { menino: 0, menina: 0 };
  linhas_(aba_(ABAS.palpites)).forEach(function (l) {
    var p = String(l[COL.palp.palpite]).toLowerCase();
    if (p in palpites) palpites[p]++;
  });

  var recados = linhas_(aba_(ABAS.confirmacoes))
    .filter(function (l) { return String(l[COL.conf.recado]).trim(); })
    .reverse()
    .slice(0, 60)
    .map(function (l) { return { nome: String(l[COL.conf.nome]), recado: String(l[COL.conf.recado]) }; });

  // Só dados públicos: telefone e acompanhantes NÃO saem da planilha.
  return { ok: true, presentes: presentes, palpites: palpites, recados: recados };
}

/* ------------------------------------------------------------------------ */
/*  Rode uma vez: cria as abas e uma aba "Resumo" com os totais               */
/* ------------------------------------------------------------------------ */

function configurar() {
  aba_(ABAS.confirmacoes);
  aba_(ABAS.presentes);
  aba_(ABAS.palpites);

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var r = ss.getSheetByName('Resumo') || ss.insertSheet('Resumo', 0);
  r.clear();
  var c = "'" + ABAS.confirmacoes.nome + "'";
  var p = "'" + ABAS.palpites.nome + "'";
  var linhas = [
    ['Resumo do Chá Revelação', ''],
    ['', ''],
    ['Respostas recebidas', '=COUNTA(' + c + '!B2:B)'],
    ['Confirmaram presença', '=COUNTIF(' + c + '!D2:D,"Sim")'],
    ['Não poderão ir', '=COUNTIF(' + c + '!D2:D,"Não")'],
    ['Total de adultos', '=SUM(' + c + '!E2:E)'],
    ['Total de crianças', '=SUM(' + c + '!F2:F)'],
    ['TOTAL DE PESSOAS', '=SUM(' + c + '!E2:F)'],
    ['', ''],
    ['Palpites: menino', '=COUNTIF(' + p + '!B2:B,"Menino")'],
    ['Palpites: menina', '=COUNTIF(' + p + '!B2:B,"Menina")'],
  ];
  r.getRange(1, 1, linhas.length, 2).setValues(linhas);
  r.getRange('A1').setFontSize(14).setFontWeight('bold');
  r.getRange('A8:B8').setFontWeight('bold');
  r.setColumnWidth(1, 220);
  r.setColumnWidth(2, 120);
}

/**
 * Apaga TODAS as respostas (confirmações, presentes e palpites) e mantém os
 * cabeçalhos. Use depois dos testes, antes de mandar o convite de verdade:
 * selecione "limparTestes" no topo do editor e clique em Executar.
 */
function limparTestes() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [ABAS.confirmacoes, ABAS.presentes, ABAS.palpites].forEach(function (def) {
    var aba = ss.getSheetByName(def.nome);
    if (!aba) return;
    var n = aba.getLastRow() - 1;
    if (n > 0) aba.deleteRows(2, n);
  });
}

/* ------------------------------------------------------------------------ */
/*  Utilidades                                                               */
/* ------------------------------------------------------------------------ */

function aba_(def) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(def.nome);
  if (!aba) {
    aba = ss.insertSheet(def.nome);
    aba.getRange(1, 1, 1, def.cabecalho.length).setValues([def.cabecalho])
      .setFontWeight('bold').setBackground('#fdebf0');
    aba.setFrozenRows(1);
  }
  return aba;
}

function linhas_(aba) {
  var n = aba.getLastRow() - 1;
  if (n < 1) return [];
  return aba.getRange(2, 1, n, aba.getLastColumn()).getValues();
}

// Remove espaços extras, limita o tamanho e impede fórmulas maliciosas na planilha
function limpar_(v, max) {
  var s = (v === null || v === undefined ? '' : String(v)).trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function limparNome_(v) {
  return limpar_(String(v || '').replace(/\s+/g, ' '), 80);
}

function numero_(v, min, max) {
  var n = parseInt(v, 10);
  if (isNaN(n)) n = min;
  return Math.max(min, Math.min(max, n));
}

function normalizar_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}
