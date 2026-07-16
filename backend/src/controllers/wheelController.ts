import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { processBet } from '../casino/services/casinoService';

interface WheelSegment {
  multiplier: number;
  color: string;
  label: string;
}

const RISK_SEGMENTS: Record<string, WheelSegment[]> = {
  low: [
    { multiplier: 0.6, color: '#ef4444', label: '0.6x' },
    { multiplier: 0.7, color: '#ef4444', label: '0.7x' },
    { multiplier: 0.8, color: '#f97316', label: '0.8x' },
    { multiplier: 1.0, color: '#eab308', label: '1x' },
    { multiplier: 1.2, color: '#22c55e', label: '1.2x' },
    { multiplier: 1.5, color: '#3b82f6', label: '1.5x' },
    { multiplier: 1.62, color: '#a855f7', label: '1.62x' },
    { multiplier: 0.5, color: '#ef4444', label: '0.5x' },
  ],
  medium: [
    { multiplier: 0.3, color: '#ef4444', label: '0.3x' },
    { multiplier: 0.5, color: '#ef4444', label: '0.5x' },
    { multiplier: 0.8, color: '#f97316', label: '0.8x' },
    { multiplier: 1.2, color: '#eab308', label: '1.2x' },
    { multiplier: 1.5, color: '#22c55e', label: '1.5x' },
    { multiplier: 2.0, color: '#3b82f6', label: '2x' },
    { multiplier: 3.0, color: '#a855f7', label: '3x' },
    { multiplier: 0.4, color: '#ef4444', label: '0.4x' },
  ],
  high: [
    { multiplier: 0.2, color: '#ef4444', label: '0.2x' },
    { multiplier: 0.3, color: '#ef4444', label: '0.3x' },
    { multiplier: 0.5, color: '#f97316', label: '0.5x' },
    { multiplier: 1.0, color: '#eab308', label: '1x' },
    { multiplier: 1.5, color: '#22c55e', label: '1.5x' },
    { multiplier: 3.0, color: '#3b82f6', label: '3x' },
    { multiplier: 5.0, color: '#a855f7', label: '5x' },
    { multiplier: 10.0, color: '#ec4899', label: '10x' },
    { multiplier: 0.15, color: '#ef4444', label: '0.15x' },
    { multiplier: 0.25, color: '#ef4444', label: '0.25x' },
  ],
};

export const spinWheel = async (req: AuthRequest, res: Response): Promise<void> => {
  const { risk } = req.body;

  if (!risk || !['low', 'medium', 'high'].includes(risk)) {
    res.status(400).json({ success: false, message: 'Risk must be low, medium, or high.' });
    return;
  }

  const segments = RISK_SEGMENTS[risk];

  await processBet(req, res, 'wheel', () => {
    const idx = Math.floor(Math.random() * segments.length);
    const segment = segments[idx];

    return {
      result: 'win',
      multiplier: segment.multiplier,
      gameData: {
        risk,
        segmentIndex: idx,
        multiplier: segment.multiplier,
        color: segment.color,
        label: segment.label,
        totalSegments: segments.length,
        segments: segments.map(s => ({ multiplier: s.multiplier, color: s.color, label: s.label })),
      },
    };
  });
};

export const getWheelHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { getPlayerGameHistory } = require('../models/CasinoHistory');
    const { mapHistoryRows } = require('../casino/utils/history');
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'wheel', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const getWheelSegments = async (req: AuthRequest, res: Response): Promise<void> => {
  res.json({ success: true, data: RISK_SEGMENTS });
};
