import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { before, after, test } from 'node:test';
import express from 'express';
import process from 'node:process';
import { URL } from 'node:url';

import { sequelize } from '../../src/config/db.js';
import {
  Produto,
  Usuario,
  Vendedor,
  Categoria,
  Cliente,
  Pedido,
  ItemPedido,
  PedidoCupom,
} from '../../src/models/sequelize/index.js';

import produtosRouter from '../../src/routes/produtos.routes.js';
import pedidosRouter from '../../src/routes/pedidos.routes.js';
import { erroGlobal } from '../../src/middlewares/erros.js';
import { autenticar, autorizar } from '../../src/middlewares/auth.js';

let servidor;
let baseURL;
let produtoExistente;
let produtoInexistente;

before(async () => {
  // Proteção do ambiente de testes
  const url = new URL(process.env.DATABASE_URL);

  assert.equal(process.env.DB_LOCAL, 'pglite');
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, '5544');
  assert.equal(url.pathname, '/postgres');
  assert.equal(url.search, '');

  assert.equal(sequelize.config.host, '127.0.0.1');
  assert.equal(Number(sequelize.config.port), 5544);
  assert.equal(sequelize.config.database, 'postgres');
  assert.equal(sequelize.options.replication, false);

  const [[banco]] = await sequelize.query('SELECT version() AS versao');

  assert.match(banco.versao, /\(PGlite [^)]+\)/);

  // Buscar um produto ativo cadastrado pelos seeders
  produtoExistente = await Produto.findOne({
    where: { ativo: true },
  });

  assert.ok(produtoExistente, 'Execute os seeders antes dos testes.');

  produtoInexistente = 999999;

  while (await Produto.findByPk(produtoInexistente)) {
    produtoInexistente++;
  }

  // Criar servidor exclusivo para os testes
  const app = express();

  app.use(express.json());
  app.use('/produtos', produtosRouter);

  app.use('/pedidos', autenticar, autorizar('cliente'), pedidosRouter);

  app.use(erroGlobal);

  await new Promise((resolve, reject) => {
    servidor = app.listen(0, '127.0.0.1', resolve);
    servidor.once('error', reject);
  });

  baseURL = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
  try {
    if (servidor) {
      await new Promise((resolve, reject) => {
        servidor.close((erro) => {
          if (erro) reject(erro);
          else resolve();
        });
      });
    }
  } finally {
    await sequelize.close();
  }
});

// ======================================================
// TESTES DAS ROTAS PÚBLICAS
// ======================================================

test('GET /produtos retorna lista de produtos', async () => {
  const resposta = await globalThis.fetch(`${baseURL}/produtos`);

  const dados = await resposta.json();

  assert.equal(resposta.status, 200);
  assert.ok(Array.isArray(dados));
  assert.ok(dados.length > 0);

  assert.ok(dados.some((produto) => produto.id === produtoExistente.id));
});

test('GET /produtos/:id retorna produto existente', async () => {
  const resposta = await globalThis.fetch(
    `${baseURL}/produtos/${produtoExistente.id}`,
  );

  const dados = await resposta.json();

  assert.equal(resposta.status, 200);
  assert.equal(dados.id, produtoExistente.id);
  assert.equal(dados.nome, produtoExistente.nome);
});

test('GET /produtos/:id retorna 404 para produto inexistente', async () => {
  const resposta = await globalThis.fetch(
    `${baseURL}/produtos/${produtoInexistente}`,
  );

  const dados = await resposta.json();

  assert.equal(resposta.status, 404);
  assert.ok(Array.isArray(dados.erros));
});

for (const id of ['abc', '0', '-1', '1.5']) {
  test(`GET /produtos/${id} retorna 400 para ID inválido`, async () => {
    const resposta = await globalThis.fetch(`${baseURL}/produtos/${id}`);

    const dados = await resposta.json();

    assert.equal(resposta.status, 400);
    assert.ok(Array.isArray(dados.erros));
    assert.ok(dados.erros.length > 0);
  });
}

// ======================================================
// GERAÇÃO DE TOKENS JWT
// ======================================================

