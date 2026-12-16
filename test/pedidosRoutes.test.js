import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';

const segredoJWT = randomBytes(32).toString('hex');
const usuarioCliente = { id: 1, papel: 'cliente' };

async function iniciarServidor(t) {
  const segredoAnterior = process.env.JWT_SECRET;
  process.env.JWT_SECRET = segredoJWT;
  t.after(() => {
    if (segredoAnterior === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = segredoAnterior;
  });
  const servidor = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => servidor.close(resolve)));
  await once(servidor, 'listening');
  return `http://127.0.0.1:${servidor.address().port}/pedidos`;
}

test('POST /pedidos rejeita requisição sem autenticação', async (t) => {
  const url = await iniciarServidor(t);
  const resposta = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itens: [{ produtoId: 1, quantidade: 2 }] }),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(resposta.status, 401);
  assert.match(resposta.headers.get('content-type'), /^application\/json\b/);
  assert.deepEqual(await resposta.json(), {
    erros: ['Token de autenticação não fornecido ou inválido'],
  });
});

test('POST /pedidos/:id/cupons retorna 401 sem autenticação', async (t) => {
  const url = await iniciarServidor(t);
  const resposta = await fetch(`${url}/42/cupons`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo: 'BEMVINDO10' }),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(resposta.status, 401);
  assert.deepEqual(await resposta.json(), {
    erros: ['Token de autenticação não fornecido ou inválido'],
  });
});

test('GET /pedidos retorna 401 sem autenticação', async (t) => {
  const url = await iniciarServidor(t);
  const resposta = await fetch(url, {
    signal: AbortSignal.timeout(5000),
  });

  assert.equal(resposta.status, 401);
  assert.match(resposta.headers.get('content-type'), /^application\/json\b/);
  assert.deepEqual(await resposta.json(), {
    erros: ['Token de autenticação não fornecido ou inválido'],
  });
});

for (const caminho of ['', '/42']) {
  for (const [cenario, chave, expiresIn] of [
    ['inválido', randomBytes(32).toString('hex'), '5m'],
    ['expirado', segredoJWT, '-1s'],
  ]) {
    test(`GET /pedidos${caminho} rejeita token ${cenario}`, async (t) => {
      const url = await iniciarServidor(t);
      const token = jwt.sign(usuarioCliente, chave, { expiresIn });
      const resposta = await fetch(url + caminho, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      });
      assert.equal(resposta.status, 401);
      assert.deepEqual(await resposta.json(), {
        erros: [`Token de autenticação ${cenario}`],
      });
    });
  }
}

for (const caminho of [
  '',
  '/invalido/cupons',
  '/invalido/confirmar',
  '/invalido/cancelar',
]) {
  test(`POST /pedidos${caminho} verifica o papel antes de validar os dados`, async (t) => {
    const url = await iniciarServidor(t);
    const token = jwt.sign({ id: 1, papel: 'admin' }, segredoJWT, {
      expiresIn: '5m',
    });
    const resposta = await fetch(`${url}${caminho}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(resposta.status, 403);
    assert.deepEqual(await resposta.json(), {
      erros: ['Acesso negado: permissão insuficiente para este recurso'],
    });
  });
}

for (const caminho of ['', '/42', '/invalido']) {
  test(`GET /pedidos${caminho} nega acesso ao vendedor`, async (t) => {
    const url = await iniciarServidor(t);
    const token = jwt.sign({ id: 1, papel: 'vendedor' }, segredoJWT, {
      expiresIn: '5m',
    });
    const resposta = await fetch(url + caminho, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(resposta.status, 403);
    assert.match(resposta.headers.get('content-type'), /^application\/json\b/);
    assert.deepEqual(await resposta.json(), {
      erros: ['Acesso negado: permissão insuficiente para este recurso'],
    });
  });
}

for (const id of ['abc', '0', '-1', '1.5', '2147483648']) {
  test(`GET /pedidos/${id} rejeita identificador inválido`, async (t) => {
    const url = await iniciarServidor(t);
    const token = jwt.sign(usuarioCliente, segredoJWT, { expiresIn: '5m' });
    const resposta = await fetch(`${url}/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(resposta.status, 400);
    assert.match((await resposta.json()).erros[0], /^pedidoId:/);
  });
}
