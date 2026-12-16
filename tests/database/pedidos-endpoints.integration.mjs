import assert from 'node:assert/strict';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import process from 'node:process';
import { after, before, test } from 'node:test';
import { URL } from 'node:url';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import { sequelize } from '../../src/config/db.js';
import {
  Categoria,
  Cliente,
  Cupom,
  ItemPedido,
  Pedido,
  PedidoCupom,
  Produto,
  Usuario,
  Vendedor,
} from '../../src/models/sequelize/index.js';

const segredoJWT = randomBytes(32).toString('hex');

before(async () => {
  assert.equal(process.env.DB_LOCAL, 'pglite');
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, '5544');
  assert.equal(url.pathname, '/postgres');
  assert.equal(url.search, '');
  assert.equal(sequelize.config.host, '127.0.0.1');
  assert.equal(Number(sequelize.config.port), 5544);
  assert.equal(sequelize.config.database, 'postgres');
  assert.equal(sequelize.options.replication, false);
  const [[servidor]] = await sequelize.query('SELECT version() AS versao');
  assert.match(servidor.versao, /\(PGlite [^)]+\)/);
  process.env.JWT_SECRET = segredoJWT;
});

after(() => sequelize.close());

async function preparar(t) {
  const registros = [];
  t.after(async () => {
    for (const pedido of registros.filter(
      (registro) => registro instanceof Pedido,
    )) {
      const where = { pedido_id: pedido.id };
      await PedidoCupom.destroy({ where });
      await ItemPedido.destroy({ where });
      await pedido.destroy();
    }
    for (const registro of registros.reverse()) {
      if (!(registro instanceof Pedido)) await registro.destroy();
    }
  });
  async function criar(model, dados) {
    const registro = await model.create(dados);
    registros.push(registro);
    return registro;
  }
  async function criarCliente() {
    const usuario = await criar(Usuario, {
      email: `${randomUUID()}@example.test`,
      senha: randomUUID(),
      papel: 'cliente',
    });
    return criar(Cliente, {
      usuario_id: usuario.id,
      nome: 'Cliente de teste',
      cpf: String(randomInt(10 ** 11)).padStart(11, '0'),
      uf: 'BA',
    });
  }
  const cliente = await criarCliente();
  const outroCliente = await criarCliente();
  const vendedor = await Vendedor.findOne();
  assert.ok(vendedor, 'É necessário um vendedor no PGlite local.');
  const categoria = await criar(Categoria, {
    nome: randomUUID(),
    aliquota: 12,
    comissao: 8,
  });
  const produto = await criar(Produto, {
    nome: randomUUID(),
    preco: 120,
    estoque: 5,
    ativo: true,
    categoria_id: categoria.id,
    vendedor_id: vendedor.id,
  });
  const cupom = await criar(Cupom, {
    codigo: randomUUID(),
    tipo: 'percentual',
    valor: 10,
    validade: '2099-12-31',
    cumulativo: true,
  });

  const [tokenCliente, tokenOutroCliente] = [cliente, outroCliente].map(
    ({ usuario_id }) =>
      jwt.sign({ id: usuario_id, papel: 'cliente' }, segredoJWT, {
        expiresIn: '5m',
      }),
  );
  const servidor = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => servidor.close(resolve)));
  await once(servidor, 'listening');

  async function post(caminho, body, outro = false) {
    const resposta = await globalThis.fetch(
      `http://127.0.0.1:${servidor.address().port}/pedidos${caminho}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${outro ? tokenOutroCliente : tokenCliente}`,
        },
        body: JSON.stringify(body),
        signal: globalThis.AbortSignal.timeout(5000),
      },
    );
    const dados = await resposta.json();
    if (resposta.status === 201) {
      const pedido = await Pedido.findByPk(dados.id);
      registros.push(pedido);
    }
    return { status: resposta.status, dados };
  }

  const tokens = {
    cliente: tokenCliente,
    outro: tokenOutroCliente,
    admin: jwt.sign({ id: 1, papel: 'admin' }, segredoJWT, { expiresIn: '5m' }),
  };
  async function get(caminho = '', perfil = 'cliente') {
    const resposta = await globalThis.fetch(
      `http://127.0.0.1:${servidor.address().port}/pedidos${caminho}`,
      {
        headers: { Authorization: `Bearer ${tokens[perfil]}` },
        signal: globalThis.AbortSignal.timeout(5000),
      },
    );
    assert.match(resposta.headers.get('content-type'), /^application\/json\b/);
    return { status: resposta.status, dados: await resposta.json() };
  }

  return { cliente, produto, categoria, cupom, post, get, criar, tokens };
}

