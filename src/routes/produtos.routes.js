import { Router } from 'express';
import * as produtoController from '../controllers/produtoController.js';
import { validateMiddleware } from '../middlewares/validateMiddleware.js';
import { autenticar, autorizar } from '../middlewares/auth.js';
import {
  produtoIdSchema,
  criarProdutoSchema,
  atualizarProdutoSchema,
} from '../schemas/produtoSchema.js';

const router = Router();

// Rotas públicas
router.get('/', produtoController.listarProdutos);

router.get(
  '/:produtoId',
  validateMiddleware(produtoIdSchema, 'params'),
  produtoController.buscarProdutoPorId,
);

// Rotas protegidas
router.post(
  '/',
  autenticar,
  autorizar('vendedor'),
  validateMiddleware(criarProdutoSchema),
  produtoController.criarProduto,
);

router.patch(
  '/:produtoId',
  autenticar,
  autorizar('vendedor'),
  validateMiddleware(produtoIdSchema, 'params'),
  validateMiddleware(atualizarProdutoSchema),
  produtoController.atualizarProduto,
);

router.delete(
  '/:produtoId',
  autenticar,
  autorizar('vendedor'),
  validateMiddleware(produtoIdSchema, 'params'),
  produtoController.excluirProduto,
);

export default router;
