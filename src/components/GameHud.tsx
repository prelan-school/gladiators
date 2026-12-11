import { ChevronDown, ChevronUp, Pause, RotateCcw, Undo2, Volume2, VolumeX } from 'lucide-react';
import {
  getPieceDisplayName,
  getPieceWeapon,
  getWeaponDisplayName,
  isGameCritical,
  squareToAlgebraic,
  type GameState,
  type Piece,
  type SquareCoord,
} from '../chess/engine';
import type { CameraPreset } from '../engine/sceneController';
import { PieceGlyphSvg, WeaponGlyphSvg } from './ChessIcons';

interface GameHudProps {
  gameState: GameState;
  selectedSquare: SquareCoord | null;
  isAnimating: boolean;
  isAiThinking: boolean;
  muted: boolean;
  dockOpen: boolean;
  cameraPreset: CameraPreset;
  canUndo: boolean;
  onToggleMute: () => void;
  onUndo: () => void;
  onPause: () => void;
  onRestart: () => void;
  onToggleDock: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
}

function CapturedStrip({ pieces, color }: { pieces: Piece[]; color: 'w' | 'b' }) {
  if (pieces.length === 0) return null;
  return (
    <div className="flex items-center gap-1">
      {pieces.map((p, idx) => (
        <PieceGlyphSvg key={`${p.id}_${idx}`} type={p.type} color={color} className="w-3.5 h-3.5" />
      ))}
    </div>
  );
}

export function GameHud({
  gameState,
  selectedSquare,
  isAnimating,
  isAiThinking,
  muted,
  dockOpen,
  cameraPreset,
  canUndo,
  onToggleMute,
  onUndo,
  onPause,
  onRestart,
  onToggleDock,
  onCameraPreset,
}: GameHudProps) {
  const selectedPiece = selectedSquare
    ? gameState.board[selectedSquare.row]?.[selectedSquare.col]
    : null;
  const selectedWeapon = selectedPiece ? getPieceWeapon(selectedPiece.type) : null;

  // Group move history into move pairs
  const movePairs: { num: number; white?: string; black?: string }[] = [];
  for (let i = 0; i < gameState.history.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      white: gameState.history[i]?.san,
      black: gameState.history[i + 1]?.san,
    });
  }

  const turnLabel = gameState.turn === 'w' ? 'White to Move' : 'Black to Move';
  const critical = isGameCritical(gameState);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Compact Match Readout */}
        <div
          className={`bg-[#13171d]/90 border rounded-md px-4 py-2.5 pointer-events-auto shadow-lg max-w-xs sm:max-w-md transition-colors ${
            critical ? 'border-[#e54842]/75' : 'border-[#a8987e]/25'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`w-3 h-3 rounded-sm border shrink-0 ${
                gameState.turn === 'w'
                  ? 'bg-[#e6decb] border-[#c8a055]'
                  : 'bg-[#262b33] border-[#7fa8c4]'
              }`}
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-[#ede6d8] whitespace-nowrap">
              {turnLabel}
            </span>
            <span className="text-xs text-[#9ba5b4] font-mono-tabular whitespace-nowrap">
              Move {gameState.fullMoveNumber}
            </span>
            {gameState.status === 'check' && (
              <span className="text-xs font-semibold text-[#ef685b] whitespace-nowrap">
                Check
              </span>
            )}
            {isAiThinking && !isAnimating && (
              <span className="text-xs text-[#9ba5b4] whitespace-nowrap">
                Thinking
              </span>
            )}
          </div>

          {selectedPiece && selectedSquare && selectedWeapon && (
            <div className="flex items-center gap-2 mt-1.5 pt-1.5 border-t border-white/10 text-xs text-[#b9b4aa]">
              <PieceGlyphSvg type={selectedPiece.type} color={selectedPiece.color} className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {getPieceDisplayName(selectedPiece.type)} at {squareToAlgebraic(selectedSquare).toUpperCase()}
              </span>
              <span aria-hidden="true">·</span>
              <WeaponGlyphSvg weapon={selectedWeapon} className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{getWeaponDisplayName(selectedWeapon)}</span>
            </div>
          )}

          {(gameState.capturedByWhite.length > 0 || gameState.capturedByBlack.length > 0) && (
            <div className="flex items-center gap-3 mt-1.5 pt-1.5 border-t border-white/10">
              <CapturedStrip pieces={gameState.capturedByWhite} color="b" />
              <CapturedStrip pieces={gameState.capturedByBlack} color="w" />
            </div>
          )}
        </div>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute (M)' : 'Mute (M)'}
            className="w-10 h-10 flex items-center justify-center rounded-md bg-[#13171d]/90 border border-[#a8987e]/25 text-[#d9d2c5] hover:border-[#c8a055] hover:text-white transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            disabled={!canUndo || isAnimating}
            onClick={(e) => {
              e.currentTarget.blur();
              onUndo();
            }}
            aria-label="Undo last move"
            title="Undo (U)"
            className="w-10 h-10 flex items-center justify-center rounded-md bg-[#13171d]/90 border border-[#a8987e]/25 text-[#d9d2c5] hover:border-[#c8a055] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            title="Pause (P)"
            className="w-10 h-10 flex items-center justify-center rounded-md bg-[#13171d]/90 border border-[#a8987e]/25 text-[#d9d2c5] hover:border-[#c8a055] hover:text-white transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (Zero Center Occlusion) */}
      <div className="flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[#13171d]/90 border border-b-0 border-[#a8987e]/25 text-[11px] font-medium text-[#b9b4aa] hover:text-white transition-colors cursor-pointer"
          aria-expanded={dockOpen}
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-4xl bg-[#13171d]/92 border border-[#a8987e]/25 rounded-md px-4 py-2.5 shadow-xl flex flex-wrap items-center justify-between gap-3">
            {/* Camera View Presets */}
            <div className="flex items-center gap-1 p-0.5 bg-[#0e1116] rounded border border-white/10">
              {(
                [
                  ['arena', 'Arena'],
                  ['white', 'White'],
                  ['black', 'Black'],
                  ['overhead', 'Tactics'],
                ] as [CameraPreset, string][]
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onCameraPreset(preset)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    cameraPreset === preset
                      ? 'bg-[#c8a055] text-[#121519]'
                      : 'text-[#9ba5b4] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Compact Move History Strip */}
            <div className="flex-1 min-w-[180px] max-w-md overflow-x-auto arena-scroll flex items-center gap-2 text-xs font-mono-tabular text-[#b9b4aa] py-0.5">
              {movePairs.length === 0 ? (
                <span className="text-[#788291]">Select a white warrior to begin</span>
              ) : (
                movePairs.map((pair) => (
                  <span key={pair.num} className="whitespace-nowrap">
                    <span className="text-[#788291]">{pair.num}.</span>{' '}
                    <span className="text-[#ede6d8]">{pair.white}</span>
                    {pair.black ? ` ${pair.black}` : ''}
                  </span>
                ))
              )}
            </div>

            {/* New Match Action */}
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1d232c] hover:bg-[#272f3b] border border-white/10 text-xs font-medium text-[#ede6d8] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
