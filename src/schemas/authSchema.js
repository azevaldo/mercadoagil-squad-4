import { z } from 'zod';
import { cpfSchema } from './clienteSchema.js';
import { cnpjSchema } from './vendedorSchema.js';
import { ufsValidas } from '../utils/regiaoPorUF.js';

const camposComuns = {
  email: z
    .string()
    .trim()
    .email('E-mail inválido')
    .transform((email) => email.toLowerCase()),

  senha: z
    .string()
    .min(6, 'A senha deve ter no mínimo 6 caracteres')
    .max(100, 'A senha deve ter no máximo 100 caracteres'),
};

const cadastroClienteSchema = z.object({
  ...camposComuns,

  papel: z.literal('cliente'),

  nome: z.string().trim().min(2, 'Nome é obrigatório').max(150),

  cpf: cpfSchema.shape.cpf,

  uf: z
    .string()
    .trim()
    .transform((uf) => uf.toUpperCase())
    .refine(
      (uf) => ufsValidas.includes(uf),
      'Informe uma UF brasileira válida.',
    ),
});

const cadastroVendedorSchema = z.object({
  ...camposComuns,

  papel: z.literal('vendedor'),

  nome_loja: z.string().trim().min(2, 'Nome da loja é obrigatório').max(150),

  cnpj: cnpjSchema.shape.cnpj,
});

export const registroSchema = z.object({
  body: z.discriminatedUnion('papel', [
    cadastroClienteSchema,
    cadastroVendedorSchema,
  ]),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('E-mail inválido'),
    senha: z.string().min(1, 'Senha é obrigatória'),
  }),
});
