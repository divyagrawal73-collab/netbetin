import { Router } from 'express';
import { playDice, getDiceHistory } from '../controllers/diceController';
import { playLimbo, getLimboHistory } from '../controllers/limboController';
import { startGame, revealTile, cashOut, getMinesHistory, getGameState } from '../controllers/minesController';
import { startGame as startCrash, cashOut as cashOutCrash, getGameState as getCrashState, getCrashHistory } from '../controllers/crashController';
import { dropBall, getMultipliers, getPlinkoHistory } from '../controllers/plinkoController';
import { startHiLo, makeGuess, cashOutHiLo, getHiLoState, getHiLoHistory } from '../controllers/hiloController';
import { playKeno, getKenoHistory } from '../controllers/kenoController';
import { spinWheel, getWheelHistory, getWheelSegments } from '../controllers/wheelController';
import { authenticate, requirePlayer } from '../middleware/auth';

const router = Router();

router.use(authenticate, requirePlayer);

router.post('/dice', playDice);
router.get('/dice/history', getDiceHistory);

router.post('/limbo', playLimbo);
router.get('/limbo/history', getLimboHistory);

router.post('/mines/start', startGame);
router.post('/mines/reveal', revealTile);
router.post('/mines/cashout', cashOut);
router.get('/mines/history', getMinesHistory);
router.get('/mines/state', getGameState);

router.post('/crash/start', startCrash);
router.post('/crash/cashout', cashOutCrash);
router.get('/crash/state', getCrashState);
router.get('/crash/history', getCrashHistory);

router.post('/plinko/drop', dropBall);
router.get('/plinko/multipliers', getMultipliers);
router.get('/plinko/history', getPlinkoHistory);

router.post('/hilo/start', startHiLo);
router.post('/hilo/guess', makeGuess);
router.post('/hilo/cashout', cashOutHiLo);
router.get('/hilo/state', getHiLoState);
router.get('/hilo/history', getHiLoHistory);

router.post('/keno', playKeno);
router.get('/keno/history', getKenoHistory);

router.post('/wheel', spinWheel);
router.get('/wheel/history', getWheelHistory);
router.get('/wheel/segments', getWheelSegments);

export default router;
