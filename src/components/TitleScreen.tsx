import type { AIDifficulty, Color } from '../chess/engine';
import { ArenaCrestSvg } from './ChessIcons';

export type GameMode = 'ai' | 'local';

interface TitleScreenProps {
  mode: GameMode;
  difficulty: AIDifficulty;
  playerColor: Color;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (diff: AIDifficulty) => void;
  onColorChange: (color: Color) => void;
  onStart: () => void;
}

export function TitleScreen({
  mode,
  difficulty,
  playerColor,
  onModeChange,
  onDifficultyChange,
  onColorChange,
  onStart,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none">
      {/* Left-third atmospheric scrim panel over live 3D arena tour */}
      <div className="my-auto max-w-md bg-[#13171d]/90 border border-[#a8987e]/25 rounded-lg p-7 md:p-8 shadow-2xl pointer-events-auto">
        <div className="flex items-center gap-4 mb-6">
          <ArenaCrestSvg className="w-12 h-12 shrink-0" />
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-wide text-[#ede6d8]">
              Ferrum &amp; Fog
            </h1>
            <p className="text-xs tracking-wider text-[#9ba5b4] mt-1">
              Gladiator Arena Chess
            </p>
          </div>
        </div>

        <p className="text-sm text-[#b9b4aa] leading-relaxed mb-6">
          Command carved stone warriors across a sunken amphitheater floor. Move pieces to march across the tiles and shatter rivals with blades, war hammers, and lightning.
        </p>

        {/* Match Mode */}
        <div className="space-y-4 mb-7">
          <div>
            <span className="block text-xs font-medium text-[#9ba5b4] mb-2">
              Match Format
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#0e1116] rounded-md border border-white/10">
              <button
                type="button"
                onClick={() => onModeChange('ai')}
                className={`py-2 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'ai'
                    ? 'bg-[#c8a055] text-[#121519]'
                    : 'text-[#b9b4aa] hover:text-white'
                }`}
              >
                Vs Arena AI
              </button>
              <button
                type="button"
                onClick={() => onModeChange('local')}
                className={`py-2 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'local'
                    ? 'bg-[#c8a055] text-[#121519]'
                    : 'text-[#b9b4aa] hover:text-white'
                }`}
              >
                2-Player Local
              </button>
            </div>
          </div>

          {mode === 'ai' && (
            <>
              <div>
                <span className="block text-xs font-medium text-[#9ba5b4] mb-2">
                  Opponent Skill
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0e1116] rounded-md border border-white/10">
                  {(
                    [
                      ['novice', 'Novice'],
                      ['tactician', 'Tactician'],
                      ['champion', 'Champion'],
                    ] as [AIDifficulty, string][]
                  ).map(([d, label]) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onDifficultyChange(d)}
                      className={`py-2 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        difficulty === d
                          ? 'bg-[#2a313d] text-[#ede6d8] border border-[#c8a055]/60'
                          : 'text-[#8c95a3] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#9ba5b4] mb-2">
                  Your Legion
                </span>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#0e1116] rounded-md border border-white/10">
                  <button
                    type="button"
                    onClick={() => onColorChange('w')}
                    className={`py-2 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      playerColor === 'w'
                        ? 'bg-[#e6decb] text-[#121519]'
                        : 'text-[#8c95a3] hover:text-white'
                    }`}
                  >
                    White Ivory
                  </button>
                  <button
                    type="button"
                    onClick={() => onColorChange('b')}
                    className={`py-2 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      playerColor === 'b'
                        ? 'bg-[#2d333d] text-[#ede6d8] border border-[#7fa8c4]/50'
                        : 'text-[#8c95a3] hover:text-white'
                    }`}
                  >
                    Black Obsidian
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="w-full py-3 px-5 rounded-md bg-[#c8a055] hover:bg-[#d8b166] text-[#121519] font-semibold text-sm tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6decb]"
        >
          Start Match
        </button>
      </div>

      {/* Bottom flat control hint */}
      <div className="inline-block self-start px-3 py-1 rounded bg-[#13171d]/80 text-xs text-[#dfd8cb] tracking-wide">
        Click Tile to Select · Drag to Orbit · Scroll to Zoom · Enter to Start
      </div>
    </div>
  );
}