function gerarToken(usuario) {
  assert.ok(
    process.env.JWT_SECRET,
    'JWT_SECRET deve estar configurado no ambiente de testes.',
  );

  return jwt.sign(
    {
      id: usuario.id,
      email: usuario.email,
      papel: usuario.papel,
    },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );
}

// ======================================================
// PREPARAÇÃO DOS REGISTROS TEMPORÁRIOS
// ======================================================

async function prepararUsuarios(t) {
  const registros = [];

  t.after(async () => {
    // Remover pedidos dos clientes criados pelos testes
    const clientes = registros.filter(
      (registro) => registro instanceof Cliente,
    );

    for (const cliente of clientes) {
      const pedidos = await Pedido.findAll({
        where: { cliente_id: cliente.id },
      });

      for (const pedido of pedidos) {
        await PedidoCupom.destroy({
          where: { pedido_id: pedido.id },
        });

        await ItemPedido.destroy({
          where: { pedido_id: pedido.id },
        });

        await pedido.destroy();
      }
    }

    // Remover produtos dos vendedores temporários
    const vendedores = registros.filter(
      (registro) => registro instanceof Vendedor,
    );

    for (const vendedor of vendedores) {
      await Produto.destroy({
        where: { vendedor_id: vendedor.id },
      });
    }

    // Remover os demais registros na ordem inversa
    for (const registro of registros.reverse()) {
      if (!(registro instanceof Produto)) {
        await registro.destroy();
      }
    }
  });

  async function criar(model, dados) {
    const registro = await model.create(dados);

    registros.push(registro);

    return registro;
  }

  async function criarVendedor() {
    const usuario = await criar(Usuario, {
      email: `${randomUUID()}@example.test`,
      senha: randomUUID(),
      papel: 'vendedor',
    });

    const vendedor = await criar(Vendedor, {
      usuario_id: usuario.id,
      nome_loja: `Loja de teste ${randomUUID()}`,
      cnpj: String(randomInt(10 ** 13)).padStart(14, '0'),
    });

    return {
      usuario,
      vendedor,
      token: gerarToken(usuario),
    };
  }

  const vendedorA = await criarVendedor();
  const vendedorB = await criarVendedor();

  const cliente = await criar(Usuario, {
    email: `${randomUUID()}@example.test`,
    senha: randomUUID(),
    papel: 'cliente',
  });

  const categoria = await Categoria.findByPk(produtoExistente.categoria_id);

  assert.ok(categoria, 'Categoria de teste não encontrada.');

  return {
    vendedorA,
    vendedorB,
    cliente,
    tokenCliente: gerarToken(cliente),
    categoria,
    criar,
  };
}

// ======================================================
// FUNÇÃO AUXILIAR PARA REQUISIÇÕES HTTP
// ======================================================

async function requisicao(metodo, caminho, token, body) {
  const resposta = await globalThis.fetch(`${baseURL}${caminho}`, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(token && {
        Authorization: `Bearer ${token}`,
      }),
    },
    ...(body !== undefined && {
      body: JSON.stringify(body),
    }),
    signal: globalThis.AbortSignal.timeout(5000),
  });

  const dados = resposta.status === 204 ? null : await resposta.json();

  return {
    status: resposta.status,
    dados,
  };
}

// ======================================================
// TESTES DE CADASTRO DE PRODUTOS
// ======================================================

test('POST /produtos permite cadastro por vendedor autenticado', async (t) => {
  const { vendedorA, categoria } = await prepararUsuarios(t);

  const nome = `Produto teste ${randomUUID()}`;

  const resposta = await requisicao('POST', '/produtos', vendedorA.token, {
    nome,
    preco: 150.5,
    categoria_id: categoria.id,
    estoque: 10,
  });

  assert.equal(resposta.status, 201);
  assert.equal(resposta.dados.nome, nome);
  assert.equal(Number(resposta.dados.preco), 150.5);
  assert.equal(resposta.dados.estoque, 10);

  assert.equal(resposta.dados.vendedor_id, vendedorA.vendedor.id);

  const produto = await Produto.findByPk(resposta.dados.id);

  assert.ok(produto);
  assert.equal(produto.ativo, true);

  assert.equal(produto.vendedor_id, vendedorA.vendedor.id);
});