test('GET isola clientes, retorna lista vazia e permite ao admin consultar ambos', async (t) => {
  const { cliente, produto, post, get } = await preparar(t);
  const body = { itens: [{ produtoId: produto.id, quantidade: 1 }] };
  const primeiro = await post('', body);
  assert.equal(primeiro.status, 201);
  assert.deepEqual(await get(`?clienteId=${cliente.id}`, 'outro'), {
    status: 200,
    dados: [],
  });
  const segundo = await post('', body, true);
  assert.equal(segundo.status, 201);
  const caminho = `/${primeiro.dados.id}`;
  const resultados = [];
  Pedido.addHook('afterFind', 'verificarAcesso', (pedido) => {
    resultados.push(pedido?.toJSON() ?? null);
  });
  try {
    assert.deepEqual(await get(caminho, 'outro'), {
      status: 403,
      dados: { erros: ['Você não tem permissão para acessar este pedido.'] },
    });
    assert.deepEqual(resultados, [null, { id: primeiro.dados.id }]);
  } finally {
    Pedido.removeHook('afterFind', 'verificarAcesso');
  }
  const todos = await get('', 'admin');
  assert.equal(todos.status, 200);
  assert.equal(todos.dados.length, await Pedido.count());
  for (const [perfil, id] of [
    ['cliente', primeiro.dados.id],
    ['outro', segundo.dados.id],
  ]) {
    const resumo = todos.dados.find((p) => p.id === id);
    assert.deepEqual(await get('', perfil), { status: 200, dados: [resumo] });
    const detalhe = await get(`/${id}`, perfil);
    assert.equal(detalhe.status, 200);
    assert.equal(detalhe.dados.id, id);
    assert.deepEqual(await get(`/${id}`, 'admin'), detalhe);
  }
});

test('GET ordena por data decrescente e desempata pelo maior ID', async (t) => {
  const { cliente, criar, get } = await preparar(t);
  const criarEm = (data) =>
    criar(Pedido, {
      cliente_id: cliente.id,
      data_criacao: new Date(data),
    });
  const primeiro = await criarEm('2026-12-10T12:00:00Z');
  const antigo = await criarEm('2026-12-09T12:00:00Z');
  const ultimo = await criarEm('2026-12-10T12:00:00Z');
  const ids = [ultimo.id, primeiro.id, antigo.id];
  for (const perfil of ['cliente', 'admin']) {
    const { status, dados } = await get('', perfil);
    assert.equal(status, 200);
    assert.deepEqual(
      dados.map((p) => p.id).filter((id) => ids.includes(id)),
      ids,
    );
  }
});

test('GET nega as duas consultas ao usuário cliente sem cadastro correspondente', async (t) => {
  const { criar, get, tokens, cliente } = await preparar(t);
  const usuario = await criar(Usuario, {
    email: `${randomUUID()}@example.test`,
    senha: randomUUID(),
    papel: 'cliente',
  });
  assert.equal(await Cliente.count({ where: { usuario_id: usuario.id } }), 0);
  tokens.semCadastro = jwt.sign(
    { id: usuario.id, papel: usuario.papel },
    segredoJWT,
    { expiresIn: '5m' },
  );
  const pedido = await criar(Pedido, { cliente_id: cliente.id });
  for (const rota of ['', `/${pedido.id}`]) {
    assert.deepEqual(await get(rota, 'semCadastro'), {
      status: 403,
      dados: { erros: ['Usuário sem cadastro de cliente.'] },
    });
  }
});

