export interface GameOutcome {
  result: 'win' | 'loss';
  multiplier: number;
  gameData: Record<string, any>;
}

export interface GameResult {
  game: string;
  result: 'win' | 'loss';
  profit: number;
  balance: number;
  multiplier: number;
  gameData: Record<string, any>;
}
