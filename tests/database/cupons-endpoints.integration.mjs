import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, after, test } from 'node:test';
import process from 'node:process';
import { URL } from 'node:url';
import express from 'express';
import jwt from 'jsonwebtoken';

import { sequelize } from '../../src/config/db.js';
import {
  Cupom,
  Cliente,
  Pedido,
  PedidoCupom,
} from '../../src/models/sequelize/index.js';
import rotas from '../../src/routes/index.js';
import { erroGlobal } from '../../src/middlewares/erros.js';
import { paraCupomCalculo } from '../../src/services/pedidoMapper.js';
import { validarCupons } from '../../src/services/pedidoService.js';

let servidor;
let baseUrl;
let bancoSeguro = false;

const prefixo = `TESTE-${randomUUID().toUpperCase()}`;
const codigos = [prefixo, `${prefixo}-2`];

const dados = {
  codigo: prefixo,
  tipo: 'percentual',
  valor: 10,
  validade: '2099-12-31',
  valor_minimo: 0,
  cumulativo: true,
};

function token(papel) {
  return jwt.sign(
    {
      id: 1,
      email: 'teste@example.com',
      papel,
    },
    process.env.JWT_SECRET,
    { expiresIn: '10m' },
  );
}

async function requisicao(metodo, caminho, papel = 'admin', body) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (papel) {
    headers.Authorization = `Bearer ${token(papel)}`;
  }

  const resposta = await globalThis.fetch(`${baseUrl}${caminho}`, {
    method: metodo,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: globalThis.AbortSignal.timeout(5000),
  });

  return {
    status: resposta.status,
    dados: resposta.status === 204 ? null : await resposta.json(),
  };
}

before(async () => {
  assert.equal(process.env.DB_LOCAL, 'pglite');

  const url = new URL(process.env.DATABASE_URL);

  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, '5544');
  assert.equal(url.pathname, '/postgres');
  assert.equal(url.search, '');

  assert.equal(sequelize.config.host, '127.0.0.1');
  assert.equal(Number(sequelize.config.port), 5544);
  assert.equal(sequelize.config.database, 'postgres');
  assert.ok(!sequelize.options.replication);

  const [linhas] = await sequelize.query('SELECT version()');
  assert.match(linhas[0].version, /pglite/i);

  assert.ok(process.env.JWT_SECRET);

  bancoSeguro = true;

  const app = express();

  app.use(express.json());
  app.use(rotas);
  app.use(erroGlobal);

  await new Promise((resolve) => {
    servidor = app.listen(0, '127.0.0.1', resolve);
  });

  baseUrl = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
  try {
    if (bancoSeguro) {
      await Cupom.destroy({
        where: { codigo: codigos },
      });
    }
  } finally {
    if (servidor) {
      await new Promise((resolve) => {
        servidor.close(resolve);
      });
    }

    await sequelize.close();
  }
});

test('GET /cupons permite acesso administrativo', async () => {
  const resposta = await requisicao('GET', '/cupons');

  assert.equal(resposta.status, 200);
  assert.ok(Array.isArray(resposta.dados));
});

test('GET /cupons sem token retorna 401', async () => {
  const resposta = await requisicao('GET', '/cupons', null);

  assert.equal(resposta.status, 401);
});

for (const papel of ['cliente', 'vendedor']) {
  for (const metodo of ['GET', 'POST', 'PATCH', 'DELETE']) {
    test(`${metodo}: ${papel} recebe 403`, async () => {
      const caminho = ['PATCH', 'DELETE'].includes(metodo)
        ? '/cupons/1'
        : '/cupons';

      const resposta = await requisicao(
        metodo,
        caminho,
        papel,
        ['POST', 'PATCH'].includes(metodo) ? dados : undefined,
      );

      assert.equal(resposta.status, 403);
    });
  }
}

test('POST rejeita percentual inválido', async () => {
  const resposta = await requisicao('POST', '/cupons', 'admin', {
    ...dados,
    valor: 101,
  });

  assert.equal(resposta.status, 400);
});

test('POST rejeita validade passada', async () => {
  const resposta = await requisicao('POST', '/cupons', 'admin', {
    ...dados,
    validade: '2000-01-01',
  });

  assert.equal(resposta.status, 400);
});

test('GET rejeita ID inválido', async () => {
  const resposta = await requisicao('GET', '/cupons/abc');

  assert.equal(resposta.status, 400);
});