test('GET mantém o contrato público e os valores históricos em todos os status', async (t) => {
  const { produto, categoria, cupom, post, get } = await preparar(t);
  const criado = await post('', {
    itens: [{ produtoId: produto.id, quantidade: 2 }],
    cupons: [cupom.codigo],
  });
  assert.equal(criado.status, 201);
  const { id } = criado.dados;
  const pedido = await Pedido.findByPk(id);
  const itens = [{ produtoId: produto.id, quantidade: 2, precoUnitario: 120 }];
  async function verificar(status) {
    // A igualdade exata também impede campos privados no pedido e nos itens.
    const resumo = {
      id,
      status,
      subtotal: 240,
      descontos: 24,
      frete: 28,
      tributos: 28.8,
      total: 244,
      dataCriacao: pedido.data_criacao.toISOString(),
    };
    assert.deepEqual(await get(), { status: 200, dados: [resumo] });
    assert.deepEqual(await get(`/${id}`), {
      status: 200,
      dados: { ...resumo, itens },
    });
  }
  await verificar('aberto');
  assert.equal((await post(`/${id}/confirmar`)).status, 200);
  await produto.update({ preco: 300, ativo: false });
  await categoria.update({ aliquota: 30, comissao: 40 });
  await verificar('confirmado');
  assert.equal((await post(`/${id}/cancelar`)).status, 200);
  await verificar('cancelado');
  assert.equal((await produto.reload()).estoque, 5);
});

test('GET devolve os dois itens e os valores do pedido de referência após confirmação HTTP', async (t) => {
  const { criar, produto, cupom, post, get } = await preparar(t);
  const tech = await Vendedor.findOne({ where: { nome_loja: 'TechBahia' } });
  const livraria = await Vendedor.findOne({
    where: { nome_loja: 'Livraria Sol' },
  });
  assert.ok(
    tech && livraria,
    'Execute os seeders de vendedores no banco de testes.',
  );
  await produto.update({ vendedor_id: tech.id });
  const livros = await criar(Categoria, {
    nome: randomUUID(),
    aliquota: 0,
    comissao: 15,
  });
  const livro = await criar(Produto, {
    nome: randomUUID(),
    preco: 80,
    estoque: 2,
    ativo: true,
    categoria_id: livros.id,
    vendedor_id: livraria.id,
  });
  const fixo = await criar(Cupom, {
    codigo: randomUUID(),
    tipo: 'fixo',
    valor: 15,
    validade: '2099-12-31',
    cumulativo: true,
  });
  const itens = [produto, livro].map(({ id }) => ({
    produtoId: id,
    quantidade: 1,
  }));
  const criado = await post('', { itens, cupons: [cupom.codigo] });
  assert.equal(criado.status, 201);
  const caminho = `/${criado.dados.id}`;
  assert.equal(
    (await post(`${caminho}/cupons`, { codigo: fixo.codigo })).status,
    200,
  );
  const confirmado = await post(`${caminho}/confirmar`);
  assert.equal(confirmado.status, 200);
  assert.equal(confirmado.dados.total, 193);
  assert.equal(confirmado.dados.comissao, 21.6);
  assert.deepEqual(
    Object.fromEntries(
      confirmado.dados.repasses.map(({ vendedor, repasse }) => [
        vendedor,
        repasse,
      ]),
    ),
    { TechBahia: 110.4, 'Livraria Sol': 68 },
  );
  const detalhe = await get(caminho);
  assert.equal(detalhe.status, 200);
  const { itens: consultados, ...resumo } = detalhe.dados;
  assert.deepEqual(await get(), { status: 200, dados: [resumo] });
  assert.deepEqual(
    [
      resumo.subtotal,
      resumo.descontos,
      resumo.frete,
      resumo.tributos,
      resumo.total,
    ],
    [200, 35, 28, 14.4, 193],
  );
  assert.deepEqual(
    consultados.sort((a, b) => a.produtoId - b.produtoId),
    [
      { ...itens[0], precoUnitario: 120 },
      { ...itens[1], precoUnitario: 80 },
    ],
  );
});

