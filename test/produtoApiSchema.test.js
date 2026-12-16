import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  criarProdutoSchema,
  atualizarProdutoSchema,
} from '../src/schemas/produtoSchema.js';

const produtoValido = {
  nome: 'Notebook',
  preco: 2500.99,
  categoria_id: 1,
  estoque: 10,
};

describe('Schema de cadastro de produtos da API', () => {
  test('aceita um produto válido', () => {
    const resultado = criarProdutoSchema.safeParse(produtoValido);

    assert.equal(resultado.success, true);
  });

  const casosInvalidos = [
    ['nome inválido', { nome: 'A' }],
    ['preço negativo', { preco: -100 }],
    ['preço igual a zero', { preco: 0 }],
    ['preço com três casas decimais', { preco: 10.999 }],
    ['preço acima do limite', { preco: 100001 }],
    ['categoria inválida', { categoria_id: 0 }],
    ['categoria fracionada', { categoria_id: 1.5 }],
    ['estoque negativo', { estoque: -1 }],
    ['estoque fracionado', { estoque: 2.5 }],
    ['estoque acima do limite', { estoque: 2147483648 }],
    ['vendedor informado no body', { vendedor_id: 2 }],
    ['CNPJ informado no body', { vendedorCnpj: '12345678000190' }],
    ['campo ativo informado no body', { ativo: false }],
    ['ID informado no body', { id: 10 }],
  ];

  for (const [descricao, alteracao] of casosInvalidos) {
    test(`rejeita ${descricao}`, () => {
      const resultado = criarProdutoSchema.safeParse({
        ...produtoValido,
        ...alteracao,
      });

      assert.equal(resultado.success, false);
    });
  }

  test('rejeita cadastro vazio', () => {
    const resultado = criarProdutoSchema.safeParse({});

    assert.equal(resultado.success, false);
  });

  test('aceita estoque igual a zero', () => {
    const resultado = criarProdutoSchema.safeParse({
      ...produtoValido,
      estoque: 0,
    });

    assert.equal(resultado.success, true);
  });
});

describe('Schema de atualização de produtos da API', () => {
  test('aceita atualização parcial do nome', () => {
    const resultado = atualizarProdutoSchema.safeParse({
      nome: 'Notebook Gamer',
    });

    assert.equal(resultado.success, true);
  });

  test('aceita atualização parcial do preço', () => {
    const resultado = atualizarProdutoSchema.safeParse({
      preco: 3000,
    });

    assert.equal(resultado.success, true);
  });

  test('aceita atualização do estoque para zero', () => {
    const resultado = atualizarProdutoSchema.safeParse({
      estoque: 0,
    });

    assert.equal(resultado.success, true);
  });

  test('rejeita atualização vazia', () => {
    const resultado = atualizarProdutoSchema.safeParse({});

    assert.equal(resultado.success, false);
  });

  test('rejeita alteração do vendedor', () => {
    const resultado = atualizarProdutoSchema.safeParse({
      vendedor_id: 2,
    });

    assert.equal(resultado.success, false);
  });

  test('rejeita alteração direta do campo ativo', () => {
    const resultado = atualizarProdutoSchema.safeParse({
      ativo: false,
    });

    assert.equal(resultado.success, false);
  });

  test('rejeita atualização com preço negativo', () => {
    const resultado = atualizarProdutoSchema.safeParse({
      preco: -50,
    });

    assert.equal(resultado.success, false);
  });

  test('rejeita atualização com estoque negativo', () => {
    const resultado = atualizarProdutoSchema.safeParse({
      estoque: -5,
    });

    assert.equal(resultado.success, false);
  });
});
