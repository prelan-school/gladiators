import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createInitialGameState,
  findKingSquare,
  getLegalMovesForSquare,
  isGameCritical,
  makeMove,
  selectAIMove,
  type AIDifficulty,
  type ChessMove,
  type Color,
  type GameState,
  type PromotionPieceType,
  type SquareCoord,
} from './chess/engine';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal, PromotionModal } from './components/GameModals';
import { TitleScreen, type GameMode } from './components/TitleScreen';
import { arenaAudio } from './engine/audio';
import {
  ArenaSceneController,
  type CameraPreset,
  type SceneAppPhase,
} from './engine/sceneController';

interface PendingPromotion {
  from: SquareCoord;
  to: SquareCoord;
  color: Color;
}

function isTerminalStatus(status: GameState['status']): boolean {
  return (
    status === 'checkmate' ||
    status === 'stalemate' ||
    status === 'draw_repetition' ||
    status === 'draw_fifty' ||
    status === 'draw_insufficient'
  );
}

export default function App() {
  const initialAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [appPhase, setAppPhase] = useState<SceneAppPhase>(
    initialAutostart ? 'playing' : 'title'
  );
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('tactician');
  const [playerColor, setPlayerColor] = useState<Color>('w');

  const [gameState, setGameState] = useState<GameState>(() => createInitialGameState());
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<SquareCoord | null>(null);
  const [legalMoves, setLegalMoves] = useState<ChessMove[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('arena');

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ArenaSceneController | null>(null);
  const aiTimerRef = useRef<number | null>(null);

  // Refs for stable event callbacks inside WebGL scene
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const appPhaseRef = useRef(appPhase);
  appPhaseRef.current = appPhase;
  const selectedRef = useRef(selectedSquare);
  selectedRef.current = selectedSquare;
  const legalMovesRef = useRef(legalMoves);
  legalMovesRef.current = legalMoves;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const playerColorRef = useRef(playerColor);
  playerColorRef.current = playerColor;
  const isAnimatingRef = useRef(isAnimating);
  isAnimatingRef.current = isAnimating;

  // Mirror state to document.body.dataset.state for deterministic accessibility & automation
  useEffect(() => {
    document.body.dataset.state = appPhase;
  }, [appPhase]);

  const executeAnimatedMove = useCallback(
    (from: SquareCoord, to: SquareCoord, promotion?: PromotionPieceType) => {
      const current = gameStateRef.current;
      const result = makeMove(current, from, to, promotion);
      if (!result) return;

      const { nextState, move } = result;
      setUndoStack((prev) => [...prev, current]);
      setSelectedSquare(null);
      setLegalMoves([]);
      setIsAnimating(true);

      const ctrl = sceneRef.current;
      if (!ctrl) {
        setGameState(nextState);
        setIsAnimating(false);
        return;
      }

      ctrl.setHighlights(null, [], move, null);
      ctrl.animateChessMove(move, nextState, () => {
        setGameState(nextState);
        setIsAnimating(false);

        const checkSq = nextState.inCheckColor
          ? findKingSquare(nextState.board, nextState.inCheckColor)
          : null;
        ctrl.setHighlights(null, [], move, checkSq);

        if (isTerminalStatus(nextState.status)) {
          arenaAudio.playVictory();
          window.setTimeout(() => {
            setAppPhase('gameover');
          }, 420);
        } else if (nextState.status === 'check') {
          arenaAudio.playCheck();
        }
      });
    },
    []
  );

  const handleSquareClick = useCallback(
    (sq: SquareCoord) => {
      if (appPhaseRef.current !== 'playing' || isAnimatingRef.current) return;

      const state = gameStateRef.current;
      if (isTerminalStatus(state.status)) return;
      if (modeRef.current === 'ai' && state.turn !== playerColorRef.current) return;

      const currentSelected = selectedRef.current;
      const currentLegal = legalMovesRef.current;

      // Clicking a legal target square executes the move
      const targetMove = currentLegal.find(
        (m) => m.to.row === sq.row && m.to.col === sq.col
      );
      if (currentSelected && targetMove) {
        if (targetMove.promotion) {
          setPendingPromotion({
            from: currentSelected,
            to: sq,
            color: state.turn,
          });
          return;
        }
        executeAnimatedMove(currentSelected, sq);
        return;
      }

      // Clicking the same square deselects
      if (
        currentSelected &&
        currentSelected.row === sq.row &&
        currentSelected.col === sq.col
      ) {
        setSelectedSquare(null);
        setLegalMoves([]);
        return;
      }

      // Selecting own piece
      const clickedPiece = state.board[sq.row]?.[sq.col];
      if (clickedPiece && clickedPiece.color === state.turn) {
        const moves = getLegalMovesForSquare(state, sq);
        setSelectedSquare(sq);
        setLegalMoves(moves);
        arenaAudio.playSelect();
      } else {
        setSelectedSquare(null);
        setLegalMoves([]);
      }
    },
    [executeAnimatedMove]
  );

  // Mount Three.js WebGL scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const ctrl = new ArenaSceneController(mount, gameStateRef.current, handleSquareClick);
    sceneRef.current = ctrl;
    ctrl.setAppPhase(appPhaseRef.current);

    return () => {
      ctrl.dispose();
      sceneRef.current = null;
    };
  }, [handleSquareClick]);

  // Sync Three.js highlights & app phase
  useEffect(() => {
    const ctrl = sceneRef.current;
    if (!ctrl) return;
    ctrl.setAppPhase(appPhase);
  }, [appPhase]);

  useEffect(() => {
    const ctrl = sceneRef.current;
    if (!ctrl || isAnimating) return;
    const lastMove =
      gameState.history.length > 0
        ? gameState.history[gameState.history.length - 1]
        : null;
    const checkSq = gameState.inCheckColor
      ? findKingSquare(gameState.board, gameState.inCheckColor)
      : null;
    ctrl.setHighlights(selectedSquare, legalMoves, lastMove, checkSq);
    ctrl.setCriticalState(isGameCritical(gameState));
  }, [gameState, selectedSquare, legalMoves, isAnimating]);

  // AI Turn Orchestration
  useEffect(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }

    if (
      appPhase !== 'playing' ||
      mode !== 'ai' ||
      isAnimating ||
      pendingPromotion ||
      isTerminalStatus(gameState.status) ||
      gameState.turn === playerColor
    ) {
      setIsAiThinking(false);
      return;
    }

    setIsAiThinking(true);
    aiTimerRef.current = window.setTimeout(() => {
      const choice = selectAIMove(gameStateRef.current, difficulty);
      setIsAiThinking(false);
      if (choice) {
        executeAnimatedMove(choice.from, choice.to, choice.promotion);
      }
    }, 340);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [appPhase, mode, difficulty, playerColor, gameState, isAnimating, pendingPromotion, executeAnimatedMove]);

  const startNewMatch = useCallback(
    (targetColor?: Color) => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const fresh = createInitialGameState();
      setGameState(fresh);
      setUndoStack([]);
      setSelectedSquare(null);
      setLegalMoves([]);
      setPendingPromotion(null);
      setIsAnimating(false);
      setIsAiThinking(false);

      const preset: CameraPreset =
        modeRef.current === 'ai' && (targetColor ?? playerColorRef.current) === 'b'
          ? 'black'
          : 'arena';
      setCameraPreset(preset);

      if (sceneRef.current) {
        sceneRef.current.syncBoardState(fresh);
        sceneRef.current.setHighlights(null, [], null, null);
        sceneRef.current.setCriticalState(false);
        sceneRef.current.setCameraPreset(preset);
      }

      document.body.dataset.state = 'playing';
      setAppPhase('playing');
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (isAnimating || undoStack.length === 0) return;
    const stepsBack = mode === 'ai' && gameState.turn === playerColor && undoStack.length >= 2 ? 2 : 1;
    const targetIdx = Math.max(0, undoStack.length - stepsBack);
    const restored = undoStack[targetIdx];
    setUndoStack((prev) => prev.slice(0, targetIdx));
    setGameState(restored);
    setSelectedSquare(null);
    setLegalMoves([]);
    setPendingPromotion(null);
    if (sceneRef.current) {
      sceneRef.current.syncBoardState(restored);
    }
  }, [isAnimating, undoStack, mode, gameState.turn, playerColor]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      arenaAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (appPhaseRef.current === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewMatch();
        }
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (appPhaseRef.current === 'playing') {
          setAppPhase('paused');
        } else if (appPhaseRef.current === 'paused') {
          setAppPhase('playing');
        }
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      } else if (e.key.toLowerCase() === 'h') {
        setDockOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === 'u' && appPhaseRef.current === 'playing') {
        handleUndo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startNewMatch, handleToggleMute, handleUndo]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#121519]">
      {/* Isolated WebGL Three.js Canvas Mount */}
      <div
        ref={canvasMountRef}
        data-testid="arena-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {appPhase === 'title' && (
        <TitleScreen
          mode={mode}
          difficulty={difficulty}
          playerColor={playerColor}
          onModeChange={setMode}
          onDifficultyChange={setDifficulty}
          onColorChange={setPlayerColor}
          onStart={() => startNewMatch()}
        />
      )}

      {appPhase === 'playing' && (
        <GameHud
          gameState={gameState}
          selectedSquare={selectedSquare}
          isAnimating={isAnimating}
          isAiThinking={isAiThinking}
          muted={muted}
          dockOpen={dockOpen}
          cameraPreset={cameraPreset}
          canUndo={undoStack.length > 0}
          onToggleMute={handleToggleMute}
          onUndo={handleUndo}
          onPause={() => setAppPhase('paused')}
          onRestart={() => startNewMatch()}
          onToggleDock={() => setDockOpen((prev) => !prev)}
          onCameraPreset={handleCameraPreset}
        />
      )}

      {pendingPromotion && (
        <PromotionModal
          color={pendingPromotion.color}
          onSelect={(promo) => {
            const p = pendingPromotion;
            setPendingPromotion(null);
            executeAnimatedMove(p.from, p.to, promo);
          }}
        />
      )}

      {appPhase === 'paused' && (
        <PauseModal
          onResume={() => setAppPhase('playing')}
          onRestart={() => startNewMatch()}
          onTitle={() => setAppPhase('title')}
        />
      )}

      {appPhase === 'gameover' && (
        <GameOverModal
          gameState={gameState}
          onPlayAgain={() => startNewMatch()}
          onTitle={() => setAppPhase('title')}
        />
      )}
    </main>
  );
}
