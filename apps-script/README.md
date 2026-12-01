# Formulário de Perguntas → Planilha Google (Apps Script)

O formulário fica em `formulario/index.html` (publicado em
`https://creditorural.github.io/formulario/`). Cada envio é recebido pelo
script `Code.gs` e gravado como uma nova linha na planilha.

## 1. Criar a planilha e o script

1. Crie uma planilha nova no Google Planilhas (ex.: "Formulário de Perguntas").
2. Na planilha, abra **Extensões → Apps Script**.
3. Apague o conteúdo do arquivo `Código.gs` e cole todo o conteúdo de `apps-script/Code.gs`.
4. Salve (ícone de disquete).
5. No seletor de funções, escolha **configurar** e clique em **Executar**.
   Autorize o acesso quando solicitado. Isso cria a aba **Respostas** com os cabeçalhos.

> Se preferir criar o script fora da planilha (em script.google.com), preencha
> `ID_PLANILHA` com o ID da planilha (o trecho entre `/d/` e `/edit` na URL).

## 2. Publicar como Web App

1. Clique em **Implantar → Nova implantação**.
2. Em "Selecione o tipo", escolha **App da Web**.
3. Configure:
   - **Executar como:** Eu (sua conta)
   - **Quem pode acessar:** Qualquer pessoa
4. Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).
5. Teste abrindo a URL no navegador: deve aparecer `{"ok":true,...}`.

## 3. Ligar o formulário ao script

Em `formulario/index.html`, substitua:

```js
const URL_APPS_SCRIPT = 'COLE_AQUI_A_URL_DO_WEB_APP';
```

pela URL copiada. Publique a alteração no GitHub.

## Alterar as perguntas

Cada pergunta precisa existir nos **dois** arquivos com o mesmo nome:

- No HTML, o atributo `name` do campo (ex.: `<input name="telefone">`).
- No `Code.gs`, uma linha em `CAMPOS` (ex.: `['telefone', 'Telefone'],`).

A ordem de `CAMPOS` define a ordem das colunas. Se mudar as colunas depois de
já haver respostas, ajuste os cabeçalhos da planilha manualmente (ou renomeie
a aba antiga para que uma nova seja criada).

**Importante:** depois de editar o `Code.gs`, publique de novo em
**Implantar → Gerenciar implantações → (lápis) Editar → Versão: Nova versão → Implantar**.
Assim a URL continua a mesma.

## Proteções incluídas

- `LockService`: evita perda de linhas quando várias pessoas enviam ao mesmo tempo.
- Campo invisível (`site_url`) que descarta envios automáticos de robôs.
- Textos que começam com `=`, `+`, `-` ou `@` são gravados como texto, não como fórmula.
- Campos obrigatórios validados no navegador e no script.
