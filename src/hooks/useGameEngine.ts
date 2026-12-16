import { useEffect, useState } from 'react';
import { getGameEngine, type GameEngine } from '../game/core/GameEngine';
import type { GameStateSnapshot } from '../game/core/GameState';

export function useGameEngine(): { engine: GameEngine; state: GameStateSnapshot } {
  const engine = getGameEngine();
  const [state, setState] = useState<GameStateSnapshot>(() => engine.getSnapshot());

  useEffect(() => {
    const unsubscribe = engine.subscribe((next) => {
      setState(next);
    });
    void engine.initialize();
    return unsubscribe;
  }, [engine]);

  return { engine, state };
}