test('POST /produtos retorna 401 sem autenticação', async () => {
  const resposta = await requisicao('POST', '/produtos', undefined, {
    nome: 'Produto sem autenticação',
    preco: 100,
    categoria_id: produtoExistente.categoria_id,
    estoque: 10,
  });

  assert.equal(resposta.status, 401);
  assert.ok(Array.isArray(resposta.dados.erros));
});

test('POST /produtos retorna 403 para cliente autenticado', async (t) => {
  const { tokenCliente, categoria } = await prepararUsuarios(t);

  const resposta = await requisicao('POST', '/produtos', tokenCliente, {
    nome: 'Produto cadastrado por cliente',
    preco: 100,
    categoria_id: categoria.id,
    estoque: 10,
  });

  assert.equal(resposta.status, 403);
  assert.ok(Array.isArray(resposta.dados.erros));
});

test('POST /produtos rejeita dados inválidos', async (t) => {
  const { vendedorA, categoria } = await prepararUsuarios(t);

  const produtoValido = {
    nome: 'Produto de teste',
    preco: 100,
    categoria_id: categoria.id,
    estoque: 10,
  };

  const casosInvalidos = [
    { nome: '' },
    { preco: -100 },
    { preco: 0 },
    { estoque: -1 },
    { estoque: 2.5 },
    { categoria_id: 0 },
  ];

  for (const caso of casosInvalidos) {
    const resposta = await requisicao('POST', '/produtos', vendedorA.token, {
      ...produtoValido,
      ...caso,
    });

    assert.equal(resposta.status, 400);
    assert.ok(Array.isArray(resposta.dados.erros));
    assert.ok(resposta.dados.erros.length > 0);
  }
});

test('POST /produtos rejeita tentativa de informar outro vendedor', async (t) => {
  const { vendedorA, vendedorB, categoria } = await prepararUsuarios(t);

  const resposta = await requisicao('POST', '/produtos', vendedorA.token, {
    nome: 'Produto indevido',
    preco: 100,
    categoria_id: categoria.id,
    estoque: 10,
    vendedor_id: vendedorB.vendedor.id,
  });

  assert.equal(resposta.status, 400);
  assert.ok(Array.isArray(resposta.dados.erros));
});

// ======================================================
// TESTES DE ATUALIZAÇÃO DE PRODUTOS
// ======================================================

test('PATCH /produtos/:id permite atualizar produto próprio', async (t) => {
  const { vendedorA, categoria, criar } = await prepararUsuarios(t);

  const produto = await criar(Produto, {
    nome: 'Produto original',
    preco: 100,
    estoque: 10,
    categoria_id: categoria.id,
    vendedor_id: vendedorA.vendedor.id,
    ativo: true,
  });

  const resposta = await requisicao(
    'PATCH',
    `/produtos/${produto.id}`,
    vendedorA.token,
    {
      nome: 'Produto atualizado',
      preco: 150,
    },
  );

  assert.equal(resposta.status, 200);
  assert.equal(resposta.dados.nome, 'Produto atualizado');
  assert.equal(Number(resposta.dados.preco), 150);
  assert.equal(resposta.dados.estoque, 10);

  assert.equal(resposta.dados.vendedor_id, vendedorA.vendedor.id);

  await produto.reload();

  assert.equal(produto.nome, 'Produto atualizado');
  assert.equal(Number(produto.preco), 150);
  assert.equal(produto.estoque, 10);
  assert.equal(produto.ativo, true);
});

test('PATCH /produtos/:id impede atualização por outro vendedor', async (t) => {
  const { vendedorA, vendedorB, categoria, criar } = await prepararUsuarios(t);

  const produto = await criar(Produto, {
    nome: 'Produto do vendedor A',
    preco: 100,
    estoque: 10,
    categoria_id: categoria.id,
    vendedor_id: vendedorA.vendedor.id,
    ativo: true,
  });

  const resposta = await requisicao(
    'PATCH',
    `/produtos/${produto.id}`,
    vendedorB.token,
    {
      nome: 'Alteração indevida',
      preco: 1,
    },
  );

  assert.equal(resposta.status, 403);
  assert.ok(Array.isArray(resposta.dados.erros));

  await produto.reload();

  assert.equal(produto.nome, 'Produto do vendedor A');
  assert.equal(Number(produto.preco), 100);
  assert.equal(produto.estoque, 10);

  assert.equal(produto.vendedor_id, vendedorA.vendedor.id);

  assert.equal(produto.ativo, true);
});

