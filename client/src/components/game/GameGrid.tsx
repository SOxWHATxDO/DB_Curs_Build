import type { GameCard as GameCardType } from '../../api/types';
import { GameCard } from './GameCard';

export function GameGrid({ games }: { games: GameCardType[] }) {
  return (
    <div className="game-grid">
      {games.map((game) => (
        <GameCard key={game.id} game={game} />
      ))}
    </div>
  );
}
