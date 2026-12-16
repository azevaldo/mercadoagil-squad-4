import { Router } from 'express';
import * as cupomController from '../controllers/cupomController.js';

import { autenticar, autorizar } from '../middlewares/auth.js';

import { validateMiddleware } from '../middlewares/validateMiddleware.js';

import {
  criarCupomSchema,
  atualizarCupomSchema,
  cupomIdSchema,
} from '../schemas/cupomSchema.js';

const router = Router();

router.use(autenticar, autorizar('admin'));

router.get('/', cupomController.listarCupons);

router.get(
  '/:cupomId',
  validateMiddleware(cupomIdSchema, 'params'),
  cupomController.buscarCupomPorId,
);

router.post(
  '/',
  validateMiddleware(criarCupomSchema),
  cupomController.criarCupom,
);

router.patch(
  '/:cupomId',
  validateMiddleware(cupomIdSchema, 'params'),
  validateMiddleware(atualizarCupomSchema),
  cupomController.atualizarCupom,
);

router.delete(
  '/:cupomId',
  validateMiddleware(cupomIdSchema, 'params'),
  cupomController.excluirCupom,
);

export default router;