test('PATCH /produtos/:id rejeita atualizações inválidas', async (t) => {
  const { vendedorA, vendedorB, categoria, criar } = await prepararUsuarios(t);

  const produto = await criar(Produto, {
    nome: 'Produto original',
    preco: 100,
    estoque: 10,
    categoria_id: categoria.id,
    vendedor_id: vendedorA.vendedor.id,
    ativo: true,
  });

  const casosInvalidos = [
    {},
    { nome: '' },
    { preco: -100 },
    { preco: 0 },
    { estoque: -1 },
    { estoque: 2.5 },
    { categoria_id: 0 },
    { ativo: false },
    { vendedor_id: vendedorB.vendedor.id },
  ];

  for (const caso of casosInvalidos) {
    const resposta = await requisicao(
      'PATCH',
      `/produtos/${produto.id}`,
      vendedorA.token,
      caso,
    );

    assert.equal(
      resposta.status,
      400,
      `Falha no cenário: ${JSON.stringify(caso)}`,
    );

    assert.ok(Array.isArray(resposta.dados.erros));
  }

  await produto.reload();

  assert.equal(produto.nome, 'Produto original');
  assert.equal(Number(produto.preco), 100);
  assert.equal(produto.estoque, 10);
  assert.equal(produto.categoria_id, categoria.id);
  assert.equal(produto.ativo, true);

  assert.equal(produto.vendedor_id, vendedorA.vendedor.id);
});

test('PATCH /produtos/:id retorna 401 sem autenticação', async () => {
  const resposta = await requisicao(
    'PATCH',
    `/produtos/${produtoExistente.id}`,
    undefined,
    { preco: 150 },
  );

  assert.equal(resposta.status, 401);
});

test('PATCH /produtos/:id retorna 403 para cliente', async (t) => {
  const { tokenCliente } = await prepararUsuarios(t);

  const resposta = await requisicao(
    'PATCH',
    `/produtos/${produtoExistente.id}`,
    tokenCliente,
    { preco: 150 },
  );

  assert.equal(resposta.status, 403);
});

test('PATCH /produtos/:id retorna 404 para produto inexistente', async (t) => {
  const { vendedorA } = await prepararUsuarios(t);

  const resposta = await requisicao(
    'PATCH',
    `/produtos/${produtoInexistente}`,
    vendedorA.token,
    { preco: 150 },
  );

  assert.equal(resposta.status, 404);
});

test('PATCH /produtos/:id retorna 400 para IDs inválidos', async (t) => {
  const { vendedorA } = await prepararUsuarios(t);

  for (const id of ['abc', '0', '-1', '1.5']) {
    const resposta = await requisicao(
      'PATCH',
      `/produtos/${id}`,
      vendedorA.token,
      { preco: 150 },
    );

    assert.equal(resposta.status, 400);
    assert.ok(Array.isArray(resposta.dados.erros));
  }
});

// ======================================================
// TESTES DE EXCLUSÃO DE PRODUTOS
// ======================================================

test('DELETE /produtos/:id permite exclusão lógica pelo proprietário', async (t) => {
  const { vendedorA, categoria, criar } = await prepararUsuarios(t);

  const produto = await criar(Produto, {
    nome: 'Produto para exclusão',
    preco: 100,
    estoque: 10,
    categoria_id: categoria.id,
    vendedor_id: vendedorA.vendedor.id,
    ativo: true,
  });

  const resposta = await requisicao(
    'DELETE',
    `/produtos/${produto.id}`,
    vendedorA.token,
  );

  assert.equal(resposta.status, 204);
  assert.equal(resposta.dados, null);

  const produtoExcluido = await Produto.findByPk(produto.id);

  assert.ok(produtoExcluido);
  assert.equal(produtoExcluido.ativo, false);
  assert.equal(produtoExcluido.estoque, 10);
  assert.equal(Number(produtoExcluido.preco), 100);

  const consulta = await requisicao('GET', `/produtos/${produto.id}`);

  assert.equal(consulta.status, 404);

  const listagem = await requisicao('GET', '/produtos');

  assert.equal(listagem.status, 200);

  assert.equal(
    listagem.dados.some((item) => item.id === produto.id),
    false,
  );
});

