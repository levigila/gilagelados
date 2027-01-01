import test from 'node:test';
import assert from 'node:assert/strict';
import { createIdempotencyKey, createSubmissionGate, orderPayload, publicApiUrl, reconcileCart, registerOrder, registeredOrderText } from '../src/order.js';

const products = new Map([['450088', { apiId: 450088, p: 9.8, quantity: 3 }]]);
const details = { name: 'Maria', phone: '(84) 99999-9999', m: 'retirada', payment: 'pix', rua: '', bairro: '', ref: '' };
const cart = [{ productId: '450088', qty: 1 }];
const payload = { chave_idempotencia: 'pedido_12345678-1234-1234-1234-123456789012', ...orderPayload(details, cart, products) };
const result = { id: 7, status: 'pendente', subtotal: '9.80', taxa_entrega: null, reserva_expira_em: '2026-12-31T18:30:00Z', itens: [{ id_produto: 450088, quantidade: 1, preco_unitario: '9.80' }] };
const response = (status, data) => ({ status, ok: status >= 200 && status < 300, json: async () => data });

test('URL e dados respeitam o contrato público', () => {
  assert.equal(publicApiUrl('https://example.test/api/', 'minha loja', 'pedidos'), 'https://example.test/api/publico/minha%20loja/pedidos');
  assert.deepEqual(payload.itens, [{ id_produto: 450088, quantidade: 1, preco_unitario: '9.80' }]);
  assert.equal(payload.cliente_telefone, '84999999999');
  assert.throws(() => orderPayload({ ...details, phone: '123' }, cart, products), /DDD/);
  assert.throws(() => orderPayload(details, [{ productId: '450088', qty: 4 }], products), /estoque/);
  assert.throws(() => orderPayload(details, cart, new Map([['450088', { ...products.get('450088'), p: 0 }]])), /preço/);
  assert.throws(() => orderPayload({ ...details, m: 'entrega' }, cart, products), /endereço/);
  assert.throws(() => orderPayload(details, Array(51).fill(cart[0]), products), /50 produtos/);
  assert.deepEqual(orderPayload({ ...details, m: 'entrega', rua: 'Rua A', bairro: 'Centro', ref: 'Portão azul' }, cart, products), {
    cliente_nome: 'Maria', cliente_telefone: '84999999999', recebimento: 'entrega', pagamento: 'pix',
    endereco: 'Rua A', bairro: 'Centro', referencia: 'Portão azul', itens: payload.itens
  });
});

test('chave idempotente usa o formato aceito pela API', () => {
  assert.equal(createIdempotencyKey(() => '12345678-1234-1234-1234-123456789012'), 'pedido_12345678-1234-1234-1234-123456789012');
  assert.throws(() => createIdempotencyKey(() => 'invalid key'), /chave válida/);
});

test('clique duplo executa apenas um registro concorrente', async () => {
  const run = createSubmissionGate();
  let calls = 0, release;
  const pending = new Promise(resolve => { release = resolve; });
  const first = run(async () => { calls++; await pending; });
  const second = run(async () => { calls++; });
  await second;
  assert.equal(calls, 1);
  release();
  await first;
  assert.equal(calls, 1);
});

test('409 atualiza quantidades, remove sem estoque e mantém somente produtos válidos', () => {
  const fresh = new Map([
    ['450088', { p: 10.25, quantity: 1 }],
    ['450089', { p: 2, quantity: 0 }],
    ['450090', { p: 0, quantity: 4 }]
  ]);
  assert.deepEqual(reconcileCart([
    { productId: '450088', qty: 3 }, { productId: '450089', qty: 1 }, { productId: '450090', qty: 2 }, { productId: 'missing', qty: 1 }
  ], fresh), [{ productId: '450088', qty: 1 }]);
});

for (const [status, body] of [[201, result], [200, { ...result, repetido: true }]]) {
  test(`registro ${status} é sucesso`, async () => {
    let request;
    const data = await registerOrder('https://example.test/pedidos', payload, async (url, options) => {
      request = { url, ...options };
      return response(status, body);
    });
    assert.equal(data.id, 7);
    assert.equal(request.credentials, 'omit');
    assert.deepEqual(request.headers, { 'Content-Type': 'application/json' });
    assert.deepEqual(JSON.parse(request.body), payload);
    const text = registeredOrderText(data, payload, { 450088: 'Açaí' });
    assert.match(text, /^Pedido #7\n/);
    assert.match(text, /Taxa de entrega: a confirmar pela loja/);
    assert.doesNotMatch(text, /Total final|pagamento confirmado/i);
  });
}

for (const status of [409, 500]) {
  test(`erro ${status} preserva mensagem da API`, async () => {
    await assert.rejects(registerOrder('https://example.test', payload, async () => response(status, { error: 'Erro informado pela loja' })),
      error => error.status === status && error.message === 'Erro informado pela loja');
  });
}

test('falha de rede é comunicada e não modifica a chave ou os dados', async () => {
  const before = JSON.stringify(payload);
  await assert.rejects(registerOrder('https://example.test', payload, async () => { throw new Error('Rede indisponível'); }), /Rede indisponível/);
  assert.equal(JSON.stringify(payload), before);
});

test('repetição após falha de rede reutiliza exatamente a mesma chave e payload', async () => {
  const bodies = [];
  await assert.rejects(registerOrder('https://example.test', payload, async (_url, options) => {
    bodies.push(options.body);
    throw new Error('Rede indisponível');
  }), /Rede indisponível/);
  const repeated = await registerOrder('https://example.test', payload, async (_url, options) => {
    bodies.push(options.body);
    return response(200, { ...result, repetido: true });
  });
  assert.equal(repeated.id, 7);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0], bodies[1]);
});

test('erro 429 preserva mensagem da API', async () => {
  await assert.rejects(registerOrder('https://example.test', payload, async () => response(429, { error: 'Aguarde para tentar novamente' })),
    error => error.status === 429 && error.message === 'Aguarde para tentar novamente');
});

test('chave inválida não envia requisição', async () => {
  let sent = false;
  await assert.rejects(registerOrder('https://example.test', { ...payload, chave_idempotencia: 'no spaces' }, async () => { sent = true; }),
    /Chave de idempotência inválida/);
  assert.equal(sent, false);
});
