import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { regiaoPorUF, ufsValidas } from '../src/utils/regiaoPorUF.js';

import { registroSchema, loginSchema } from '../src/schemas/authSchema.js';

const cliente = {
  papel: 'cliente',
  nome: 'Cliente Teste',
  email: 'cliente@example.com',
  senha: 'Senha123!',
  cpf: '529.982.247-25',
  uf: 'PA',
};

const vendedor = {
  papel: 'vendedor',
  nome_loja: 'Loja Teste',
  email: 'vendedor@example.com',
  senha: 'Senha123!',
  cnpj: '11.222.333/0001-81',
};

describe('Região de entrega por UF', () => {
  const regioes = {
    Norte: ['AC', 'AP', 'AM', 'PA', 'RO', 'RR', 'TO'],
    Nordeste: ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'],
    'Centro-Oeste': ['DF', 'GO', 'MT', 'MS'],
    Sudeste: ['ES', 'MG', 'RJ', 'SP'],
    Sul: ['PR', 'RS', 'SC'],
  };

  test('Possui exatamente 27 UFs distintas', () => {
    assert.equal(ufsValidas.length, 27);
    assert.equal(new Set(ufsValidas).size, 27);
  });

  for (const [regiao, ufs] of Object.entries(regioes)) {
    for (const uf of ufs) {
      test(`${uf} pertence à região ${regiao}`, () => {
        assert.equal(regiaoPorUF(uf), regiao);
      });
    }
  }

  test('Normaliza letras minúsculas e espaços', () => {
    assert.equal(regiaoPorUF(' pa '), 'Norte');
  });

  for (const uf of ['XX', '', 'PARA', null, undefined, 123]) {
    test(`Rejeita UF inválida: ${String(uf)}`, () => {
      assert.equal(regiaoPorUF(uf), null);
    });
  }
});

describe('Cadastro de clientes', () => {
  test('Aceita cadastro válido e normaliza CPF', () => {
    const resultado = registroSchema.safeParse({
      body: cliente,
    });

    assert.equal(resultado.success, true);
    assert.equal(resultado.data.body.cpf, '52998224725');
  });

  test('Normaliza e-mail e UF', () => {
    const resultado = registroSchema.safeParse({
      body: {
        ...cliente,
        email: ' CLIENTE@EXAMPLE.COM ',
        uf: ' pa ',
      },
    });

    assert.equal(resultado.success, true);
    assert.equal(resultado.data.body.email, 'cliente@example.com');
    assert.equal(resultado.data.body.uf, 'PA');
  });

  for (const cpf of ['11111111111', '52998224726', '123', 'abc']) {
    test(`Rejeita CPF inválido: ${cpf}`, () => {
      assert.equal(
        registroSchema.safeParse({
          body: { ...cliente, cpf },
        }).success,
        false,
      );
    });
  }

  test('Rejeita UF inexistente', () => {
    assert.equal(
      registroSchema.safeParse({
        body: { ...cliente, uf: 'XX' },
      }).success,
      false,
    );
  });

  test('Rejeita cadastro sem CPF', () => {
    assert.equal(
      registroSchema.safeParse({
        body: { ...cliente, cpf: undefined },
      }).success,
      false,
    );
  });
});

describe('Cadastro de vendedores', () => {
  test('Aceita cadastro válido e normaliza CNPJ', () => {
    const resultado = registroSchema.safeParse({
      body: vendedor,
    });

    assert.equal(resultado.success, true);
    assert.equal(resultado.data.body.cnpj, '11222333000181');
  });

  for (const cnpj of ['11111111111111', '11222333000182', '123', 'abc']) {
    test(`Rejeita CNPJ inválido: ${cnpj}`, () => {
      assert.equal(
        registroSchema.safeParse({
          body: { ...vendedor, cnpj },
        }).success,
        false,
      );
    });
  }

  test('Rejeita cadastro sem CNPJ', () => {
    assert.equal(
      registroSchema.safeParse({
        body: { ...vendedor, cnpj: undefined },
      }).success,
      false,
    );
  });
});

describe('Validações de autenticação', () => {
  test('Rejeita e-mail inválido', () => {
    assert.equal(
      registroSchema.safeParse({
        body: { ...cliente, email: 'email-invalido' },
      }).success,
      false,
    );
  });

  test('Rejeita senha curta', () => {
    assert.equal(
      registroSchema.safeParse({
        body: { ...cliente, senha: '123' },
      }).success,
      false,
    );
  });

  test('Rejeita senha acima de 100 caracteres', () => {
    assert.equal(
      registroSchema.safeParse({
        body: { ...cliente, senha: 'a'.repeat(101) },
      }).success,
      false,
    );
  });

  test('Impede cadastro público de administrador', () => {
    assert.equal(
      registroSchema.safeParse({
        body: { ...cliente, papel: 'admin' },
      }).success,
      false,
    );
  });

  test('Aceita dados válidos de login', () => {
    assert.equal(
      loginSchema.safeParse({
        body: {
          email: cliente.email,
          senha: cliente.senha,
        },
      }).success,
      true,
    );
  });

  test('Rejeita login sem senha', () => {
    assert.equal(
      loginSchema.safeParse({
        body: {
          email: cliente.email,
          senha: '',
        },
      }).success,
      false,
    );
  });
});