test('DELETE /produtos/:id impede exclusão por outro vendedor', async (t) => {
  const { vendedorA, vendedorB, categoria, criar } = await prepararUsuarios(t);

  const produto = await criar(Produto, {
    nome: 'Produto protegido',
    preco: 100,
    estoque: 10,
    categoria_id: categoria.id,
    vendedor_id: vendedorA.vendedor.id,
    ativo: true,
  });

  const resposta = await requisicao(
    'DELETE',
    `/produtos/${produto.id}`,
    vendedorB.token,
  );

  assert.equal(resposta.status, 403);
  assert.ok(Array.isArray(resposta.dados.erros));

  await produto.reload();

  assert.equal(produto.ativo, true);
  assert.equal(produto.estoque, 10);

  assert.equal(produto.vendedor_id, vendedorA.vendedor.id);
});

test('DELETE /produtos/:id retorna 401 sem autenticação', async () => {
  const resposta = await requisicao(
    'DELETE',
    `/produtos/${produtoExistente.id}`,
  );

  assert.equal(resposta.status, 401);
  assert.ok(Array.isArray(resposta.dados.erros));
});

test('DELETE /produtos/:id retorna 403 para cliente', async (t) => {
  const { tokenCliente } = await prepararUsuarios(t);

  const resposta = await requisicao(
    'DELETE',
    `/produtos/${produtoExistente.id}`,
    tokenCliente,
  );

  assert.equal(resposta.status, 403);
  assert.ok(Array.isArray(resposta.dados.erros));
});

test('DELETE /produtos/:id retorna 404 para produto inexistente', async (t) => {
  const { vendedorA } = await prepararUsuarios(t);

  const resposta = await requisicao(
    'DELETE',
    `/produtos/${produtoInexistente}`,
    vendedorA.token,
  );

  assert.equal(resposta.status, 404);
  assert.ok(Array.isArray(resposta.dados.erros));
});

test('DELETE /produtos/:id retorna 400 para IDs inválidos', async (t) => {
  const { vendedorA } = await prepararUsuarios(t);

  for (const id of ['abc', '0', '-1', '1.5']) {
    const resposta = await requisicao(
      'DELETE',
      `/produtos/${id}`,
      vendedorA.token,
    );

    assert.equal(resposta.status, 400);
    assert.ok(Array.isArray(resposta.dados.erros));
  }
});

test('DELETE /produtos/:id retorna 404 para produto já inativo', async (t) => {
  const { vendedorA, categoria, criar } = await prepararUsuarios(t);

  const produto = await criar(Produto, {
    nome: 'Produto já inativo',
    preco: 100,
    estoque: 10,
    categoria_id: categoria.id,
    vendedor_id: vendedorA.vendedor.id,
    ativo: false,
  });

  const resposta = await requisicao(
    'DELETE',
    `/produtos/${produto.id}`,
    vendedorA.token,
  );

  assert.equal(resposta.status, 404);

  await produto.reload();

  assert.equal(produto.ativo, false);
  assert.equal(produto.estoque, 10);
});

// ======================================================
// PREPARAÇÃO DOS TESTES DE INTEGRIDADE COM PEDIDOS
// ======================================================

