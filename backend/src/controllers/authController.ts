import jwt from "jsonwebtoken";
import crypto from "crypto";
import type { Request, Response } from "express";
import prisma from '../prisma';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production", 
  sameSite: "strict" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const authController = {
  async getSalt(req: Request, res: Response): Promise<void> {
    try {
      const { username } = req.body;
      if (!username) {
        res.status(400).json({ message: "Логін обов'язковий" });
        return;
      }

      const user = await prisma.user.findUnique({ where: { username } });

      if (user) {
        res.json({ salt: user.masterSalt });
      } else {
        const fakeSalt = crypto
          .createHash("sha256")
          .update(username + "voka_super_secret_pepper")
          .digest("base64")
          .substring(0, 24); 

        res.json({ salt: fakeSalt });
      }
    } catch (error) {
      console.error("getSalt error:", error);
      res.status(500).json({ message: "Внутрішня помилка сервера" });
    }
  },

  async register(req: Request, res: Response): Promise<void> {
    try {
      const { username, masterSalt, authHash, encryptedVaultKey, vaultKeyIv } =
        req.body;

      const existingUser = await prisma.user.findUnique({
        where: { username },
      });
      if (existingUser) {
        res.status(400).json({ message: "Цей логін вже зайнятий" });
        return;
      }

      await prisma.$transaction(async (tx :any) => {
        const newUser = await tx.user.create({
          data: {
            username,
            masterSalt,
            authHash,
          },
        });

        await tx.vault.create({
          data: {
            userId: newUser.id,
            encryptedVaultKey,
            vaultKeyIv,
          },
        });
      });

      res.status(201).json({ message: "Користувача успішно зареєстровано" });
    } catch (error) {
      console.error("register error:", error);
      res.status(500).json({ message: "Помилка під час реєстрації" });
    }
  },

  async login(req: Request, res: Response): Promise<void> {
    try {
      const { username, authHash } = req.body;

      const user = await prisma.user.findUnique({ where: { username } });

      const isHashValid =
        user &&
        crypto.timingSafeEqual(
          Buffer.from(user.authHash.padEnd(64, "=")), 
          Buffer.from(authHash.padEnd(64, "=")),
        );

      if (!user || !isHashValid) {
        res.status(401).json({ message: "Невірний логін або майстер-пароль" });
        return;
      }

      const accessToken = jwt.sign(
        { userId: user.id, username: user.username },
        ACCESS_SECRET,
        { expiresIn: "15m" },
      );
      const refreshToken = jwt.sign({ userId: user.id }, REFRESH_SECRET, {
        expiresIn: "7d",
      });

      await prisma.session.create({
        data: {
          userId: user.id,
          refreshToken,
          userAgent: req.headers["user-agent"] || "Unknown",
          ipAddress: req.ip || "Unknown",
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // +7 днів
        },
      });

      res.cookie("refreshToken", refreshToken, cookieOptions);

      res.json({ accessToken });
    } catch (error) {
      console.error("login error:", error);
      res.status(500).json({ message: "Помилка авторизації" });
    }
  },

  async refresh(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.cookies;

      if (!refreshToken) {
        res.status(401).json({ message: "Немає refresh токена" });
        return;
      }

      const session = await prisma.session.findUnique({
        where: { refreshToken },
        include: { user: true },
      });

      if (!session || session.expiresAt < new Date()) {
        res.status(401).json({ message: "Сесія недійсна або прострочена" });
        return;
      }

      jwt.verify(
        refreshToken,
        REFRESH_SECRET,
        async (err: any, decoded: any) => {
          if (err) {
            res.status(403).json({ message: "Недійсний токен" });
            return;
          }

          const newAccessToken = jwt.sign(
            { userId: session.user.id, username: session.user.username },
            ACCESS_SECRET,
            { expiresIn: "15m" },
          );
          const newRefreshToken = jwt.sign(
            { userId: session.user.id },
            REFRESH_SECRET,
            { expiresIn: "7d" },
          );

          await prisma.session.update({
            where: { id: session.id },
            data: {
              refreshToken: newRefreshToken,
              expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            },
          });

          res.cookie("refreshToken", newRefreshToken, cookieOptions);
          res.json({ accessToken: newAccessToken });
        },
      );
    } catch (error) {
      console.error("refresh error:", error);
      res.status(500).json({ message: "Помилка оновлення сесії" });
    }
  },

  async logout(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.cookies;

      if (refreshToken) {
        await prisma.session.deleteMany({
          where: { refreshToken },
        });
      }

      res.clearCookie("refreshToken", { ...cookieOptions, maxAge: 0 });
      res.status(200).json({ message: "Успішний вихід" });
    } catch (error) {
      console.error("logout error:", error);
      res.status(500).json({ message: "Помилка під час виходу" });
    }
  },
};
