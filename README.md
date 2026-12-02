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

Os resultados de produtos são apresentados com nome, quantidade, local e valores retornados pelo webhook.

## Instalação e configuração

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env` e configure `NOME_DO_GRUPO` e `WEBHOOK_URL`.
3. Inicie o bot:
   ```bash
   npm start
   ```

Na primeira execução, escaneie o QR code exibido no terminal com o WhatsApp. A sessão será salva localmente.
