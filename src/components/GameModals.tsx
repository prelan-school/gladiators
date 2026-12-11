import type { GameState, PromotionPieceType } from '../chess/engine';
import { getPieceDisplayName, getPieceWeapon, getWeaponDisplayName } from '../chess/engine';
import { PieceGlyphSvg, WeaponGlyphSvg } from './ChessIcons';

export function PromotionModal({
  color,
  onSelect,
}: {
  color: 'w' | 'b';
  onSelect: (piece: PromotionPieceType) => void;
}) {
  const options: PromotionPieceType[] = ['q', 'r', 'b', 'n'];
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="bg-[#14181f] border border-[#c8a055]/45 rounded-lg p-6 max-w-sm w-full shadow-2xl">
        <h2 className="font-display text-xl font-semibold text-[#ede6d8] mb-1">
          Promote Warrior
        </h2>
        <p className="text-xs text-[#9ba5b4] mb-5">
          Choose the champion rank for this pawn.
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          {options.map((p) => {
            const weapon = getPieceWeapon(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => onSelect(p)}
                className="flex items-center gap-3 p-3 rounded-md bg-[#1b212a] hover:bg-[#252d39] border border-white/10 hover:border-[#c8a055]/60 text-left transition-colors cursor-pointer"
              >
                <PieceGlyphSvg type={p} color={color} className="w-7 h-7 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#ede6d8]">
                    {getPieceDisplayName(p)}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-[#9ba5b4] mt-0.5">
                    <WeaponGlyphSvg weapon={weapon} className="w-3 h-3" />
                    <span>{getWeaponDisplayName(weapon)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function PauseModal({
  onResume,
  onRestart,
  onTitle,
}: {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="bg-[#14181f] border border-[#a8987e]/35 rounded-lg p-7 max-w-xs w-full shadow-2xl">
        <h2 className="font-display text-2xl font-semibold text-[#ede6d8] mb-2">
          Match Paused
        </h2>
        <p className="text-xs text-[#9ba5b4] mb-6">
          Arena clock and controls are suspended.
        </p>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-md bg-[#c8a055] hover:bg-[#d8b166] text-[#121519] text-sm font-semibold transition-colors cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-md bg-[#1d232c] hover:bg-[#272f3b] border border-white/10 text-[#ede6d8] text-sm font-medium transition-colors cursor-pointer"
          >
            Restart Match
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 px-4 rounded-md bg-transparent hover:bg-white/5 border border-white/10 text-[#9ba5b4] hover:text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  gameState,
  onPlayAgain,
  onTitle,
}: {
  gameState: GameState;
  onPlayAgain: () => void;
  onTitle: () => void;
}) {
  let heading = 'Draw';
  let subtitle = 'The arena duel ended without a victor.';

  if (gameState.status === 'checkmate') {
    heading = gameState.winner === 'w' ? 'White Ivory Victorious' : 'Black Obsidian Victorious';
    subtitle = 'Checkmate delivered across the arena.';
  } else if (gameState.status === 'stalemate') {
    heading = 'Stalemate';
    subtitle = 'No legal moves remain.';
  } else if (gameState.status === 'draw_repetition') {
    heading = 'Draw by Repetition';
    subtitle = 'Threefold position repetition reached.';
  } else if (gameState.status === 'draw_fifty') {
    heading = 'Fifty-Move Draw';
    subtitle = 'Fifty moves elapsed without capture or pawn advance.';
  } else if (gameState.status === 'draw_insufficient') {
    heading = 'Insufficient Material';
    subtitle = 'Neither legion holds checkmating force.';
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-[#14181f] border border-[#c8a055]/45 rounded-lg p-7 max-w-sm w-full shadow-2xl">
        <h2 className="font-display text-2xl font-semibold text-[#ede6d8] mb-1">
          {heading}
        </h2>
        <p className="text-xs text-[#9ba5b4] mb-6">{subtitle}</p>

        <div className="grid grid-cols-3 gap-3 py-3.5 px-3 rounded-md bg-[#0e1116] border border-white/10 mb-6 text-center">
          <div>
            <div className="text-[11px] text-[#8c95a3]">Moves</div>
            <div className="text-lg font-semibold text-[#ede6d8] font-mono-tabular">
              {gameState.fullMoveNumber}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8c95a3]">White Captures</div>
            <div className="text-lg font-semibold text-[#ede6d8] font-mono-tabular">
              {gameState.capturedByWhite.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8c95a3]">Black Captures</div>
            <div className="text-lg font-semibold text-[#ede6d8] font-mono-tabular">
              {gameState.capturedByBlack.length}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full py-2.5 px-4 rounded-md bg-[#c8a055] hover:bg-[#d8b166] text-[#121519] text-sm font-semibold transition-colors cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 px-4 rounded-md bg-transparent hover:bg-white/5 border border-white/10 text-[#b9b4aa] hover:text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
