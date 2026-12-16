import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  criarCupomSchema,
  atualizarCupomSchema,
  cupomIdSchema,
} from '../src/schemas/cupomSchema.js';

const cupomValido = {
  codigo: 'DESCONTO10',
  tipo: 'percentual',
  valor: 10,
  validade: '2099-12-31',
  valor_minimo: 50,
  cumulativo: false,
};

describe('Schema de cadastro de cupons da API', () => {
  it('aceita um cupom válido', () => {
    assert.equal(criarCupomSchema.safeParse(cupomValido).success, true);
  });

  it('normaliza o código para maiúsculas', () => {
    const resultado = criarCupomSchema.parse({
      ...cupomValido,
      codigo: ' desconto10 ',
    });

    assert.equal(resultado.codigo, 'DESCONTO10');
  });

  const casosInvalidos = [
    ['código curto', { codigo: 'AB' }],
    ['código muito longo', { codigo: 'A'.repeat(51) }],
    ['tipo inválido', { tipo: 'invalido' }],
    ['valor negativo', { valor: -10 }],
    ['valor nulo', { valor: null }],
    ['valor textual', { valor: '10' }],
    ['percentual acima de 100', { valor: 101 }],
    ['valor fracionado inválido', { valor: 10.123 }],
    ['valor acima do limite', { valor: 100000000 }],
    ['validade passada', { validade: '2000-01-01' }],
    ['data inexistente', { validade: '2099-02-30' }],
    ['data inválida', { validade: 'abc' }],
    ['valor mínimo negativo', { valor_minimo: -1 }],
    ['cumulativo inválido', { cumulativo: 'true' }],
    ['campo ativo indevido', { ativo: false }],
    ['campo id indevido', { id: 10 }],
  ];

  for (const [nome, alteracao] of casosInvalidos) {
    it(`rejeita ${nome}`, () => {
      const resultado = criarCupomSchema.safeParse({
        ...cupomValido,
        ...alteracao,
      });

      assert.equal(resultado.success, false);
    });
  }

  it('aceita percentual de 100%', () => {
    assert.equal(
      criarCupomSchema.safeParse({
        ...cupomValido,
        valor: 100,
      }).success,
      true,
    );
  });

  it('aceita cupom fixo acima de 100 reais', () => {
    assert.equal(
      criarCupomSchema.safeParse({
        ...cupomValido,
        tipo: 'fixo',
        valor: 150,
      }).success,
      true,
    );
  });

  it('aceita cupom de frete com valor zero', () => {
    assert.equal(
      criarCupomSchema.safeParse({
        ...cupomValido,
        tipo: 'frete',
        valor: 0,
      }).success,
      true,
    );
  });

  it('aplica valores padrão', () => {
    const resultado = criarCupomSchema.parse({
      codigo: 'PROMO10',
      tipo: 'percentual',
      valor: 10,
      validade: '2099-12-31',
    });

    assert.equal(resultado.valor_minimo, 0);
    assert.equal(resultado.cumulativo, false);
  });
});

describe('Schema de atualização de cupons', () => {
  it('aceita atualização parcial', () => {
    const resultado = atualizarCupomSchema.parse({
      valor: 20,
    });

    assert.deepEqual(resultado, { valor: 20 });
  });

  it('rejeita atualização vazia', () => {
    assert.equal(atualizarCupomSchema.safeParse({}).success, false);
  });

  it('rejeita alteração direta do campo ativo', () => {
    assert.equal(
      atualizarCupomSchema.safeParse({
        ativo: false,
      }).success,
      false,
    );
  });

  it('rejeita percentual acima de 100%', () => {
    assert.equal(
      atualizarCupomSchema.safeParse({
        tipo: 'percentual',
        valor: 150,
      }).success,
      false,
    );
  });
});

describe('Schema de ID de cupons', () => {
  it('converte ID válido para número', () => {
    assert.deepEqual(cupomIdSchema.parse({ cupomId: '10' }), { cupomId: 10 });
  });

  for (const id of ['0', '-1', 'abc', '1.5', '2147483648']) {
    it(`rejeita ID inválido: ${id}`, () => {
      assert.equal(
        cupomIdSchema.safeParse({
          cupomId: id,
        }).success,
        false,
      );
    });
  }
});
