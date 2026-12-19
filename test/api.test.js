const test = require('node:test');
const assert = require('node:assert');
const { Store } = require('../src/store');
const { createServer } = require('../src/server');

const KEY = 'test-key';
let server, base;

test.before(async () => {
  server = createServer(new Store(), KEY);
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
});
test.after(() => server.close());

const call = async (method, path, body, headers = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-api-key': KEY, ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};

test('нужен API-ключ', async () => {
  const res = await fetch(base + '/accounts', { method: 'POST', body: '{}' });
  assert.strictEqual(res.status, 401);
});

test('создание счета, пополнение и перевод', async () => {
  const a = (await call('POST', '/accounts', { owner: 'Иван Петров' })).data;
  const b = (await call('POST', '/accounts', { owner: 'Анна Смирнова' })).data;
  assert.strictEqual((await call('POST', `/accounts/${a.id}/deposit`, { amount: 100000 })).status, 201);
  assert.strictEqual((await call('POST', '/transfers', { from: a.id, to: b.id, amount: 25000 })).status, 201);
  assert.strictEqual((await call('GET', `/accounts/${a.id}`)).data.balance, 75000);
  assert.strictEqual((await call('GET', `/accounts/${b.id}`)).data.balance, 25000);
  assert.strictEqual((await call('GET', `/accounts/${a.id}/history`)).data.length, 2);
});

test('нельзя уйти в минус', async () => {
  const a = (await call('POST', '/accounts', { owner: 'Олег Иванов' })).data;
  const b = (await call('POST', '/accounts', { owner: 'Мария Орлова' })).data;
  const r = await call('POST', '/transfers', { from: a.id, to: b.id, amount: 100 });
  assert.strictEqual(r.status, 422);
});

test('валидация суммы', async () => {
  const a = (await call('POST', '/accounts', { owner: 'Павел Орлов' })).data;
  for (const amount of [-5, 0, 1.5, '100']) {
    assert.strictEqual((await call('POST', `/accounts/${a.id}/deposit`, { amount })).status, 400);
  }
});

test('идемпотентность перевода', async () => {
  const a = (await call('POST', '/accounts', { owner: 'Сергей Ким' })).data;
  const b = (await call('POST', '/accounts', { owner: 'Елена Ли' })).data;
  await call('POST', `/accounts/${a.id}/deposit`, { amount: 1000 });
  const h = { 'Idempotency-Key': 'abc-1' };
  await call('POST', '/transfers', { from: a.id, to: b.id, amount: 400 }, h);
  await call('POST', '/transfers', { from: a.id, to: b.id, amount: 400 }, h);
  assert.strictEqual((await call('GET', `/accounts/${a.id}`)).data.balance, 600);
});
