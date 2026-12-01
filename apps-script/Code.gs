/**
 * Formulário de Perguntas · Crédito Rural e Fundiário (IDR-Paraná)
 * Recebe as respostas enviadas pelo formulário (formulario/index.html)
 * e registra cada uma como uma nova linha na planilha Google.
 *
 * Como usar: veja apps-script/README.md
 */

// ID da planilha (o trecho entre /d/ e /edit na URL da planilha).
// Deixe vazio ('') se o script foi criado pela própria planilha
// (Extensões > Apps Script); nesse caso, a planilha vinculada é usada.
const ID_PLANILHA = '';

// Nome da aba onde as respostas serão gravadas (criada se não existir).
const NOME_ABA = 'Respostas';

// Colunas da planilha, na ordem. O valor à esquerda é o atributo "name"
// do campo no formulário HTML; o da direita é o título da coluna.
const CAMPOS = [
  ['nome',        'Nome'],
  ['email',       'E-mail'],
  ['municipio',   'Município'],
  ['vinculo',     'Vínculo'],
  ['temas',       'Temas de interesse'],
  ['avaliacao',   'Avaliação dos materiais (1 a 5)'],
  ['pergunta',    'Pergunta / dúvida'],
  ['autoriza',    'Autoriza contato'],
];

/** Recebe o envio do formulário. */
function doPost(e) {
  const trava = LockService.getScriptLock();
  try {
    trava.waitLock(20000); // evita linhas sobrepostas em envios simultâneos

    const p = (e && e.parameters) || {};

    // Campo "armadilha" contra robôs: pessoas não o preenchem.
    if (valor_(p, 'site_url')) return resposta_({ ok: true });

    if (!valor_(p, 'nome') || !valor_(p, 'pergunta')) {
      return resposta_({ ok: false, erro: 'Preencha os campos obrigatórios.' });
    }

    const aba = obterAba_();
    const linha = [new Date()].concat(CAMPOS.map(([chave]) => limpar_(valor_(p, chave))));
    aba.appendRow(linha);

    return resposta_({ ok: true, linha: aba.getLastRow() });
  } catch (erro) {
    console.error(erro);
    return resposta_({ ok: false, erro: 'Não foi possível registrar a resposta.' });
  } finally {
    trava.releaseLock();
  }
}

/** Permite testar se o Web App está no ar abrindo a URL no navegador. */
function doGet() {
  return resposta_({ ok: true, mensagem: 'Web App do formulário ativo.' });
}

/** Execute uma vez pelo editor para criar a aba e os cabeçalhos. */
function configurar() {
  const aba = obterAba_();
  Logger.log('Aba pronta: "%s" na planilha %s', aba.getName(), aba.getParent().getUrl());
}

// ---------------------------------------------------------------- auxiliares

function obterAba_() {
  const planilha = ID_PLANILHA
    ? SpreadsheetApp.openById(ID_PLANILHA)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!planilha) {
    throw new Error('Defina ID_PLANILHA ou crie o script a partir da planilha.');
  }

  let aba = planilha.getSheetByName(NOME_ABA);
  if (!aba) aba = planilha.insertSheet(NOME_ABA);

  if (aba.getLastRow() === 0) {
    const cabecalho = ['Data/hora'].concat(CAMPOS.map(([, titulo]) => titulo));
    aba.appendRow(cabecalho);
    aba.getRange(1, 1, 1, cabecalho.length)
      .setFontWeight('bold').setBackground('#1560a8').setFontColor('#ffffff');
    aba.setFrozenRows(1);
    aba.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }
  return aba;
}

// Junta valores de campos com múltipla escolha (ex.: caixas de seleção).
function valor_(p, chave) {
  const v = p[chave];
  if (!v) return '';
  return Array.isArray(v) ? v.join(', ') : String(v);
}

// Corta textos longos e impede que conteúdo seja interpretado como fórmula.
function limpar_(texto) {
  let t = String(texto).trim().slice(0, 5000);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

function resposta_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}
