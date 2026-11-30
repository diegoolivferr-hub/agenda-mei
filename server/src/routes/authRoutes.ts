import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { handleRegister, handleLogin } from '../controllers/authController';
import { validate } from '../middlewares/validateRequest';
import { registerSchema, loginSchema } from '../validations/schemas';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 20, // limite por IP por janela
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: 'Muitas tentativas de autenticação. Aguarde alguns minutos antes de tentar novamente.',
  },
});

router.post('/register', authLimiter, validate(registerSchema), handleRegister);
router.post('/login', authLimiter, validate(loginSchema), handleLogin);

export default router;
