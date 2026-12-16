import { z } from 'zod';

export const cupomSchema = z
  .object({
    codigo: z
      .string({ message: 'O código do cupom é obrigatório.' })
      .trim()
      .min(3, { message: 'O código precisa ter pelo menos 3 letras.' })
      .transform((codigo) => codigo.toUpperCase()),

    tipo: z.enum(['percentual', 'fixo', 'frete'], {
      message: 'Tipo inválido. Use: percentual, fixo ou frete.',
    }),

    valor: z.coerce
      .number({ message: 'O valor do cupom precisa ser um número.' })
      .nonnegative({ message: 'O valor do cupom não pode ser negativo.' }),

    // refine: a validade precisa ser uma data futura
    validade: z.coerce
      .date({ message: 'Data de validade inválida.' })
      .refine((data) => data > new Date(), {
        message: 'A validade do cupom precisa ser uma data futura.',
      }),

    valorMinimo: z.coerce
      .number({ message: 'O valor mínimo precisa ser um número.' })
      .nonnegative({ message: 'O valor mínimo não pode ser negativo.' })
      .default(0),

    cumulativo: z.boolean().default(false),
  })
  // refine: percentual não pode passar de 100%
  .refine((cupom) => cupom.tipo !== 'percentual' || cupom.valor <= 100, {
    message: 'Cupom percentual não pode passar de 100%.',
    path: ['valor'],
  });
const valorMonetarioCupomSchema = z
  .number()
  .nonnegative('O valor não pode ser negativo.')
  .max(99999999.99, 'O valor ultrapassa o limite permitido.')
  .refine(
    (valor) => Math.abs(valor * 100 - Math.round(valor * 100)) < 0.00001,
    'O valor deve possuir até duas casas decimais.',
  );

const camposCupomApi = z.strictObject({
  codigo: z
    .string()
    .trim()
    .transform((codigo) => codigo.toUpperCase())
    .pipe(z.string().min(3).max(50)),

  tipo: z.enum(['percentual', 'fixo', 'frete'], {
    message: 'Tipo inválido. Use: percentual, fixo ou frete.',
  }),

  valor: valorMonetarioCupomSchema,

  validade: z.iso
    .date()
    .refine(
      (data) => data > new Date().toISOString().slice(0, 10),
      'A validade do cupom precisa ser uma data futura.',
    ),

  valor_minimo: valorMonetarioCupomSchema,

  cumulativo: z.boolean(),
});

export const criarCupomSchema = camposCupomApi
  .extend({
    valor_minimo: valorMonetarioCupomSchema.default(0),
    cumulativo: z.boolean().default(false),
  })
  .refine((cupom) => cupom.tipo !== 'percentual' || cupom.valor <= 100, {
    message: 'Cupom percentual não pode passar de 100%.',
    path: ['valor'],
  });

export const atualizarCupomSchema = camposCupomApi
  .partial()
  .refine(
    (dados) => Object.keys(dados).length > 0,
    'Informe pelo menos um campo para atualizar.',
  )
  .refine(
    (cupom) =>
      cupom.tipo !== 'percentual' ||
      cupom.valor === undefined ||
      cupom.valor <= 100,
    {
      message: 'Cupom percentual não pode passar de 100%.',
      path: ['valor'],
    },
  );

export const cupomIdSchema = z.object({
  cupomId: z
    .string()
    .regex(/^\d+$/, 'ID do cupom inválido.')
    .transform(Number)
    .pipe(z.number().int().positive().max(2147483647)),
});
