function normalizeProductSearchResponse(data) {
  if (typeof data !== 'string') {
    return data;
  }

  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}

function isValidProductSearchResponse(result) {
  const items = result?.itens;
  return typeof result?.consulta === 'string'
    && Array.isArray(result?.abasConsultadas)
    && result.abasConsultadas.every((sheet) => typeof sheet === 'string')
    && Number.isFinite(result?.total)
    && Array.isArray(items)
    && items.every((item) => (
      typeof item?.produto === 'string'
      && Boolean(item.produto.trim())
      && Number.isFinite(item.qtd)
      && typeof item.local === 'string'
      && (item.valor === null || Number.isFinite(item.valor))
      && (item.valorUnitario === null || Number.isFinite(item.valorUnitario))
    ));
}

function summarizeProductSearchResponse(result) {
  if (result === null) {
    return { responseType: 'null' };
  }

  if (typeof result !== 'object' || Array.isArray(result)) {
    return { responseType: Array.isArray(result) ? 'array' : typeof result };
  }

  const firstItem = Array.isArray(result.itens) ? result.itens[0] : null;
  return {
    responseType: 'object',
    keys: Object.keys(result),
    fieldTypes: {
      consulta: typeof result.consulta,
      abasConsultadas: Array.isArray(result.abasConsultadas)
        ? 'array'
        : typeof result.abasConsultadas,
      total: typeof result.total,
      itens: Array.isArray(result.itens) ? 'array' : typeof result.itens,
    },
    ...(Array.isArray(result.itens) ? { itemCount: result.itens.length } : {}),
    ...(firstItem && typeof firstItem === 'object'
      ? {
        firstItemKeys: Object.keys(firstItem),
        firstItemFieldTypes: Object.fromEntries(
          Object.entries(firstItem).map(([key, value]) => [key, typeof value]),
        ),
      }
      : {}),
  };
}

function formatProductSearchResults(result, currencyFormatter, notinhasGroup = false) {
  if (!result.itens.length) {
    return `Nenhum produto encontrado para "${result.consulta}".`;
  }

  const items = notinhasGroup
    ? result.itens.filter((item) => Number.isFinite(item.valorUnitario) && item.valorUnitario > 0)
    : result.itens;

  if (!items.length) {
    return `Nenhum produto com valor unitário positivo encontrado para "${result.consulta}".`;
  }

  if (notinhasGroup) {
    return items.map((item) => [
      item.produto.trim(),
      `Mercado: ${item.local.trim() || 'Não informado'}`,
      `Valor unitário: ${currencyFormatter.format(item.valorUnitario)}`,
    ].join('\n')).join('\n\n');
  }

  const header = [
    `Consulta: ${result.consulta}`,
    `Total: ${result.total}`,
    ...(result.abasConsultadas.length
      ? [`Abas consultadas: ${result.abasConsultadas.join(', ')}`]
      : []),
  ];
  const formattedItems = items.map((item, index) => {
    const local = item.local.trim() || 'Não informado';
    const valor = Number.isFinite(item.valor)
      ? currencyFormatter.format(item.valor)
      : 'Não informado';
    const valorUnitario = Number.isFinite(item.valorUnitario)
      ? currencyFormatter.format(item.valorUnitario)
      : 'Não informado';

    return [
      `${index + 1}. ${item.produto.trim()}`,
      `   Quantidade: ${item.qtd}`,
      `   Local: ${local}`,
      `   Valor: ${valor}`,
      `   Valor unitário: ${valorUnitario}`,
    ].join('\n');
  });

  return `${header.join('\n')}\n\n${formattedItems.join('\n\n')}`;
}

module.exports = {
  formatProductSearchResults,
  isValidProductSearchResponse,
  normalizeProductSearchResponse,
  summarizeProductSearchResponse,
};