async function prepararPedidoProduto(t) {
  const contexto = await prepararUsuarios(t);

  const { vendedorA, cliente, categoria, criar, tokenCliente } = contexto;

  await criar(Cliente, {
    usuario_id: cliente.id,
    nome: 'Cliente de integração',
    cpf: String(randomInt(10 ** 11)).padStart(11, '0'),
    uf: 'BA',
  });

  const produto = await criar(Produto, {
    nome: `Produto integração ${randomUUID()}`,
    preco: 120,
    estoque: 10,
    categoria_id: categoria.id,
    vendedor_id: vendedorA.vendedor.id,
    ativo: true,
  });

  const resposta = await requisicao('POST', '/pedidos', tokenCliente, {
    itens: [
      {
        produtoId: produto.id,
        quantidade: 2,
      },
    ],
    cupons: [],
  });

  assert.equal(resposta.status, 201, JSON.stringify(resposta.dados));

  assert.equal(resposta.dados.status, 'aberto');

  return {
    ...contexto,
    produto,
    pedidoId: resposta.dados.id,
  };
}

// ======================================================
// TESTES DE INTEGRIDADE ENTRE PRODUTOS E PEDIDOS
// ======================================================

test('DELETE impede exclusão de produto vinculado a pedido aberto', async (t) => {
  const { produto, vendedorA, pedidoId } = await prepararPedidoProduto(t);

  const resposta = await requisicao(
    'DELETE',
    `/produtos/${produto.id}`,
    vendedorA.token,
  );

  assert.equal(resposta.status, 409, JSON.stringify(resposta.dados));

  assert.ok(Array.isArray(resposta.dados.erros));

  await produto.reload();

  assert.equal(produto.ativo, true);
  assert.equal(produto.estoque, 10);

  const pedido = await Pedido.findByPk(pedidoId);

  assert.ok(pedido);
  assert.equal(pedido.status, 'aberto');

  const item = await ItemPedido.findOne({
    where: {
      pedido_id: pedidoId,
      produto_id: produto.id,
    },
  });

  assert.ok(item);
  assert.equal(item.quantidade, 2);
});

test('Produto inativo preserva histórico e permite devolução de estoque no cancelamento', async (t) => {
  const { produto, vendedorA, tokenCliente, pedidoId } =
    await prepararPedidoProduto(t);

  // Confirmar o pedido e descontar o estoque
  const confirmacao = await requisicao(
    'POST',
    `/pedidos/${pedidoId}/confirmar`,
    tokenCliente,
    {},
  );

  assert.equal(confirmacao.status, 200, JSON.stringify(confirmacao.dados));

  await produto.reload();

  assert.equal(produto.estoque, 8);

  const pedidoConfirmado = await Pedido.findByPk(pedidoId);

  assert.ok(pedidoConfirmado);
  assert.equal(pedidoConfirmado.status, 'confirmado');

  const itemOriginal = await ItemPedido.findOne({
    where: {
      pedido_id: pedidoId,
      produto_id: produto.id,
    },
  });

  assert.ok(itemOriginal);

  const historicoOriginal = itemOriginal.get({
    plain: true,
  });

  // Excluir logicamente o produto
  const exclusao = await requisicao(
    'DELETE',
    `/produtos/${produto.id}`,
    vendedorA.token,
  );

  assert.equal(exclusao.status, 204, JSON.stringify(exclusao.dados));

  await produto.reload();

  assert.equal(produto.ativo, false);
  assert.equal(produto.estoque, 8);

  // Cancelar o pedido e devolver o estoque
  const cancelamento = await requisicao(
    'POST',
    `/pedidos/${pedidoId}/cancelar`,
    tokenCliente,
    {},
  );

  assert.equal(cancelamento.status, 200, JSON.stringify(cancelamento.dados));

  await produto.reload();

  assert.equal(produto.estoque, 10);
  assert.equal(produto.ativo, false);

  const pedido = await Pedido.findByPk(pedidoId);

  assert.ok(pedido);
  assert.equal(pedido.status, 'cancelado');

  // Verificar a preservação do histórico
  const item = await ItemPedido.findOne({
    where: {
      pedido_id: pedidoId,
      produto_id: produto.id,
    },
  });

  assert.ok(item);
  assert.equal(item.quantidade, 2);

  assert.deepEqual(item.get({ plain: true }), historicoOriginal);

  // O produto inativo não deve aparecer nas consultas
  const consulta = await requisicao('GET', `/produtos/${produto.id}`);

  assert.equal(consulta.status, 404);
});
