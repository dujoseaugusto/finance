const assert = require('node:assert/strict');

process.env.WEBHOOK_URL = 'https://example.test/exec';

const axios = require('axios');
const { isConsultationTrigger } = require('./utils/consultation');
const {
  formatProductSearchResults,
  isValidProductSearchResponse,
  normalizeProductSearchResponse,
  summarizeProductSearchResponse,
} = require('./utils/productSearchResponse');
const {
  buildRegistrarProdutosCurlCommand,
  buildRegistrarProdutosPayload,
  enviarRegistrarProdutos,
  getImageFingerprint,
  isNotinhasGroup,
  registrarProdutosFoiSucesso,
  toImageDataUri,
} = require('./services/appsScript');

const originalAdapter = axios.defaults.adapter;
const requests = [];

axios.defaults.adapter = async (config) => {
  const body = JSON.parse(config.data);
  requests.push({ body, config });
  return {
    data: body.texto === 'erro-backend'
      ? { erro: 'Erro informado pelo backend.' }
      : { mensagem: '✅ Produtos adicionados.' },
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  };
};

async function run() {
  assert.equal(isConsultationTrigger('consulta'), true);
  assert.equal(isConsultationTrigger('CONSULTA'), true);
  assert.equal(isConsultationTrigger('quero consulta, por favor'), true);
  assert.equal(isConsultationTrigger('consultar arroz'), false);

  const validSearchResponse = {
    consulta: 'azeite',
    abasConsultadas: ['Dezembro'],
    total: 1,
    itens: [{
      produto: 'azeite',
      qtd: 1,
      local: '',
      valor: null,
      valorUnitario: null,
    }],
  };
  assert.equal(isValidProductSearchResponse(validSearchResponse), true);
  assert.equal(
    isValidProductSearchResponse(JSON.stringify(validSearchResponse)),
    false,
  );
  assert.deepEqual(normalizeProductSearchResponse(JSON.stringify(validSearchResponse)), validSearchResponse);
  const responseSummary = summarizeProductSearchResponse({
    ...validSearchResponse,
    itens: [{
      produto: 'Produto privado',
      qtd: 'invalida',
      local: 'Loja privada',
      valor: 12,
      valorUnitario: 12,
    }],
  });
  assert.equal(responseSummary.firstItemFieldTypes.qtd, 'string');
  assert.equal(JSON.stringify(responseSummary).includes('Produto privado'), false);
  assert.equal(isValidProductSearchResponse({
    ...validSearchResponse,
    itens: [{
      produto: 'Azeite',
      qtd: '1',
      local: 'Mercado',
      valor: 10,
      valorUnitario: 10,
    }],
  }), false);
  const currencyFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
  const searchResultsWithMixedPrices = {
    consulta: 'azeite',
    abasConsultadas: ['Dezembro 2026'],
    total: 3,
    itens: [
      {
        produto: 'Azeite Cocinero',
        qtd: 1,
        local: 'Mercado Lima',
        valor: 32.99,
        valorUnitario: 32.99,
      },
      {
        produto: 'Azeite sem valor',
        qtd: 1,
        local: '',
        valor: null,
        valorUnitario: null,
      },
      {
        produto: 'Azeite sem preço positivo',
        qtd: 1,
        local: 'Mercado Lima',
        valor: 0,
        valorUnitario: 0,
      },
    ],
  };
  const notinhasResults = formatProductSearchResults(
    searchResultsWithMixedPrices,
    currencyFormatter,
    true,
  );
  assert.match(notinhasResults, /Azeite Cocinero/);
  assert.match(notinhasResults, /Mercado: Mercado Lima/);
  assert.match(notinhasResults, /Valor unitário:.*32,99/);
  assert.doesNotMatch(notinhasResults, /Quantidade:|Valor:/);
  assert.doesNotMatch(notinhasResults, /Azeite sem valor|Azeite sem preço positivo/);

  const mainGroupResults = formatProductSearchResults(
    searchResultsWithMixedPrices,
    currencyFormatter,
  );
  assert.match(mainGroupResults, /Quantidade:/);
  assert.match(mainGroupResults, /Valor:/);
  assert.match(mainGroupResults, /Azeite sem valor/);

  const fakeImage = 'data:image/jpeg;base64,ZmFrZS1pbWFnZQ==';
  assert.deepEqual(buildRegistrarProdutosPayload({
    imagemBase64: fakeImage,
    texto: 'Legenda ignorada',
  }), {
    acao: 'registrarProdutos',
    texto: '',
    imagemBase64: fakeImage,
  });
  assert.deepEqual(buildRegistrarProdutosPayload({ texto: '  arroz 5,00  ' }), {
    acao: 'registrarProdutos',
    texto: 'arroz 5,00',
  });
  assert.equal(buildRegistrarProdutosPayload({ texto: '  ' }), null);
  assert.equal(
    toImageDataUri('image/jpeg', 'ZmFrZS1pbWFnZQ=='),
    'data:image/jpeg;base64,ZmFrZS1pbWFnZQ==',
  );
  assert.equal(toImageDataUri('image/jpeg', fakeImage), fakeImage);
  const fingerprint = getImageFingerprint('ZmFrZS1pbWFnZQ==');
  assert.equal(fingerprint.imageByteLength, 10);
  assert.match(fingerprint.imageSha256, /^[a-f0-9]{64}$/);

  const imageDataUri = toImageDataUri('image/jpeg', 'ZmFrZS1pbWFnZQ==');
  const imageResponse = await enviarRegistrarProdutos({ imagemBase64: imageDataUri });
  assert.deepEqual(imageResponse, { mensagem: '✅ Produtos adicionados.' });
  assert.deepEqual(requests[0].body, {
    acao: 'registrarProdutos',
    texto: '',
    imagemBase64: imageDataUri,
  });
  assert.equal(requests[0].config.timeout, 35000);
  assert.equal(Object.hasOwn(requests[0].body, 'usuario'), false);
  const curlCommand = buildRegistrarProdutosCurlCommand(
    'https://example.test/exec',
    requests[0].body,
  );
  assert.match(curlCommand, /curl --location --request POST/);
  assert.match(curlCommand, /--max-time 35/);
  assert.match(curlCommand, /Content-Type: application\/json/);
  assert.match(curlCommand, /data:image\/jpeg;base64/);

  const textResponse = await enviarRegistrarProdutos({ texto: 'arroz 5,00' });
  assert.deepEqual(textResponse, { mensagem: '✅ Produtos adicionados.' });
  assert.deepEqual(requests[1].body, {
    acao: 'registrarProdutos',
    texto: 'arroz 5,00',
  });

  const backendError = await enviarRegistrarProdutos({ texto: 'erro-backend' });
  assert.deepEqual(backendError, { erro: 'Erro informado pelo backend.' });

  const requestCount = requests.length;
  assert.equal(buildRegistrarProdutosPayload({}), null);
  assert.deepEqual(await enviarRegistrarProdutos({}), {
    erro: 'Envie uma imagem ou descreva os produtos.',
  });
  assert.equal(requests.length, requestCount);

  assert.equal(isNotinhasGroup('notinhas@g.us', 'notinhas@g.us'), true);
  assert.equal(isNotinhasGroup('principal@g.us', 'notinhas@g.us'), false);
  assert.equal(isNotinhasGroup('principal@g.us', ''), false);
  assert.equal(registrarProdutosFoiSucesso('✅ 5 produtos adicionados.'), true);
  assert.equal(
    registrarProdutosFoiSucesso('ℹ️ Nenhum produto novo — 4 já estavam na tabela.'),
    true,
  );
  assert.equal(
    registrarProdutosFoiSucesso('\u200Bℹ️ Nenhum produto novo — 8 já estavam na tabela.'),
    true,
  );
  assert.equal(
    registrarProdutosFoiSucesso('ℹ️ Nenhum produto válido encontrado (2 ignorados).'),
    false,
  );
  assert.equal(registrarProdutosFoiSucesso('❌ Erro ao processar a notinha.'), false);

  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    axios.defaults.adapter = async () => {
      const error = new Error('timeout');
      error.code = 'ECONNABORTED';
      throw error;
    };
    assert.deepEqual(await enviarRegistrarProdutos({ texto: 'falha de rede' }), {
      erro: 'Não foi possível enviar a notinha. Tente novamente.',
    });
  } finally {
    console.error = originalConsoleError;
  }

  console.log('Testes de registrarProdutos concluídos. O fluxo principal permanece no caminho existente.');
}

run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    axios.defaults.adapter = originalAdapter;
  });
