/**
 * Formulários de campo · IDR-Paraná
 * Recebe os envios dos formulários publicados em creditorural.github.io/formulario/
 * e grava as respostas em uma planilha Google, uma aba por formulário.
 *
 * O formulário envia um JSON: { formulario, armadilha, linhas: [ {coluna: valor, ...}, ... ],
 *   arquivos?: [ {coluna, nome, tipo, base64}, ... ] }
 * Cada objeto de "linhas" vira uma linha da planilha. As colunas são criadas
 * automaticamente a partir dos nomes recebidos, então novas perguntas no
 * formulário viram novas colunas sem mexer neste código.
 *
 * Como usar: veja apps-script/README.md
 */

// ID da planilha (trecho entre /d/ e /edit na URL). Deixe '' se o script
// foi criado pela própria planilha (Extensões > Apps Script).
const ID_PLANILHA = '';

// Formulários aceitos: código enviado pela página → configuração.
//   aba:          nome da aba da planilha
//   obrigatorias: colunas que precisam vir preenchidas em toda linha
//   pasta:        (opcional) pasta do Google Drive onde os anexos são salvos.
//                 É criada automaticamente na raiz do Drive de quem implanta o script.
//                 Os arquivos ficam privados (só o dono e quem ele compartilhar).
const FORMULARIOS = {
  tomate: {
    aba: 'Tomate - Tecnologia',
    obrigatorias: ['Técnico', 'Região', 'Município', 'Tipo de produção'],
  },
  tecnico: {
    aba: 'Cadastro de Técnicos',
    obrigatorias: ['Regional', 'Município de lotação', 'Nome completo', 'CPF', 'RG',
      'Data de emissão RG', 'Nome da mãe', 'Naturalidade', 'Estado civil',
      'Tipo de vínculo', 'Formação', 'E-mail institucional', 'Sistemas'],
    pasta: 'Cadastro de Técnicos - Documentos',
  },
};

// Anexos: limite por arquivo e formatos aceitos.
const MAX_BYTES_ARQUIVO = 5 * 1024 * 1024;
const TIPOS_ARQUIVO = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

function doPost(e) {
  const trava = LockService.getScriptLock();
  try {
    trava.waitLock(20000); // evita perda de linhas em envios simultâneos

    const dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Campo "armadilha" contra robôs: pessoas não o preenchem.
    if (dados.armadilha) return resposta_({ ok: true });

    const config = FORMULARIOS[dados.formulario];
    if (!config) return resposta_({ ok: false, erro: 'Formulário desconhecido.' });

    const linhas = Array.isArray(dados.linhas) ? dados.linhas.slice(0, 10) : [];
    if (!linhas.length) return resposta_({ ok: false, erro: 'Nenhuma resposta recebida.' });
    for (const l of linhas) {
      const falta = config.obrigatorias.filter(c => !String(l[c] || '').trim());
      if (falta.length) return resposta_({ ok: false, erro: 'Campos obrigatórios: ' + falta.join(', ') });
    }

    // Anexos (só para formulários com "pasta"): salvos no Drive, link na planilha.
    const arquivos = Array.isArray(dados.arquivos) ? dados.arquivos.slice(0, 6) : [];
    if (arquivos.length) {
      if (!config.pasta) return resposta_({ ok: false, erro: 'Este formulário não aceita anexos.' });
      const erroArq = validarArquivos_(arquivos);
      if (erroArq) return resposta_({ ok: false, erro: erroArq });
      const links = salvarArquivos_(config.pasta, linhas[0], arquivos);
      linhas.forEach(l => Object.assign(l, links));
    }

    const aba = obterAba_(config.aba);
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
  Object.values(FORMULARIOS).forEach(cfg => {
    const aba = obterAba_(cfg.aba);
    Logger.log('Aba pronta: "%s" em %s', cfg.aba, aba.getParent().getUrl());
    if (cfg.pasta) Logger.log('Pasta de anexos: %s', obterPasta_(cfg.pasta).getUrl());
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

function obterPasta_(nome) {
  const existentes = DriveApp.getFoldersByName(nome);
  return existentes.hasNext() ? existentes.next() : DriveApp.createFolder(nome);
}

function validarArquivos_(arquivos) {
  for (const a of arquivos) {
    if (!a || !a.coluna || !a.base64) return 'Anexo incompleto.';
    if (!TIPOS_ARQUIVO[a.tipo]) return 'Formato de anexo não aceito: ' + a.nome;
    // Tamanho aproximado a partir do base64 (4 caracteres → 3 bytes).
    if (String(a.base64).length * 3 / 4 > MAX_BYTES_ARQUIVO) return 'Anexo maior que o limite: ' + a.nome;
  }
  return '';
}

/**
 * Cria uma subpasta por envio (ex.: "12345678901 - Maria da Silva - 2026-12-01 14h30")
 * e devolve { coluna: link } para gravar na planilha.
 */
function salvarArquivos_(nomePasta, linha, arquivos) {
  const carimbo = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH'h'mm");
  const ident = [linha['CPF'], linha['Nome completo'], carimbo].filter(Boolean).join(' - ');
  const sub = obterPasta_(nomePasta).createFolder(ident.replace(/[\\/:*?"<>|]/g, '').slice(0, 150));
  const links = { 'Pasta dos documentos': sub.getUrl() };
  arquivos.forEach(a => {
    const nome = (a.coluna.replace(/^Arquivo - /, '') + '.' + TIPOS_ARQUIVO[a.tipo]).replace(/[\\/:*?"<>|]/g, '-');
    const blob = Utilities.newBlob(Utilities.base64Decode(a.base64), a.tipo, nome);
    links[a.coluna] = sub.createFile(blob).getUrl();
  });
  return links;
}

// Corta textos longos e impede que conteúdo seja interpretado como fórmula.
function limpar_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  let t = String(v).trim().slice(0, 2000);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  // Números de documento (CPF, RG, matrícula) ficam como texto, sem perder zeros à esquerda.
  else if (/^0\d+$|^\d{8,}$/.test(t)) t = "'" + t;
  return t;
}

function resposta_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}
