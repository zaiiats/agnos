import type { Request, Response } from "express";
import prisma from '../prisma';

export interface AuthRequest extends Request {
  userId?: string;
}

export const vaultController = {
  
  async getVault(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId;

      if (!userId) {
        res.status(401).json({ message: 'Неавторизований доступ' });
        return;
      }

      const vault = await prisma.vault.findUnique({
        where: { userId }
      });

      if (!vault) {
        res.status(404).json({ message: 'Сховище не знайдено' });
        return;
      }

      res.json({
        encryptedVaultKey: vault.encryptedVaultKey,
        vaultKeyIv: vault.vaultKeyIv,
        encryptedData: vault.encryptedData,
        dataIv: vault.dataIv
      });
    } catch (error) {
      console.error('getVault error:', error);
      res.status(500).json({ message: 'Помилка отримання сховища' });
    }
  },

  async updateVault(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId;
      const { encryptedData, dataIv } = req.body;

      if (!userId) {
        res.status(401).json({ message: 'Неавторизований доступ' });
        return;
      }

      if (!encryptedData || !dataIv) {
        res.status(400).json({ message: 'Відсутні зашифровані дані або вектор ініціалізації' });
        return;
      }

      await prisma.vault.update({
        where: { userId },
        data: {
          encryptedData,
          dataIv
        }
      });

      res.status(200).json({ message: 'Сховище успішно оновлено' });
    } catch (error) {
      console.error('updateVault error:', error);
      res.status(500).json({ message: 'Помилка збереження сховища' });
    }
  }
};