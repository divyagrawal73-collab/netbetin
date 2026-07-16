import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt';
import { getPlayerTokenVersion } from '../models/Player';
import { getAdminTokenVersion } from '../models/Admin';

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyToken(token);

    // Verify token_version hasn't been invalidated by password change
    let currentVersion: number | null;
    if (decoded.role === 'admin') {
      currentVersion = await getAdminTokenVersion(decoded.id);
    } else {
      currentVersion = await getPlayerTokenVersion(decoded.id);
    }

    if (currentVersion === null || currentVersion !== decoded.tokenVersion) {
      res.status(401).json({ success: false, message: 'Token invalidated. Please log in again.' });
      return;
    }

    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
  }
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.user?.role !== 'admin') {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  next();
};

export const requirePlayer = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.user?.role !== 'player') {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  next();
};
