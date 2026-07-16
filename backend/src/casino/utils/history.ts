export function mapHistoryRows(rows: any[]) {
  return rows.map((row) => {
    const gameData = row.game_data || {};
    return {
      id: row.id,
      game: row.game,
      betAmount: row.bet_amount,
      profit: row.profit,
      multiplier: row.multiplier,
      finalBalance: row.final_balance,
      createdAt: row.created_at,
      ...gameData,
      // Normalize crash point field: old format uses "result" (number), new uses "crashPoint"
      result_num: gameData.crashPoint ?? gameData.result,
      // Ensure result is always "win"/"loss" from DB, not overwritten by gameData
      result: row.result,
    };
  });
}
