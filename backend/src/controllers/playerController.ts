import { Request, Response } from 'express';
import {
  getAllPlayers,
  getPlayerById,
  createPlayer as dbCreatePlayer,
  updatePlayerUsername,
  setPlayerStatus,
  deletePlayer as dbDeletePlayer,
  searchPlayersByUsername,
  getPlayerByUsername,
  deductBalance,
  addBalance,
} from '../models/Player';
import { validatePasswordStrength } from '../middleware/security';

export const listPlayers = async (req: Request, res: Response): Promise<void> => {
  try {
    const search = req.query.search as string;
    let players;
    if (search) {
      players = await searchPlayersByUsername(search);
    } else {
      players = await getAllPlayers();
    }
    
    // Remove passwords from the response
    const sanitizedPlayers = players.map(({ password, ...rest }) => rest);
    
    res.json({ success: true, data: sanitizedPlayers });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const getPlayer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ success: false, message: 'Invalid player ID.' });
      return;
    }

    const player = await getPlayerById(id);
    if (!player) {
      res.status(404).json({ success: false, message: 'Player not found.' });
      return;
    }

    const { password, ...sanitizedPlayer } = player;
    res.json({ success: true, data: sanitizedPlayer });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const createPlayer = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ success: false, message: 'Username and password are required.' });
      return;
    }

    if (username.length < 3 || username.length > 30) {
      res.status(400).json({ success: false, message: 'Username must be between 3 and 30 characters.' });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
      return;
    }

    const passwordError = validatePasswordStrength(password);
    if (!passwordError.valid) {
      res.status(400).json({ success: false, message: passwordError.message });
      return;
    }

    const existingPlayer = await getPlayerByUsername(username);
    if (existingPlayer) {
      res.status(400).json({ success: false, message: 'Username already exists.' });
      return;
    }

    await dbCreatePlayer(username, password);

    res.status(201).json({ success: true, message: 'Player created successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const editPlayer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ success: false, message: 'Invalid player ID.' });
      return;
    }

    const { username } = req.body;
    if (!username) {
      res.status(400).json({ success: false, message: 'Username is required.' });
      return;
    }

    if (username.length < 3 || username.length > 30) {
      res.status(400).json({ success: false, message: 'Username must be between 3 and 30 characters.' });
      return;
    }

    const existingPlayer = await getPlayerByUsername(username);
    if (existingPlayer && existingPlayer.id !== id) {
      res.status(400).json({ success: false, message: 'Username already exists.' });
      return;
    }

    await updatePlayerUsername(id, username);

    res.json({ success: true, message: 'Player updated successfully.' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Player not found') {
        res.status(404).json({ success: false, message: 'Player not found.' });
        return;
    }
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const togglePlayerStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ success: false, message: 'Invalid player ID.' });
      return;
    }

    const { status } = req.body;
    if (status !== 'Active' && status !== 'Inactive') {
        res.status(400).json({ success: false, message: 'Status must be Active or Inactive.' });
        return;
    }
    const isActive = status === 'Active';

    await setPlayerStatus(id, isActive);

    res.json({ success: true, message: 'Player status updated.' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Player not found') {
        res.status(404).json({ success: false, message: 'Player not found.' });
        return;
    }
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const deletePlayer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ success: false, message: 'Invalid player ID.' });
      return;
    }

    await dbDeletePlayer(id);

    res.json({ success: true, message: 'Player deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const updateBalance = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ success: false, message: 'Invalid player ID.' });
      return;
    }

    // Accept both 'action' and 'type' field names
    const action = req.body.action || req.body.type;
    const { amount } = req.body;

    if (action !== 'add' && action !== 'remove') {
      res.status(400).json({ success: false, message: 'Action must be add or remove.' });
      return;
    }

    if (typeof amount !== 'number' || amount <= 0 || !Number.isInteger(amount)) {
      res.status(400).json({ success: false, message: 'Amount must be a positive integer.' });
      return;
    }

    let updatedPlayer;
    if (action === 'add') {
      updatedPlayer = await addBalance(id, amount);
    } else {
      updatedPlayer = await deductBalance(id, amount);
    }

    if (!updatedPlayer) {
      res.status(400).json({ success: false, message: 'Player not found or insufficient balance.' });
      return;
    }

    res.json({ 
      success: true, 
      message: 'Balance updated successfully.',
      data: { balance: updatedPlayer.balance }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
