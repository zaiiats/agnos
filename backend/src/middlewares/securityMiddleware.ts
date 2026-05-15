import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

export const securityHeaders = helmet();

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 100, 
  message: { message: 'Забагато запитів з вашого IP, спробуйте пізніше.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 120, 
  message: { message: 'Забагато спроб авторизації. Блокування на 15 хвилин з міркувань безпеки.' },
  standardHeaders: true,
  legacyHeaders: false,
});