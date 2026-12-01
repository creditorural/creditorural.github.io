# Cadastro de Técnicos → Planilha Google + Drive (Apps Script)

Projeto **separado** do formulário do Tomate: planilha própria, script próprio e URL própria.

| Formulário | Endereço | Planilha / aba |
|---|---|---|
| Cadastro de Técnicos nos Sistemas | `creditorural.github.io/formulario/cadastro-tecnico/` | planilha nova, aba `Cadastro de Técnicos` |

## Como os dados ficam

- **Uma linha por técnico:** lotação, dados pessoais, vínculo, dados profissionais e os
  sistemas pedidos (coluna `Sistemas` e uma coluna Sim/Não para CAF, SAF e Portal BB).
- CPF, RG, matrícula e datas são gravados como texto (não perdem zeros à esquerda).
- **Anexos vão para o Google Drive**, na pasta `Cadastro de Técnicos - Documentos`
  (criada no Drive de quem implanta o script, ou a pasta indicada em `ID_PASTA`),
  com uma subpasta por envio (`CPF - Nome - data hora`). A planilha recebe o link da
  subpasta e de cada arquivo.
- Anexos aceitos: PDF, JPG e PNG, até 5 MB cada. Documento com foto e certificado
  CAF/Enagro são obrigatórios; a página do Diário Oficial só para **Cedido** e a página
  do contrato na carteira só para **Terceirizado**. A matrícula é opcional só para terceirizados.
- A planilha e a pasta têm dados pessoais (CPF, RG, nome da mãe): compartilhe apenas
  com quem faz os cadastros.

## 1. Criar a planilha e o script

1. Crie uma **planilha nova** no Google Planilhas (não use a do Tomate).
2. Nela, abra **Extensões → Apps Script**, apague o conteúdo de `Código.gs` e cole o de
   `apps-script/cadastro-tecnico/Code.gs`. Salve.
3. (Opcional) Para salvar os anexos numa pasta que já existe, cole o ID dela em `ID_PASTA`.
4. Selecione a função **configurar** e clique em **Executar**. Autorize o acesso à planilha
   e ao Google Drive. A aba e a pasta são criadas; os links aparecem no registro de execução.

## 2. Publicar como Web App

1. **Implantar → Nova implantação → App da Web**.
2. **Executar como:** Eu · **Quem pode acessar:** Qualquer pessoa.
3. Copie a URL (termina em `/exec`) e teste no navegador: deve aparecer `{"ok":true,...}`.

## 3. Ligar o formulário

Em `formulario/cadastro-tecnico/index.html`, troque `COLE_AQUI_A_URL_DO_WEB_APP` pela URL copiada.
Enquanto a URL não estiver configurada, o botão de enviar valida o formulário e mostra
no console do navegador a linha que seria gravada.

Ao alterar o script depois: **Implantar → Gerenciar implantações → Editar → Nova versão**
(a URL não muda).

## Proteções

- `LockService` evita perda de linhas em envios simultâneos.
- Campo invisível descarta envios de robôs.
- Validação no navegador e no script (campos obrigatórios, formato e tamanho dos anexos).
- Textos iniciados por `=`, `+`, `-` ou `@` são gravados como texto, não como fórmula.
