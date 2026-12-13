import type { Request, Response } from 'express';
import { authService } from '../services/authService';

export const authController = {
  async register(req: Request, res: Response) {
    res.status(201).json({ data: await authService.register(req.body) });
  },
  async login(req: Request, res: Response) {
    res.json({ data: await authService.login(req.body) });
  },
  async me(req: Request, res: Response) {
    res.json({ data: await authService.me(req.user!.id) });
  },
};
