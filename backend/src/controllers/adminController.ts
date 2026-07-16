import { Request, Response } from 'express';
import { getDashboardStats } from '../models/Player';

export const getDashboard = async (req: Request, res: Response): Promise<void> => {
  try {
    const stats = await getDashboardStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