test('GET distingue pedido inexistente de falha simulada antes do SQL', async (t) => {
  const { get, criar, cliente } = await preparar(t);
  const temporario = await criar(Pedido, { cliente_id: cliente.id });
  await temporario.destroy();
  assert.equal(await Pedido.findByPk(temporario.id), null);
  const caminho = `/${temporario.id}`;
  const ausente = { status: 404, dados: { erros: ['Pedido não encontrado.'] } };
  assert.deepEqual(await get(caminho), ausente);
  assert.deepEqual(await get(caminho, 'admin'), ausente);
  Pedido.addHook('beforeFind', 'falhaConsulta', () => {
    throw new Error('Falha simulada na consulta de pedidos.');
  });
  try {
    for (const rota of ['', caminho]) {
      assert.deepEqual(await get(rota), {
        status: 500,
        dados: { erros: ['Erro interno do servidor'] },
      });
    }
  } finally {
    Pedido.removeHook('beforeFind', 'falhaConsulta');
  }
  assert.deepEqual(await get(caminho), ausente);
});

test('GET trata erro SQL real de coluna inexistente e volta a consultar', async (t) => {
  const { get, criar, cliente } = await preparar(t);
  const pedido = await criar(Pedido, { cliente_id: cliente.id });
  const rotas = ['', `/${pedido.id}`];
  const log = t.mock.method(globalThis.console, 'error', () => {});
  // O hook só altera a projeção. O próprio PostgreSQL rejeita o SELECT.
  Pedido.addHook('beforeFind', 'colunaInexistente', (opcoes) => {
    opcoes.attributes = [...opcoes.attributes, 'coluna_inexistente_teste'];
  });
  try {
    for (const rota of rotas) {
      assert.deepEqual(await get(rota), {
        status: 500,
        dados: { erros: ['Erro interno do servidor'] },
      });
      const [erro] = log.mock.calls.at(-1).arguments;
      assert.equal(erro.original.code, '42703');
      assert.match(erro.sql, /SELECT .*coluna_inexistente_teste/);
    }
    assert.equal(log.mock.callCount(), 2);
  } finally {
    Pedido.removeHook('beforeFind', 'colunaInexistente');
    log.mock.restore();
  }
  for (const rota of rotas) {
    assert.equal((await get(rota)).status, 200);
  }
});

test('cria, confirma e cancela por HTTP com valores históricos e controle de propriedade', async (t) => {
  const { cliente, produto, categoria, cupom, post } = await preparar(t);
  const criado = await post('', {
    itens: [{ produtoId: produto.id, quantidade: 2 }],
    cupons: [cupom.codigo],
  });
  assert.equal(criado.status, 201);
  const { id, status, subtotal, descontos, frete, tributos, total } =
    criado.dados;
  assert.deepEqual(
    [status, subtotal, descontos, frete, tributos, total],
    ['aberto', 240, 24, 28, 28.8, 244],
  );
  const pedido = await Pedido.findByPk(id);
  assert.equal(pedido.cliente_id, cliente.id);
  assert.equal(Number(pedido.total), total);
  const [item] = await pedido.getItens();
  assert.equal(item.quantidade, 2);
  assert.equal(item.produto_id, produto.id);
  assert.equal(Number(item.preco_unitario), 120);
  assert.equal(Number(item.aliquota_aplicada), 12);
  assert.equal(Number(item.comissao_aplicada), 8);
  assert.deepEqual(
    (await pedido.getCupons()).map(({ id }) => id),
    [cupom.id],
  );
  assert.equal((await produto.reload()).estoque, 5);

  assert.equal((await post(`/${id}/confirmar`, undefined, true)).status, 403);
  assert.equal((await post(`/${id}/cancelar`, undefined, true)).status, 403);
  await produto.update({ preco: 250 });
  await categoria.update({ aliquota: 20, comissao: 30 });

  const confirmado = await post(`/${id}/confirmar`);
  assert.equal(confirmado.status, 200);
  assert.deepEqual(confirmado.dados, { ...criado.dados, status: 'confirmado' });
  assert.equal((await produto.reload()).estoque, 3);
  assert.equal((await post(`/${id}/confirmar`)).status, 409);

  const cancelado = await post(`/${id}/cancelar`);
  assert.deepEqual(cancelado, {
    status: 200,
    dados: { id, status: 'cancelado' },
  });
  assert.equal((await produto.reload()).estoque, 5);
  assert.equal((await post(`/${id}/cancelar`)).status, 409);
});

