# Formulários de campo → Planilha Google (Apps Script)

| Formulário | Endereço | Aba da planilha |
|---|---|---|
| Levantamento de Tecnologia: Tomate | `creditorural.github.io/formulario/tomate/` | `Tomate - Tecnologia` |
| Cadastro de Técnicos nos Sistemas | `creditorural.github.io/formulario/cadastro-tecnico/` | `Cadastro de Técnicos` |

Cada envio é recebido pelo script `Code.gs` e gravado na planilha.

## Como os dados ficam na planilha (Tomate)

- **Uma linha por sistema de produção.** Se o técnico marcar Céu Aberto e
  Ambiente Protegido, o envio gera duas linhas com o mesmo **ID do envio**.
- Colunas fixas: Data/hora, ID do envio, Técnico, Região, Município, Tipo de produção,
  Irrigação, Adubação mineral, Adubação orgânica, Ciclo médio (dias), Cultivar 1 a 5,
  Sem geada, Observações.
- **36 colunas "Produção Jan 1-10" … "Produção Dez 21-31"** e
  **36 colunas "Geada Jan 1-10" … "Geada Dez 21-31"**, com 1 (marcado) ou 0.
  Assim, um `SOMA` ou tabela dinâmica por coluna mostra o calendário de
  produção e de geada por região ou sistema.
- A geada é informada uma vez por município e repetida nas linhas de cada sistema.

## Como os dados ficam na planilha (Cadastro de Técnicos)

- **Uma linha por técnico**, com lotação, dados pessoais, vínculo, dados profissionais
  e os sistemas pedidos (coluna `Sistemas` e uma coluna Sim/Não para CAF, SAF e Portal BB).
- CPF, RG e matrícula são gravados como texto (não perdem zeros à esquerda).
- **Anexos vão para o Google Drive**, na pasta `Cadastro de Técnicos - Documentos`
  (criada sozinha no Drive de quem implantou o script), com uma subpasta por envio
  (`CPF - Nome - data hora`). A planilha recebe o link da subpasta e de cada arquivo.
- Anexos aceitos: PDF, JPG e PNG, até 5 MB cada. Documento com foto e certificado
  CAF/Enagro são obrigatórios; a página do Diário Oficial só para **Cedido** e a página
  do contrato na carteira só para **Terceirizado**. A matrícula é opcional só para terceirizados.
- Os arquivos e a planilha têm dados pessoais (CPF, RG, nome da mãe): mantenha a pasta
  e a planilha compartilhadas apenas com quem faz os cadastros.

## 1. Criar a planilha e o script

1. Crie uma planilha no Google Planilhas.
2. Abra **Extensões → Apps Script**, apague o conteúdo de `Código.gs` e cole o de `apps-script/Code.gs`. Salve.
3. Selecione a função **configurar** e clique em **Executar**. Autorize o acesso.
   A aba `Tomate - Tecnologia` é criada; os cabeçalhos aparecem no primeiro envio.

## 2. Publicar como Web App

1. **Implantar → Nova implantação → App da Web**.
2. **Executar como:** Eu · **Quem pode acessar:** Qualquer pessoa.
3. Copie a URL (termina em `/exec`) e teste no navegador: deve aparecer `{"ok":true,...}`.

## 3. Ligar o formulário

Em `formulario/tomate/index.html`, troque `COLE_AQUI_A_URL_DO_WEB_APP` pela URL copiada.
Enquanto a URL não estiver configurada, o botão de enviar valida o formulário e mostra
no console do navegador as linhas que seriam gravadas (útil para testar).

## Atualizar o script já publicado (ao incluir o Cadastro de Técnicos)

1. Cole o novo `Code.gs` no editor do Apps Script e salve.
2. Execute **configurar** de novo: o Google pede autorização para o **Google Drive**
   (necessária para salvar os anexos). A aba e a pasta são criadas.
3. **Implantar → Gerenciar implantações → Editar → Nova versão**. A URL não muda,
   então os dois formulários continuam funcionando.

## Novos formulários

1. Copie a pasta `formulario/tomate/` (ex.: `formulario/morango/`) e mude `FORMULARIO = 'morango'`.
2. Em `Code.gs`, acrescente em `FORMULARIOS`: `morango: { aba: 'Morango - Tecnologia', obrigatorias: [...] },`
   (inclua `pasta: '...'` se o formulário tiver anexos).
3. Republique: **Implantar → Gerenciar implantações → Editar → Nova versão** (a URL não muda).

As colunas são criadas a partir dos nomes enviados pela página; perguntas novas viram
colunas novas no fim da aba, sem alterar o script.

## Proteções

- `LockService` evita perda de linhas em envios simultâneos.
- Campo invisível descarta envios de robôs.
- Textos iniciados por `=`, `+`, `-` ou `@` são gravados como texto, não como fórmula.
- Validação no navegador (campos obrigatórios destacados) e no script.
