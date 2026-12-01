/**
 * Cadastro de Técnicos nos Sistemas de Crédito Rural · IDR-Paraná
 * Recebe os envios de creditorural.github.io/formulario/cadastro-tecnico/,
 * grava uma linha por técnico em uma planilha própria e salva os anexos
 * em uma pasta do Google Drive.
 *
 * Projeto independente do formulário do Tomate: planilha, script e URL próprios.
 *
 * O formulário envia um JSON:
 *   { formulario: 'tecnico', armadilha, linha: {coluna: valor, ...},
 *     arquivos: [ {coluna, nome, tipo, base64}, ... ] }
 *
 * Como usar: veja apps-script/cadastro-tecnico/README.md
 */

// Planilha "Cadastro de Técnicos" (pasta "Cadastro de Técnicos - Crédito Rural" no Drive).
// ID = trecho entre /d/ e /edit na URL.
const ID_PLANILHA = '1USquMwrPcqzY0kxKs300kT4Idk8Gw2YtiBNXPfKCSqo';
const NOME_ABA = 'Cadastro de Técnicos';

// Pasta "Documentos" (dentro de "Cadastro de Técnicos - Crédito Rural"), onde os
// anexos são salvos. Se ficar '', é criada uma pasta NOME_PASTA na raiz do Drive.
const ID_PASTA = '1_PbIvscAfPSMkk7nVVG68a3csHSiXc1j';
const NOME_PASTA = 'Cadastro de Técnicos - Documentos';

const OBRIGATORIAS = ['Regional', 'Município de lotação', 'Nome completo', 'CPF', 'RG',
  'Data de emissão RG', 'Nome da mãe', 'Naturalidade', 'Estado civil',
  'Tipo de vínculo', 'Formação', 'E-mail institucional', 'Sistemas'];

// Anexos: limite por arquivo e formatos aceitos.
const MAX_ARQUIVOS = 6;
const MAX_BYTES_ARQUIVO = 5 * 1024 * 1024;
const TIPOS_ARQUIVO = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

function doPost(e) {
  const trava = LockService.getScriptLock();
  try {
    trava.waitLock(20000); // evita perda de linhas em envios simultâneos

    const dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Campo "armadilha" contra robôs: pessoas não o preenchem.
    if (dados.armadilha) return resposta_({ ok: true });
    if (dados.formulario !== 'tecnico') return resposta_({ ok: false, erro: 'Formulário desconhecido.' });

    const linha = dados.linha && typeof dados.linha === 'object' ? dados.linha : null;
    if (!linha) return resposta_({ ok: false, erro: 'Nenhuma resposta recebida.' });
    const falta = OBRIGATORIAS.filter(c => !String(linha[c] || '').trim());
    if (falta.length) return resposta_({ ok: false, erro: 'Campos obrigatórios: ' + falta.join(', ') });

    const arquivos = Array.isArray(dados.arquivos) ? dados.arquivos : [];
    const erroArq = validarArquivos_(arquivos);
    if (erroArq) return resposta_({ ok: false, erro: erroArq });

    // Anexos no Drive; os links vão para a planilha.
    Object.assign(linha, salvarArquivos_(linha, arquivos));

    const aba = obterAba_();
    const cabecalho = garantirColunas_(aba, linha);
    const agora = new Date();
    const valores = cabecalho.map(col => col === 'Data/hora' ? agora : limpar_(linha[col]));
    aba.getRange(aba.getLastRow() + 1, 1, 1, cabecalho.length).setValues([valores]);
    return resposta_({ ok: true });
  } catch (erro) {
    console.error(erro);
    return resposta_({ ok: false, erro: 'Não foi possível registrar o cadastro.' });
  } finally {
    trava.releaseLock();
  }
}

/** Abra a URL do Web App no navegador para conferir se está no ar. */
function doGet() {
  return resposta_({ ok: true, mensagem: 'Web App do Cadastro de Técnicos ativo.' });
}

