import assert from 'node:assert/strict';

import {
  Produto,
  Cupom,
  Cliente,
} from '../../src/models/sequelize/index.js';

import { sequelize } from '../../src/config/db.js';

import {
  calcularPedido,
  validarCupons,
} from '../../src/services/pedidoService.js';

try {
  const produtos = await Produto.findAll({
    where: {
      nome: ['Mouse', 'Livro de JavaScript'],
    },
    include: ['categoria', 'vendedor'],
  });

  assert.equal(produtos.length, 2);

  const cliente = await Cliente.findOne({
    where: { nome: 'Maria Santos' },
  });

  assert.equal(cliente.uf, 'BA');

  const cuponsBanco = await Cupom.findAll({
    where: {
      codigo: ['BEMVINDO10', 'PDA15'],
    },
  });

  assert.equal(cuponsBanco.length, 2);

  const itens = produtos.map(p => ({
    quantidade: 1,
    precoUnitario: p.preco,
    aliquotaAplicada: p.categoria.aliquota,
    comissaoAplicada: p.categoria.comissao,
    produto: {
      categoria: p.categoria.nome,
      vendedor: {
        cnpj: p.vendedor.cnpj,
        nomeLoja: p.vendedor.nome_loja,
      },
    },
  }));

  const cupons = cuponsBanco.map(c => ({
    codigo: c.codigo,
    tipo: c.tipo,
    valor: c.valor,
    validade: c.validade,
    valorMinimo: c.valor_minimo,
    cumulativo: c.cumulativo,
    ativo: c.ativo,
  }));

  assert.deepEqual(validarCupons(cupons, itens), []);

  const resultado = calcularPedido(
    itens,
    cupons,
    'Nordeste'
  );

  console.table({
    subtotal: resultado.subtotal,
    descontos: resultado.descontos,
    frete: resultado.frete,
    tributos: resultado.tributos,
    comissao: resultado.comissao,
    total: resultado.total,
  });

  console.table(resultado.repasses);

  assert.equal(resultado.subtotal, 200);
  assert.equal(resultado.descontos, 35);
  assert.equal(resultado.frete, 28);
  assert.equal(resultado.tributos, 14.40);
  assert.equal(resultado.comissao, 21.60);
  assert.equal(resultado.total, 193);

  assert.equal(
    resultado.repasses.find(r => r.vendedor === 'TechBahia').repasse,
    110.40
  );

  assert.equal(
    resultado.repasses.find(r => r.vendedor === 'Livraria Sol').repasse,
    68
  );

  console.log('APROVADO: pedido de referencia');

} finally {
  await sequelize.close();
}