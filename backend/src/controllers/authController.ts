import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { getAdminByUsername, updateAdminPassword } from '../models/Admin';
import { getPlayerByUsername, updatePlayerPassword, getPlayerById } from '../models/Player';
import { signToken } from '../utils/jwt';
import { AuthRequest } from '../middleware/auth';
import { checkAccountLockout, recordFailedLogin, clearFailedLogins, validatePasswordStrength, validateUsername } from '../middleware/security';

const INVALID_CREDENTIALS = 'Invalid username or password.';

// POST /api/admin/login
export const adminLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ success: false, message: 'Username and password are required.' });
      return;
    }

    const lockKey = `admin:${username}`;
    const lockStatus = checkAccountLockout(lockKey);
    if (lockStatus.locked) {
      const minutes = Math.ceil(lockStatus.remainingMs / 60000);
      res.status(429).json({ success: false, message: `Account locked. Try again in ${minutes} minute(s).` });
      return;
    }

    const admin = await getAdminByUsername(username);
    if (!admin || !admin.password) {
      recordFailedLogin(lockKey);
      res.status(401).json({ success: false, message: INVALID_CREDENTIALS });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, admin.password);
    if (!passwordMatch) {
      recordFailedLogin(lockKey);
      res.status(401).json({ success: false, message: INVALID_CREDENTIALS });
      return;
    }

    clearFailedLogins(lockKey);

    const token = signToken({ id: admin.id, username: admin.username, role: 'admin', tokenVersion: admin.token_version });

    res.json({
      success: true,
      token,
      user: { id: admin.id, username: admin.username, role: 'admin' },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// POST /api/player/login
export const playerLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ success: false, message: 'Username and password are required.' });
      return;
    }

    const lockKey = `player:${username}`;
    const lockStatus = checkAccountLockout(lockKey);
    if (lockStatus.locked) {
      const minutes = Math.ceil(lockStatus.remainingMs / 60000);
      res.status(429).json({ success: false, message: `Account locked. Try again in ${minutes} minute(s).` });
      return;
    }

    const player = await getPlayerByUsername(username);
    if (!player || !player.password) {
      recordFailedLogin(lockKey);
      res.status(401).json({ success: false, message: INVALID_CREDENTIALS });
      return;
    }

    if (!player.is_active) {
      res.status(401).json({ success: false, message: 'Your account has been disabled.' });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, player.password);
    if (!passwordMatch) {
      recordFailedLogin(lockKey);
      res.status(401).json({ success: false, message: INVALID_CREDENTIALS });
      return;
    }

    clearFailedLogins(lockKey);

    const token = signToken({ id: player.id, username: player.username, role: 'player', tokenVersion: player.token_version });

    res.json({
      success: true,
      token,
      user: {
        id: player.id,
        player_code: player.player_code,
        username: player.username,
        role: 'player',
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/me
export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;

    if (user.role === 'admin') {
      const admin = await getAdminByUsername(user.username);
      if (!admin) {
        res.status(404).json({ success: false, message: 'User not found.' });
        return;
      }
      res.json({
        success: true,
        user: { id: admin.id, username: admin.username, role: 'admin' },
      });
    } else {
      const player = await getPlayerById(user.id);
      if (!player) {
        res.status(404).json({ success: false, message: 'User not found.' });
        return;
      }
      res.json({
        success: true,
        user: {
          id: player.id,
          player_code: player.player_code,
          username: player.username,
          role: 'player',
        },
      });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// POST /api/change-password
export const changePassword = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const user = req.user!;

    if (!currentPassword || !newPassword || !confirmPassword) {
      res.status(400).json({ success: false, message: 'All fields are required.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      res.status(400).json({ success: false, message: 'New passwords do not match.' });
      return;
    }

    // Enforce strong password
    const passwordCheck = validatePasswordStrength(newPassword);
    if (!passwordCheck.valid) {
      res.status(400).json({ success: false, message: passwordCheck.message });
      return;
    }

    // Prevent reusing current password
    if (currentPassword === newPassword) {
      res.status(400).json({ success: false, message: 'New password must be different from current password.' });
      return;
    }

    if (user.role === 'admin') {
      const admin = await getAdminByUsername(user.username);
      if (!admin || !admin.password) {
        res.status(404).json({ success: false, message: 'User not found.' });
        return;
      }
      const passwordMatch = await bcrypt.compare(currentPassword, admin.password);
      if (!passwordMatch) {
        res.status(401).json({ success: false, message: 'Current password is incorrect.' });
        return;
      }
      await updateAdminPassword(admin.id, newPassword);
    } else {
      const player = await getPlayerByUsername(user.username);
      if (!player || !player.password) {
        res.status(404).json({ success: false, message: 'User not found.' });
        return;
      }
      const passwordMatch = await bcrypt.compare(currentPassword, player.password);
      if (!passwordMatch) {
        res.status(401).json({ success: false, message: 'Current password is incorrect.' });
        return;
      }
      await updatePlayerPassword(player.id, newPassword);
    }

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