/** Execute uma vez pelo editor para autorizar o acesso e criar a aba e a pasta. */
function configurar() {
  const aba = obterAba_();
  if (aba.getLastColumn()) {
    aba.getRange(1, 1, 1, aba.getLastColumn())
      .setFontWeight('bold').setBackground('#1560a8').setFontColor('#ffffff').setWrap(true);
    aba.setFrozenRows(1);
    aba.setFrozenColumns(5);
    aba.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }
  Logger.log('Aba pronta: "%s" em %s', NOME_ABA, aba.getParent().getUrl());
  Logger.log('Pasta de anexos: %s', obterPasta_().getUrl());
}

// ---------------------------------------------------------------- auxiliares

function obterAba_() {
  const planilha = ID_PLANILHA ? SpreadsheetApp.openById(ID_PLANILHA) : SpreadsheetApp.getActiveSpreadsheet();
  if (!planilha) throw new Error('Defina ID_PLANILHA ou crie o script a partir da planilha.');
  const aba = planilha.getSheetByName(NOME_ABA);
  if (aba) return aba;
  // Planilha nova com uma única aba: usa essa aba (com o cabeçalho já pronto) e a renomeia.
  const abas = planilha.getSheets();
  if (abas.length === 1) return abas[0].setName(NOME_ABA);
  return planilha.insertSheet(NOME_ABA);
}

function obterPasta_() {
  if (ID_PASTA) return DriveApp.getFolderById(ID_PASTA);
  const existentes = DriveApp.getFoldersByName(NOME_PASTA);
  return existentes.hasNext() ? existentes.next() : DriveApp.createFolder(NOME_PASTA);
}

/** Lê o cabeçalho da aba e acrescenta no fim as colunas que ainda não existem. */
function garantirColunas_(aba, linha) {
  const ultimaCol = aba.getLastColumn();
  const atual = ultimaCol ? aba.getRange(1, 1, 1, ultimaCol).getValues()[0].map(String) : [];
  const cabecalho = atual.length ? atual.slice() : ['Data/hora'];

  Object.keys(linha).forEach(col => {
    if (cabecalho.indexOf(col) === -1) cabecalho.push(col);
  });

  if (cabecalho.length !== atual.length) {
    aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho])
      .setFontWeight('bold').setBackground('#1560a8').setFontColor('#ffffff').setWrap(true);
    aba.setFrozenRows(1);
    aba.setFrozenColumns(Math.min(5, cabecalho.length));
    aba.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }
  return cabecalho;
}

function validarArquivos_(arquivos) {
  if (arquivos.length > MAX_ARQUIVOS) return 'Anexos demais.';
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
function salvarArquivos_(linha, arquivos) {
  if (!arquivos.length) return {};
  const proibidos = /[\\/:*?"<>|]/g;
  const carimbo = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH'h'mm");
  const ident = [linha['CPF'], linha['Nome completo'], carimbo].filter(Boolean).join(' - ');
  const sub = obterPasta_().createFolder(ident.replace(proibidos, '').slice(0, 150));
  const links = { 'Pasta dos documentos': sub.getUrl() };
  arquivos.forEach(a => {
    const nome = (a.coluna.replace(/^Arquivo - /, '') + '.' + TIPOS_ARQUIVO[a.tipo]).replace(proibidos, '-');
    const blob = Utilities.newBlob(Utilities.base64Decode(a.base64), a.tipo, nome);
    links[a.coluna] = sub.createFile(blob).getUrl();
  });
  return links;
}

// Corta textos longos, impede que conteúdo seja interpretado como fórmula e
// mantém números de documento (CPF, RG, matrícula) como texto, sem perder zeros.
function limpar_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  let t = String(v).trim().slice(0, 2000);
  if (/^[=+\-@]/.test(t) || /^\d+$/.test(t) || /^\d{2}\/\d{2}\/\d{4}$/.test(t)) t = "'" + t;
  return t;
}

function resposta_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}