test('rejeita dados inválidos e recursos inexistentes ou indisponíveis', async (t) => {
  const { cliente, produto, cupom, post } = await preparar(t);
  const itens = [{ produtoId: produto.id, quantidade: 1 }];
  assert.equal((await post('', { itens: [] })).status, 400);
  assert.equal(
    (await post('', { itens: [{ ...itens[0], quantidade: 0 }] })).status,
    400,
  );
  assert.equal(
    (await post('', { itens: [{ ...itens[0], preco: 1 }] })).status,
    400,
  );
  assert.equal((await post('', { itens, clienteId: cliente.id })).status, 400);
  assert.equal((await post('', { itens: [...itens, ...itens] })).status, 400);
  assert.equal(
    (await post('', { itens: [{ ...itens[0], produtoId: 2147483647 }] }))
      .status,
    404,
  );
  assert.equal(
    (await post('', { itens: [{ ...itens[0], quantidade: 6 }] })).status,
    409,
  );
  assert.equal((await post('', { itens, cupons: [randomUUID()] })).status, 404);
  assert.equal(
    (await post('', { itens, cupons: [cupom.codigo, cupom.codigo] })).status,
    409,
  );
  assert.equal((await post('/invalido/confirmar')).status, 400);
  assert.equal((await post('/2147483647/cancelar')).status, 404);
  await produto.update({ ativo: false });
  assert.equal((await post('', { itens })).status, 409);
  assert.equal(await Pedido.count({ where: { cliente_id: cliente.id } }), 0);
});

test('valida os limites e campos do body e dos identificadores de pedidos', async (t) => {
  const { cliente, produto, cupom, post } = await preparar(t);
  const itens = [{ produtoId: produto.id, quantidade: 1 }];

  for (const [body, mensagem] of [
    [{ itens, cupons: [cupom.codigo, cupom.codigo, cupom.codigo] }, /^cupons:/],
    [{ itens, total: 1 }, /total/],
    [
      { itens: [{ ...itens[0], produtoId: 2147483648 }] },
      /^itens\.0\.produtoId:/,
    ],
  ]) {
    const { status, dados } = await post('', body);
    assert.equal(status, 400);
    assert.match(dados.erros[0], mensagem);
  }

  for (const acao of ['cupons', 'confirmar', 'cancelar']) {
    const { status, dados } = await post(`/2147483648/${acao}`, {
      codigo: cupom.codigo,
    });
    assert.equal(status, 400);
    assert.match(dados.erros[0], /^pedidoId:.*2147483647/);
  }

  assert.equal(await Pedido.count({ where: { cliente_id: cliente.id } }), 0);
  assert.equal((await produto.reload()).estoque, 5);
});

test('uma falha ao gravar os itens desfaz a criação do pedido', async (t) => {
  const { cliente, produto, post } = await preparar(t);
  ItemPedido.addHook('afterBulkCreate', 'falhaCriacao', () => {
    throw new Error('Falha simulada após gravar os itens.');
  });
  t.after(() => ItemPedido.removeHook('afterBulkCreate', 'falhaCriacao'));

  const resposta = await post('', {
    itens: [{ produtoId: produto.id, quantidade: 1 }],
  });
  assert.deepEqual(resposta, {
    status: 500,
    dados: { erros: ['Erro interno do servidor'] },
  });
  assert.equal(await Pedido.count({ where: { cliente_id: cliente.id } }), 0);
  assert.equal(
    await ItemPedido.count({ where: { produto_id: produto.id } }),
    0,
  );
  assert.equal((await produto.reload()).estoque, 5);
});

