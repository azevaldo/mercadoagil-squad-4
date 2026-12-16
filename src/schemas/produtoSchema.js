import { z } from 'zod';
import { CATEGORIAS_PRODUTO } from '../config/regras.js';

export { CATEGORIAS_PRODUTO };

const normalizarCnpj = (cnpj) => cnpj.replace(/\D/g, '');

const validarCnpj = (cnpj) => {
  const digitos = normalizarCnpj(cnpj);

  if (
    !/^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/.test(cnpj) ||
    /^(\d)\1{13}$/.test(digitos)
  ) {
    return false;
  }

  const calcularDigito = (base, pesos) => {
    const soma = [...base].reduce(
      (total, digito, indice) => total + Number(digito) * pesos[indice],
      0,
    );
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const primeiroDigito = calcularDigito(
    digitos.slice(0, 12),
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  const segundoDigito = calcularDigito(
    digitos.slice(0, 12) + primeiroDigito,
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );

  return digitos.endsWith(`${primeiroDigito}${segundoDigito}`);
};

const precoSchema = z.preprocess(
  (valor) => {
    if (typeof valor === 'number') return valor;
    if (typeof valor !== 'string') return Number.NaN;

    const texto = valor.trim();
    const formatoValido = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/;
    if (!formatoValido.test(texto)) return Number.NaN;

    return Number(texto.replace(/\./g, '').replace(',', '.'));
  },
  z
    .number({ error: 'O preço deve ser numérico, como "120,50".' })
    .positive('O preço deve ser maior que zero.')
    .max(100000, 'O preço não pode passar de R$ 100.000,00.'),
);

const quantidadeSchema = z.preprocess(
  (quantidade) => {
    if (typeof quantidade === 'number') return quantidade;
    if (typeof quantidade !== 'string' || !/^\d+$/.test(quantidade.trim())) {
      return Number.NaN;
    }

    return Number(quantidade.trim());
  },
  z
    .number({ error: 'A quantidade deve ser um número inteiro não negativo.' })
    .int('A quantidade deve ser um número inteiro.')
    .nonnegative('A quantidade não pode ser negativa.'),
);

export const produtoSchema = z.object({
  /*id: z.coerce
    .number({ error: 'O id precisa ser um número.' })
    .int('O id precisa ser um número inteiro.')
    .positive('O id precisa ser maior que zero.'),
*/
  nome: z
    .string()
    .trim()
    .min(2, 'O nome do produto deve ter pelo menos 2 caracteres.')
    .max(100, 'O nome do produto não pode passar de 100 caracteres.'),

  preco: precoSchema,

  categoria: z.enum(CATEGORIAS_PRODUTO, {
    error: 'A categoria informada não é válida.',
  }),

  quantidade: quantidadeSchema,

  vendedorCnpj: z
    .string()
    .trim()
    .refine(validarCnpj, 'Informe um CNPJ válido, com dígitos verificadores.')
    .transform(normalizarCnpj),
});

// Id do produto chega como texto da CLI ou como número: só aceita inteiro maior que zero
const idProdutoSchema = z.preprocess(
  (id) => {
    if (typeof id === 'number') return id;
    if (typeof id !== 'string' || !/^\d+$/.test(id.trim())) {
      return Number.NaN;
    }

    return Number(id.trim());
  },
  z
    .number({
      error: 'O id do produto deve ser um número inteiro maior que zero.',
    })
    .int('O id do produto deve ser um número inteiro.')
    .positive('O id do produto deve ser maior que zero.'),
);

export const produtoIdSchema = z.object({
  produtoId: idProdutoSchema,
});
// Schema de cadastro de produtos da API REST
export const criarProdutoSchema = z.strictObject({
  nome: produtoSchema.shape.nome,

  preco: precoSchema.refine(
    (valor) =>
      valor >= 0.01 && Math.abs(valor * 100 - Math.round(valor * 100)) < 1e-8,
    'O preço deve ser de pelo menos R$ 0,01 e possuir até duas casas decimais.',
  ),

  categoria_id: idProdutoSchema,

  estoque: quantidadeSchema.refine(
    (valor) => valor <= 2147483647,
    'O estoque ultrapassa o limite permitido.',
  ),
});
// Schema de atualização parcial de produtos da API REST
export const atualizarProdutoSchema = criarProdutoSchema
  .partial()
  .refine(
    (dados) => Object.keys(dados).length > 0,
    'Informe pelo menos um campo para atualizar.',
  );
