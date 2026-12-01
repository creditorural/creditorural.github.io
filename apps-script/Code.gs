/**
 * Formulários de campo · IDR-Paraná
 * Recebe os envios dos formulários publicados em creditorural.github.io/formulario/
 * e grava as respostas em uma planilha Google, uma aba por formulário.
 *
 * O formulário envia um JSON: { formulario, armadilha, linhas: [ {coluna: valor, ...}, ... ] }
 * Cada objeto de "linhas" vira uma linha da planilha. As colunas são criadas
 * automaticamente a partir dos nomes recebidos, então novas perguntas no
 * formulário viram novas colunas sem mexer neste código.
 *
 * Como usar: veja apps-script/README.md
 */

// ID da planilha (trecho entre /d/ e /edit na URL). Deixe '' se o script
// foi criado pela própria planilha (Extensões > Apps Script).
const ID_PLANILHA = '';

// Formulários aceitos: código enviado pela página → nome da aba.
const FORMULARIOS = {
  tomate: 'Tomate - Tecnologia',
};

// Colunas que precisam vir preenchidas em toda linha.
const OBRIGATORIAS = ['Técnico', 'Região', 'Município', 'Tipo de produção'];

function doPost(e) {
  const trava = LockService.getScriptLock();
  try {
    trava.waitLock(20000); // evita perda de linhas em envios simultâneos

    const dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Campo "armadilha" contra robôs: pessoas não o preenchem.
    if (dados.armadilha) return resposta_({ ok: true });

    const nomeAba = FORMULARIOS[dados.formulario];
    if (!nomeAba) return resposta_({ ok: false, erro: 'Formulário desconhecido.' });

    const linhas = Array.isArray(dados.linhas) ? dados.linhas.slice(0, 10) : [];
    if (!linhas.length) return resposta_({ ok: false, erro: 'Nenhuma resposta recebida.' });
    for (const l of linhas) {
      const falta = OBRIGATORIAS.filter(c => !String(l[c] || '').trim());
      if (falta.length) return resposta_({ ok: false, erro: 'Campos obrigatórios: ' + falta.join(', ') });
    }

    const aba = obterAba_(nomeAba);
    const cabecalho = garantirColunas_(aba, linhas);
    const agora = new Date();
    const valores = linhas.map(l => cabecalho.map(col => col === 'Data/hora' ? agora : limpar_(l[col])));

    aba.getRange(aba.getLastRow() + 1, 1, valores.length, cabecalho.length).setValues(valores);
    return resposta_({ ok: true, linhas: valores.length });
  } catch (erro) {
    console.error(erro);
    return resposta_({ ok: false, erro: 'Não foi possível registrar a resposta.' });
  } finally {
    trava.releaseLock();
  }
}

/** Abra a URL do Web App no navegador para conferir se está no ar. */
function doGet() {
  return resposta_({ ok: true, mensagem: 'Web App dos formulários ativo.' });
}

/** Execute uma vez pelo editor para autorizar o acesso e criar as abas. */
function configurar() {
  Object.values(FORMULARIOS).forEach(nome => {
    const aba = obterAba_(nome);
    Logger.log('Aba pronta: "%s" em %s', nome, aba.getParent().getUrl());
  });
}

// ---------------------------------------------------------------- auxiliares

function obterAba_(nome) {
  const planilha = ID_PLANILHA ? SpreadsheetApp.openById(ID_PLANILHA) : SpreadsheetApp.getActiveSpreadsheet();
  if (!planilha) throw new Error('Defina ID_PLANILHA ou crie o script a partir da planilha.');
  return planilha.getSheetByName(nome) || planilha.insertSheet(nome);
}

/** Lê o cabeçalho da aba e acrescenta no fim as colunas que ainda não existem. */
function garantirColunas_(aba, linhas) {
  const ultimaCol = aba.getLastColumn();
  const atual = ultimaCol ? aba.getRange(1, 1, 1, ultimaCol).getValues()[0].map(String) : [];
  const cabecalho = atual.length ? atual.slice() : ['Data/hora'];

  linhas.forEach(l => Object.keys(l).forEach(col => {
    if (cabecalho.indexOf(col) === -1) cabecalho.push(col);
  }));

  if (cabecalho.length !== atual.length) {
    aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho])
      .setFontWeight('bold').setBackground('#1560a8').setFontColor('#ffffff').setWrap(true);
    aba.setFrozenRows(1);
    aba.setFrozenColumns(Math.min(5, cabecalho.length));
    aba.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }
  return cabecalho;
}

// Corta textos longos e impede que conteúdo seja interpretado como fórmula.
function limpar_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  let t = String(v).trim().slice(0, 2000);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

function resposta_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}
