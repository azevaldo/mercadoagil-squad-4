import { Router } from 'express';
import { registro, login } from '../controllers/authController.js';
import { registroSchema, loginSchema } from '../schemas/authSchema.js';
import { validateMiddleware } from '../middlewares/validateMiddleware.js';
import { rateLimitAuth } from '../middlewares/rateLimit.js';

const router = Router();

router.post(
  '/registro',
  rateLimitAuth,
  validateMiddleware(registroSchema.shape.body),
  registro,
);

router.post(
  '/login',
  rateLimitAuth,
  validateMiddleware(loginSchema.shape.body),
  login,
);

export default router;
