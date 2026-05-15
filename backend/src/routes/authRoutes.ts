import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authLimiter } from '../middlewares/securityMiddleware';

const router = Router();

router.post('/login/salt', authLimiter, authController.getSalt);
router.post('/login', authLimiter, authController.login);
router.post('/register', authLimiter, authController.register);

router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

export default router;