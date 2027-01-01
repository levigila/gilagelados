export function publicApiUrl(baseUrl, slug, resource) {
  const base = baseUrl.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
  return `${base}/api/publico/${encodeURIComponent(slug)}/${resource}`;
}

export function createIdempotencyKey(randomUUID = () => crypto.randomUUID()) {
  const key = `pedido_${randomUUID()}`;
  if (key.length < 16 || key.length > 80 || !/^[A-Za-z0-9_-]+$/.test(key)) throw new Error('Não foi possível gerar uma chave válida para o pedido.');
  return key;
}

export function createSubmissionGate() {
  let active = false;
  return async operation => {
    if (active) return;
    active = true;
    try { return await operation(); } finally { active = false; }
  };
}

export function reconcileCart(cart, products, maxQuantity = 500) {
  return cart.flatMap(item => {
    const product = products.get(String(item.productId));
    const quantity = product?.p > 0 ? Math.min(item.qty, Math.floor(product.quantity), maxQuantity) : 0;
    return quantity > 0 ? [{ productId: String(item.productId), qty: quantity }] : [];
  });
}

export function orderPayload(details, cart, products) {
  const name = details.name.trim();
  const phone = details.phone.replace(/\D/g, '');
  if (!name || name.length > 150) throw new Error('Informe seu nome com até 150 caracteres.');
  if (!/^[1-9]\d{9,10}$/.test(phone)) throw new Error('Informe um telefone com DDD, igual ao número do WhatsApp que você vai usar.');
  if (!['retirada', 'entrega'].includes(details.m)) throw new Error('Escolha entrega ou retirada.');
  if (!['pix', 'cartao', 'na_entrega'].includes(details.payment)) throw new Error('Escolha a forma de pagamento.');
  const street = details.rua.trim(), district = details.bairro.trim(), reference = details.ref.trim();
  if (details.m === 'entrega' && (!street || street.length > 255 || !district || district.length > 100 || reference.length > 255)) {
    throw new Error('Informe endereço (até 255 caracteres), bairro (até 100) e referência opcional (até 255).');
  }
  if (!cart.length || cart.length > 50) throw new Error('O pedido deve conter de 1 a 50 produtos diferentes.');
  const items = cart.map(item => {
    const product = products.get(item.productId);
    if (!product || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 500 || item.qty > Math.floor(product.quantity) || product.p <= 0) {
      throw new Error('Revise a sacola: há produto indisponível, sem preço válido ou com quantidade acima do estoque.');
    }
    return { id_produto: product.apiId, quantidade: item.qty, preco_unitario: product.p.toFixed(2) };
  });
  return {
    cliente_nome: name, cliente_telefone: phone, recebimento: details.m, pagamento: details.payment,
    ...(details.m === 'entrega' ? { endereco: street, bairro: district, ...(reference ? { referencia: reference } : {}) } : {}),
    itens: items
  };
}

export async function registerOrder(url, payload, fetcher = fetch) {
  if (typeof payload.chave_idempotencia !== 'string' || payload.chave_idempotencia.length < 16
    || payload.chave_idempotencia.length > 80 || !/^[A-Za-z0-9_-]+$/.test(payload.chave_idempotencia)) {
    throw new Error('Chave de idempotência inválida.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetcher(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      credentials: 'omit', body: JSON.stringify(payload), signal: controller.signal
    });
    let data;
    try { data = await response.json(); } catch { throw new Error(`Resposta inválida da ÁVIA (HTTP ${response.status}).`); }
    if (!response.ok) {
      const error = new Error(typeof data?.error === 'string' && data.error ? data.error : `Erro da ÁVIA (HTTP ${response.status}).`);
      error.status = response.status;
      throw error;
    }
    if ((response.status !== 201 && !(response.status === 200 && data?.repetido === true)) || data?.id == null || String(data.id).trim() === '') {
      throw new Error('Resposta de registro inválida. Tente novamente com o mesmo pedido.');
    }
    return data;
  } finally { clearTimeout(timeout); }
}

function money(value) {
  if (value == null || value === '' || !Number.isFinite(Number(value)) || Number(value) < 0) throw new Error('Valor inválido na resposta da ÁVIA.');
  return `R$ ${Number(value).toFixed(2).replace('.', ',')}`;
}

export function registeredOrderText(response, payload, names) {
  if (!Array.isArray(response.itens) || !response.itens.length) throw new Error('A ÁVIA não retornou os itens do pedido.');
  const items = response.itens.map(item => {
    const id = item.id_produto ?? item.produto?.id;
    const name = item.nome_produto ?? item.nome ?? item.produto?.nome ?? names[String(id)];
    if (!name || !Number.isInteger(Number(item.quantidade)) || Number(item.quantidade) < 1) throw new Error('Item inválido na resposta da ÁVIA.');
    return `${item.quantidade}× ${name} — ${money(item.preco_unitario)} cada`;
  });
  const payments = { pix: 'Pix', cartao: 'Cartão', na_entrega: 'Na entrega ou retirada' };
  return [
    `Pedido #${response.id}`, `Nome: ${response.cliente_nome ?? payload.cliente_nome}`, '', ...items, '',
    `Subtotal: ${money(response.subtotal)}`,
    response.taxa_entrega == null ? 'Taxa de entrega: a confirmar pela loja' : `Taxa de entrega: ${money(response.taxa_entrega)}`,
    `Recebimento: ${(response.recebimento ?? payload.recebimento) === 'entrega' ? 'Entrega' : 'Retirada no local'}`,
    `Pagamento: ${payments[response.pagamento ?? payload.pagamento] || 'A combinar'}`
  ].join('\n');
}
