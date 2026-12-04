const axios = require('axios');
const { createHash } = require('crypto');

const webhookUrl = process.env.WEBHOOK_URL;
const registrarProdutosTimeoutMs = 35000;
const logRegistrarProdutosCurlOnce = process.env.LOG_NOTINHAS_CURL_ONCE === 'true';
let registrarProdutosCurlDumped = false;

function quoteForShell(value) {
  return `'${String(value).replace(/'/g, "'\\''")}'`;
}

function buildRegistrarProdutosCurlCommand(url, payload) {
  return [
    'curl --location --request POST',
    `--max-time ${Math.ceil(registrarProdutosTimeoutMs / 1000)}`,
    `--header ${quoteForShell('Content-Type: application/json')}`,
    `--header ${quoteForShell('Accept: application/json, text/plain, */*')}`,
    `--data-raw ${quoteForShell(JSON.stringify(payload))}`,
    quoteForShell(url),
  ].join(' \\\n  ');
}

function dumpRegistrarProdutosCurl(payload) {
  if (!logRegistrarProdutosCurlOnce || registrarProdutosCurlDumped) {
    return;
  }

  if (!process.stdout.isTTY) {
    console.warn('cURL de registrarProdutos não exibido: execute o bot em um terminal interativo.');
    return;
  }

  registrarProdutosCurlDumped = true;
  process.stdout.write([
    '',
    'ATENÇÃO: este cURL contém a URL do webhook e a imagem em base64; não compartilhe a saída.',
    buildRegistrarProdutosCurlCommand(webhookUrl, payload),
    '',
  ].join('\n'));
}

function isNotinhasGroup(chatId, notinhasGroupId) {
  return Boolean(notinhasGroupId && chatId === notinhasGroupId);
}

function toImageDataUri(mimetype, imagemBase64) {
  if (typeof imagemBase64 !== 'string' || !imagemBase64) {
    return null;
  }

  if (imagemBase64.startsWith('data:')) {
    return imagemBase64;
  }

  return `data:${mimetype};base64,${imagemBase64}`;
}

function getImageFingerprint(imagemBase64) {
  const base64 = imagemBase64
    .replace(/^data:[^,]*;base64,/i, '')
    .replace(/\s/g, '');
  const image = Buffer.from(base64, 'base64');

  return {
    imageByteLength: image.length,
    imageSha256: createHash('sha256').update(image).digest('hex'),
  };
}

function buildRegistrarProdutosPayload({ texto, imagemBase64 } = {}) {
  if (typeof imagemBase64 === 'string' && imagemBase64.length > 0) {
    return { acao: 'registrarProdutos', texto: '', imagemBase64 };
  }

  if (typeof texto === 'string' && texto.trim()) {
    return { acao: 'registrarProdutos', texto: texto.trim() };
  }

  return null;
}

function registrarProdutosFoiSucesso(mensagem) {
  if (typeof mensagem !== 'string') {
    return false;
  }

  const resposta = mensagem.trimStart();
  return resposta.startsWith('✅')
    || /nenhum\s+produto\s+novo\b/i.test(resposta);
}

function logRequestFailure(error) {
  const errorMessage = error?.message || String(error);
  console.error(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'error',
    event: 'registrar_produtos_request_failed',
    errorName: error?.name || 'Error',
    errorMessage: webhookUrl
      ? errorMessage.split(webhookUrl).join('[URL REDIGIDA]')
      : errorMessage,
    ...(error?.code ? { errorCode: error.code } : {}),
    ...(error?.response?.status ? { httpStatus: error.response.status } : {}),
  }));
}

async function enviarRegistrarProdutos({ texto, imagemBase64 }) {
  const payload = buildRegistrarProdutosPayload({ texto, imagemBase64 });
  if (!payload) {
    return { erro: 'Envie uma imagem ou descreva os produtos.' };
  }

  if (!webhookUrl) {
    logRequestFailure(new Error('WEBHOOK_URL não está configurada.'));
    return { erro: 'Não foi possível enviar a notinha. Tente novamente.' };
  }

  try {
    dumpRegistrarProdutosCurl(payload);
    const response = await axios.post(webhookUrl, payload, {
      timeout: registrarProdutosTimeoutMs,
      headers: { 'Content-Type': 'application/json' },
    });

    if (typeof response.data?.mensagem === 'string') {
      return { mensagem: response.data.mensagem };
    }

    if (typeof response.data?.erro === 'string') {
      return { erro: response.data.erro };
    }

    logRequestFailure(new Error('Resposta inválida ao registrar produtos.'));
    return { erro: 'Não foi possível processar a notinha. Tente novamente.' };
  } catch (error) {
    logRequestFailure(error);
    if (typeof error.response?.data?.erro === 'string') {
      return { erro: error.response.data.erro };
    }
    if (typeof error.response?.data?.mensagem === 'string') {
      return { mensagem: error.response.data.mensagem };
    }
    return { erro: 'Não foi possível enviar a notinha. Tente novamente.' };
  }
}

module.exports = {
  buildRegistrarProdutosCurlCommand,
  buildRegistrarProdutosPayload,
  enviarRegistrarProdutos,
  getImageFingerprint,
  isNotinhasGroup,
  registrarProdutosFoiSucesso,
  toImageDataUri,
};
