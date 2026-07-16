# Wheel Spin Casino Game - Implementation Plan

## Overview
Build a complete Wheel Spin casino game for the NetBet platform following existing patterns.

## Files to Create/Modify

### Backend
1. **Create** `Z:\netbetin\backend\src\controllers\wheelController.ts`
   - Wheel segment definitions for low/medium/high risk
   - `spinWheel` endpoint (POST /api/casino/wheel)
   - `getWheelHistory` endpoint (GET /api/casino/wheel/history)
   - `getWheelSegments` endpoint (GET /api/casino/wheel/segments)
   - Uses shared `processBet` from casinoService

2. **Modify** `Z:\netbetin\backend\src\routes\casinoRoutes.ts`
   - Import wheel controller functions
   - Add routes for wheel game

### Frontend
3. **Create** `Z:\netbetin\frontend\src\components\games\WheelGame.tsx`
   - SVG-based spinning wheel with colored segments
   - Risk level selector (Low/Medium/High)
   - Spin animation with CSS transforms
   - Result display with multiplier
   - History panel
   - How to play section
   - Green theme (#0a1f17 background, #00d46a accent)

4. **Modify** `Z:\netbetin\frontend\src\app\(player)\casino\[game]\page.tsx`
   - Import WheelGame component
   - Add wheel case to game router

## Technical Details

### Backend Implementation
- Follow exact pattern from `diceController.ts`
- Use `processBet` for bet validation and balance handling
- Return `GameOutcome` with segment data in `gameData`
- House edge: 1% (embedded in multiplier calculations)

### Frontend Implementation
- SVG wheel with segments colored by multiplier
- CSS animation: rotate with cubic-bezier easing for deceleration
- Pointer/arrow at top indicating winning segment
- Risk selector buttons with active state
- Balance display in header
- History sidebar with recent plays

### Wheel Segments
- **Low Risk**: 8 segments (3×1.2x, 2×1.5x, 1×2x, 1×3x, 1×5x)
- **Medium Risk**: 8 segments (2×1.2x, 2×1.5x, 1×2x, 1×3x, 1×5x, 1×10x)
- **High Risk**: 10 segments (1×1.2x, 1×1.5x, 2×2x, 2×3x, 1×5x, 1×10x, 1×20x, 1×50x)

## Verification
1. Backend: Test endpoints with curl/Postman
2. Frontend: Visual verification of wheel spinning
3. Integration: Full bet flow with balance updates
4. History: Verify game history saves correctly