test('aplica cupons em pedido aberto, limita o desconto e serializa aplicações repetidas', async (t) => {
  const { produto, cupom, post, criar } = await preparar(t);
  const {
    dados: { id },
  } = await post('', { itens: [{ produtoId: produto.id, quantidade: 1 }] });
  const caminho = `/${id}/cupons`;
  const dados = { codigo: ` ${cupom.codigo} ` };
  assert.equal((await post(caminho, dados, true)).status, 403);
  const invalido = await post(caminho, { codigo: ' ' });
  assert.equal(invalido.status, 400);
  assert.match(invalido.dados.erros[0], /^codigo:/);
  assert.equal((await post(caminho, { codigo: randomUUID() })).status, 404);

  const respostas = await Promise.all([
    post(caminho, dados),
    post(caminho, dados),
  ]);
  assert.deepEqual(respostas.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(
    respostas.find(({ status }) => status === 200).dados.descontos,
    12,
  );

  const outroCupom = await criar(Cupom, {
    codigo: randomUUID(),
    tipo: 'fixo',
    valor: 100,
    validade: '2099-12-31',
    cumulativo: false,
  });
  const segundo = { codigo: outroCupom.codigo };
  assert.equal((await post(caminho, segundo)).status, 409);
  await outroCupom.update({ cumulativo: true, validade: '2000-01-01' });
  assert.equal((await post(caminho, segundo)).status, 409);
  await outroCupom.update({ validade: '2099-12-31', ativo: false });
  assert.equal((await post(caminho, segundo)).status, 409);
  await outroCupom.update({ ativo: true, valor_minimo: 121 });
  assert.equal((await post(caminho, segundo)).status, 409);
  await outroCupom.update({ valor_minimo: 0 });
  const aplicado = await post(caminho, segundo);
  assert.equal(aplicado.status, 200);
  assert.equal(aplicado.dados.descontos, 36);
  assert.equal(aplicado.dados.total, 110.5);

  const terceiro = await criar(Cupom, {
    codigo: randomUUID(),
    tipo: 'fixo',
    valor: 1,
    validade: '2099-12-31',
    cumulativo: true,
  });
  assert.equal((await post(caminho, { codigo: terceiro.codigo })).status, 409);
  const pedido = await Pedido.findByPk(id);
  assert.deepEqual(
    (await pedido.getCupons({ order: [['id', 'ASC']] })).map(({ id }) => id),
    [cupom.id, outroCupom.id],
  );
  assert.equal(Number(pedido.desconto), 36);
  assert.equal(Number(pedido.total), 110.5);
  assert.equal((await produto.reload()).estoque, 5);

  assert.equal((await post(`/${id}/confirmar`)).status, 200);
  assert.match(
    (await post(caminho, { codigo: terceiro.codigo })).dados.erros[0],
    /não está aberto/,
  );
  assert.equal((await post(`/${id}/cancelar`)).status, 200);
  assert.match(
    (await post(caminho, { codigo: terceiro.codigo })).dados.erros[0],
    /não está aberto/,
  );
});

test('uma falha após atualizar o total desfaz o vínculo com o cupom e restaura os valores', async (t) => {
  const { produto, cupom, post } = await preparar(t);
  const {
    dados: { id, total },
  } = await post('', { itens: [{ produtoId: produto.id, quantidade: 1 }] });
  Pedido.addHook('afterUpdate', 'falhaCupom', () => {
    throw new Error('Falha simulada após atualizar o pedido com cupom.');
  });
  t.after(() => Pedido.removeHook('afterUpdate', 'falhaCupom'));

  assert.equal(
    (await post(`/${id}/cupons`, { codigo: cupom.codigo })).status,
    500,
  );
  const pedido = await Pedido.findByPk(id);
  assert.equal(await pedido.countCupons(), 0);
  assert.equal(Number(pedido.desconto), 0);
  assert.equal(Number(pedido.total), total);
});
