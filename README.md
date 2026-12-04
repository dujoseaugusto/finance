# whatsapp-financas

Bot local que encaminha mensagens do grupo configurado no WhatsApp para um webhook do Google Apps Script.

## Consultas pelo WhatsApp

No grupo configurado, quando uma pessoa enviar um texto que não seja reconhecido como registro financeiro, o bot exibirá um menu:

- `1` consulta as contas fixas do mês e lista cada conta usando o ícone de status e o nome.
- `2` solicita uma palavra ou nome de produto e pesquisa as compras correspondentes.

Depois de uma busca por produto, é possível enviar outra palavra para consultar novamente ou digitar `MENU` para voltar às opções. Imagens e mensagens com números continuam seguindo o fluxo de registro financeiro, mesmo durante uma consulta. As respostas ao menu e à solicitação da palavra devem ser enviadas em até cinco minutos. As consultas usam o mesmo `WEBHOOK_URL` dos registros. A consulta de contas fixas envia:

```json
{"acao":"listarItensAPagar"}
```

A consulta de produtos envia a palavra informada no campo `q`:

```json
{"acao":"consultarProdutos","q":"leite"}
```

Os resultados de produtos são apresentados com nome, quantidade, local e valores retornados pelo webhook. Campos de local ou valores ausentes aparecem como `Não informado`.

## Instalação e configuração

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env` e configure `NOME_DO_GRUPO` e `WEBHOOK_URL`.
   Para habilitar o grupo exclusivo de notinhas, configure também
   `WHATSAPP_GROUP_NOTINHAS_ID` com o ID do grupo (terminado em `@g.us`). Essa
   variável é opcional; sem ela, o bot mantém o roteamento atual.
3. Inicie o bot:
   ```bash
   npm start
   ```

Na primeira execução, escaneie o QR code exibido no terminal com o WhatsApp. A sessão será salva localmente.

Mensagens do grupo de notinhas são enviadas ao webhook com `acao: "registrarProdutos"`.
Imagens têm prioridade sobre legendas, e a resposta do webhook é enviada de volta
ao grupo. As mensagens do grupo principal continuam usando o fluxo existente de
registro de gastos.

No grupo de notinhas, envie `consulta` (maiúsculas/minúsculas são aceitas) para
iniciar diretamente a busca de produtos por palavra. Envie `SAIR` para encerrar
a consulta; após cinco minutos sem atividade, o bot encerra o modo de consulta e
avisa no grupo. Os resultados mostram apenas produto, mercado e valor unitário
positivo. Itens sem valor unitário positivo são omitidos, e imagens continuam
sendo encaminhadas para registro de produtos.
Após uma resposta de sucesso (produtos adicionados ou já existentes), o bot
também tenta remover a imagem para todos. Para imagens enviadas por outras
pessoas, o WhatsApp pode exigir que o bot seja administrador do grupo.

Para validar localmente o formato dos payloads, o timeout e o roteamento por ID
sem chamar o webhook real, execute:

```bash
node test-registrar-produtos.js
```