test('GET retorna 404 para cupom inexistente', async () => {
  let id = 2147483647;

  while (await Cupom.findByPk(id)) {
    id--;
  }

  const resposta = await requisicao('GET', `/cupons/${id}`);

  assert.equal(resposta.status, 404);
});

test('CRUD administrativo completo e exclusão lógica', async () => {
  const cadastro = await requisicao('POST', '/cupons', 'admin', {
    ...dados,
    codigo: prefixo.toLowerCase(),
  });

  assert.equal(cadastro.status, 201);
  assert.equal(cadastro.dados.codigo, prefixo);
  assert.equal(cadastro.dados.ativo, true);

  const id = cadastro.dados.id;

  const consulta = await requisicao('GET', `/cupons/${id}`);

  assert.equal(consulta.status, 200);
  assert.equal(consulta.dados.id, id);

  const duplicado = await requisicao('POST', '/cupons', 'admin', dados);

  assert.equal(duplicado.status, 409);

  const invalido = await requisicao('PATCH', `/cupons/${id}`, 'admin', {
    valor: 150,
  });

  assert.equal(invalido.status, 400);

  const atualizado = await requisicao('PATCH', `/cupons/${id}`, 'admin', {
    valor: 20,
  });

  assert.equal(atualizado.status, 200);
  assert.equal(Number(atualizado.dados.valor), 20);

  const exclusao = await requisicao('DELETE', `/cupons/${id}`);

  assert.equal(exclusao.status, 204);

  const registro = await Cupom.findByPk(id);

  assert.ok(registro);
  assert.equal(registro.ativo, false);

  const consultaExcluido = await requisicao('GET', `/cupons/${id}`);

  assert.equal(consultaExcluido.status, 404);

  const listagem = await requisicao('GET', '/cupons');

  assert.equal(listagem.status, 200);
  assert.ok(!listagem.dados.some((cupom) => cupom.id === id));

  const erros = validarCupons(
    [paraCupomCalculo(registro)],
    [{ precoUnitario: 100, quantidade: 1 }],
  );

  assert.ok(erros.some((erro) => /inativo/i.test(erro)));
});

test('impede converter cupom fixo inválido em percentual', async () => {
  const cadastro = await requisicao('POST', '/cupons', 'admin', {
    ...dados,
    codigo: `${prefixo}-2`,
    tipo: 'fixo',
    valor: 150,
  });

  assert.equal(cadastro.status, 201);

  const resposta = await requisicao(
    'PATCH',
    `/cupons/${cadastro.dados.id}`,
    'admin',
    { tipo: 'percentual' },
  );

  assert.equal(resposta.status, 400);
});
test('impede excluir cupom vinculado a pedido aberto e preserva o histórico', async () => {
  const codigo = `${prefixo}-3`;
  let cupomId;
  let pedidoId;

  try {
    const cliente = await Cliente.findOne();

    assert.ok(cliente, 'É necessário um cliente no banco de testes.');

    const cadastro = await requisicao('POST', '/cupons', 'admin', {
      ...dados,
      codigo,
    });

    assert.equal(cadastro.status, 201);
    cupomId = cadastro.dados.id;

    const pedido = await Pedido.create({
      cliente_id: cliente.id,
      status: 'aberto',
      subtotal: 100,
      descontos: 10,
      frete: 28,
      tributos: 0,
      comissao: 0,
      total: 118,
    });

    pedidoId = pedido.id;

    await PedidoCupom.create({
      pedido_id: pedidoId,
      cupom_id: cupomId,
    });

    const bloqueio = await requisicao('DELETE', `/cupons/${cupomId}`);

    assert.equal(bloqueio.status, 409);

    const cupomAtivo = await Cupom.findByPk(cupomId);
    assert.equal(cupomAtivo.ativo, true);

    await pedido.update({ status: 'cancelado' });

    const exclusao = await requisicao('DELETE', `/cupons/${cupomId}`);

    assert.equal(exclusao.status, 204);

    const cupomInativo = await Cupom.findByPk(cupomId);

    assert.ok(cupomInativo);
    assert.equal(cupomInativo.ativo, false);

    const vinculo = await PedidoCupom.findOne({
      where: {
        pedido_id: pedidoId,
        cupom_id: cupomId,
      },
    });

    assert.ok(vinculo, 'O vínculo histórico deve ser preservado.');
  } finally {
    if (pedidoId) {
      await PedidoCupom.destroy({
        where: { pedido_id: pedidoId },
      });

      await Pedido.destroy({
        where: { id: pedidoId },
      });
    }

    await Cupom.destroy({
      where: { codigo },
    });
  }
});
