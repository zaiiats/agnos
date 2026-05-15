import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;

export interface AuthRequest extends Request {
  userId?: string;
  username?: string;
}

export const requireAuth = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Відсутній або некоректний заголовок авторизації" });
    return;
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ message: "Відсутній сам токен доступу" });
    return;
  }

  jwt.verify(token, ACCESS_SECRET, (err, decoded: any) => {
    if (err) {
      const message =
        err.name === "TokenExpiredError"
          ? "Час дії токена минув"
          : "Недійсний токен";

      res.status(401).json({ message });
      return;
    }

    req.userId = decoded.userId;
    req.username = decoded.username;

    next();
  });
};