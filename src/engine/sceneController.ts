import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ChessMove, GameState, SquareCoord, WeaponType } from '../chess/engine';
import {
  applyTileHighlight,
  buildGladiatorArena,
  TILE_TOP_Y,
  squareToWorld,
  type ArenaBuildResult,
} from './arena';
import { arenaAudio } from './audio';
import { CombatVfxManager } from './combatVfx';
import { buildWarriorPiece, createPiecePalettes, type PiecePalette, type WarriorRig } from './pieces';
import { createArenaTextures, type TileTextureSet } from './textures';

export type CameraPreset = 'arena' | 'white' | 'black' | 'overhead';
export type SceneAppPhase = 'title' | 'playing' | 'paused' | 'gameover';

interface ActiveMoveSequence {
  move: ChessMove;
  attacker: WarriorRig;
  rookRig?: WarriorRig;
  victim?: WarriorRig;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  rookFromPos?: THREE.Vector3;
  rookToPos?: THREE.Vector3;
  captureStopPos: THREE.Vector3;
  walkDist: number;
  elapsed: number;
  phase: 'walk' | 'windup' | 'strike' | 'advance';
  phaseTime: number;
  stepAccumulator: number;
  strikeTriggered: boolean;
  onDone: () => void;
}

interface DyingPieceAnim {
  rig: WarriorRig;
  elapsed: number;
  duration: number;
  dir: THREE.Vector3;
  weaponType: WeaponType;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  arena: { pos: [0, 13.4, 15.6], target: [0, 0.3, 0.5] },
  white: { pos: [0, 10.5, 14.8], target: [0, 0.3, 0.2] },
  black: { pos: [0, 10.5, -14.8], target: [0, 0.3, -0.2] },
  overhead: { pos: [0, 19.6, 3.6], target: [0, 0.2, 0] },
};

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _sparkDummy = new THREE.Object3D();

const _colOuterNorm = new THREE.Color(0xff5a12);
const _colOuterCrit = new THREE.Color(0xd90000);
const _colMidNorm = new THREE.Color(0xffad2e);
const _colMidCrit = new THREE.Color(0xff0804);
const _colCoreNorm = new THREE.Color(0xffe89c);
const _colCoreCrit = new THREE.Color(0xff1a08);
const _colHaloNorm = new THREE.Color(0xff7a24);
const _colHaloCrit = new THREE.Color(0xff0000);
const _colEmberNorm = new THREE.Color(0xff4808);
const _colEmberCrit = new THREE.Color(0xc40000);
const _colSparkNorm = new THREE.Color(0xffa33b);
const _colSparkCrit = new THREE.Color(0xff140a);
const _colLightNorm = new THREE.Color(0xff8028);
const _colLightCrit = new THREE.Color(0xff0804);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ArenaSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private textures: TileTextureSet;
  private arena: ArenaBuildResult;
  private palettes: { w: PiecePalette; b: PiecePalette };
  private vfx: CombatVfxManager;
  private envTexture: THREE.Texture;

  private piecesById = new Map<string, WarriorRig>();
  private pieceGroup = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private resizeObserver: ResizeObserver;

  private activeSequence: ActiveMoveSequence | null = null;
  private dyingPieces: DyingPieceAnim[] = [];
  private selectedSquare: SquareCoord | null = null;
  private legalTargets: ChessMove[] = [];
  private lastMove: ChessMove | null = null;
  private inCheckSquare: SquareCoord | null = null;
  private hoverSquare: SquareCoord | null = null;

  private appPhase: SceneAppPhase = 'title';
  private cameraTransitioning = false;
  private cameraTargetPreset: CameraPreset = 'arena';
  private trauma = 0;
  private hitstopTimer = 0;
  private titleAngle = 0.2;
  private isCritical = false;
  private criticalBlend = 0;

  private frameId = 0;
  private lastTime = 0;
  private disposed = false;

  private onSquareClickCb: (sq: SquareCoord) => void;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(
    container: HTMLElement,
    initialState: GameState,
    onSquareClick: (sq: SquareCoord) => void
  ) {
    this.container = container;
    this.onSquareClickCb = onSquareClick;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const width = Math.max(rect.width, 320);
    const height = Math.max(rect.height, 240);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Playdead's INSIDE atmospheric slate-ash fog matching background seamlessly
    const fogColor = 0x12171e;
    this.scene.background = new THREE.Color(fogColor);
    this.scene.fog = new THREE.FogExp2(fogColor, 0.044);

    // Mandatory studio environment map for crisp metallic reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    this.camera.position.set(0, 13.4, 15.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 23.0;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = 1.18;
    this.controls.target.set(0, 0.3, 0.5);

    this.controls.addEventListener('start', () => {
      this.cameraTransitioning = false;
    });

    // Warm/cool contrast lighting rig (INSIDE atmospheric shaft + cool mist fill)
    const hemi = new THREE.HemisphereLight(0x7c97b5, 0x1e1a15, 0.55);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe1b5, 2.25);
    keyLight.position.set(11, 19, 10);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    const d = 10.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Cool rim backlight for crisp silhouette separation out of the fog
    const rimLight = new THREE.DirectionalLight(0x70a2d6, 1.25);
    rimLight.position.set(-12, 11, -14);
    this.scene.add(rimLight);

    // Build Arena, Textures, Palettes, Pieces, VFX
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createArenaTextures(maxAniso);
    this.arena = buildGladiatorArena(this.textures, this.isSoftwareGl);
    this.scene.add(this.arena.arenaGroup);

    this.palettes = createPiecePalettes();
    this.scene.add(this.pieceGroup);

    this.vfx = new CombatVfxManager(this.isSoftwareGl);
    this.scene.add(this.vfx.group);

    this.raycaster.layers.set(1);
    this.syncBoardState(initialState);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event Listeners
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointermove', this.handlePointerMove);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.startLoop();
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(rect.width, 320);
    const height = Math.max(rect.height, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickSquare(clientX: number, clientY: number): SquareCoord | null {
    this.updatePointerNdc(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const tileHits = this.raycaster.intersectObjects(this.arena.tileHitMeshes, false);
    const tileSq =
      tileHits.length > 0 && tileHits[0].object.userData.square
        ? (tileHits[0].object.userData.square as SquareCoord)
        : null;

    const pieceHitBoxes: THREE.Object3D[] = [];
    for (const rig of this.piecesById.values()) {
      if (rig.hitBox.userData.square) {
        pieceHitBoxes.push(rig.hitBox);
      }
    }
    const pieceHits =
      pieceHitBoxes.length > 0 ? this.raycaster.intersectObjects(pieceHitBoxes, false) : [];
    const pieceSq =
      pieceHits.length > 0 && pieceHits[0].object.userData.square
        ? (pieceHits[0].object.userData.square as SquareCoord)
        : null;

    if (pieceSq) {
      const tileIsLegal =
        tileSq !== null &&
        this.legalTargets.some((m) => m.to.row === tileSq.row && m.to.col === tileSq.col);
      const pieceIsLegal = this.legalTargets.some(
        (m) => m.to.row === pieceSq.row && m.to.col === pieceSq.col
      );
      if (tileIsLegal && !pieceIsLegal) {
        return tileSq;
      }
      return pieceSq;
    }

    return tileSq;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.appPhase !== 'playing' || this.activeSequence) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return; // Was an orbit drag, not a tile click

    const sq = this.pickSquare(e.clientX, e.clientY);
    if (sq) {
      this.onSquareClickCb(sq);
    }
  };

  private lastHoverCheck = 0;
  private handlePointerMove = (e: PointerEvent): void => {
    if (this.appPhase !== 'playing' || this.activeSequence) {
      this.renderer.domElement.style.cursor = 'default';
      return;
    }
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    const sq = this.pickSquare(e.clientX, e.clientY);
    this.hoverSquare = sq;
    this.renderer.domElement.style.cursor = sq ? 'pointer' : 'grab';
  };

  public setAppPhase(phase: SceneAppPhase): void {
    this.appPhase = phase;
    if (phase === 'playing') {
      this.setCameraPreset(this.cameraTargetPreset);
    }
  }

  public setCriticalState(critical: boolean): void {
    this.isCritical = critical;
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraTargetPreset = preset;
    this.cameraTransitioning = true;
  }

  public setHighlights(
    selected: SquareCoord | null,
    legalMoves: ChessMove[],
    lastMove: ChessMove | null,
    inCheckSquare: SquareCoord | null
  ): void {
    this.selectedSquare = selected;
    this.legalTargets = legalMoves;
    this.lastMove = lastMove;
    this.inCheckSquare = inCheckSquare;
    this.refreshTileHighlights();
  }

  private refreshTileHighlights(): void {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        applyTileHighlight(this.arena.tiles[r][c], 'none');
      }
    }

    if (this.lastMove) {
      applyTileHighlight(this.arena.tiles[this.lastMove.from.row][this.lastMove.from.col], 'last');
      applyTileHighlight(this.arena.tiles[this.lastMove.to.row][this.lastMove.to.col], 'last');
    }

    if (this.inCheckSquare) {
      applyTileHighlight(this.arena.tiles[this.inCheckSquare.row][this.inCheckSquare.col], 'check');
    }

    for (const m of this.legalTargets) {
      applyTileHighlight(
        this.arena.tiles[m.to.row][m.to.col],
        m.captured ? 'capture' : 'move'
      );
    }

    if (this.selectedSquare) {
      applyTileHighlight(
        this.arena.tiles[this.selectedSquare.row][this.selectedSquare.col],
        'selected'
      );
    }
  }

  public syncBoardState(state: GameState): void {
    const activeIds = new Set<string>();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r][c];
        if (!piece) continue;
        activeIds.add(piece.id);

        let rig = this.piecesById.get(piece.id);
        // Handle pawn promotion mesh upgrade
        if (rig && rig.type !== piece.type) {
          this.pieceGroup.remove(rig.root);
          rig.dispose();
          rig = undefined;
        }

        if (!rig) {
          rig = buildWarriorPiece(
            piece.type,
            piece.color,
            this.palettes[piece.color],
            this.textures
          );
          this.piecesById.set(piece.id, rig);
          this.pieceGroup.add(rig.root);
        }

        squareToWorld({ row: r, col: c }, _vecA);
        rig.root.position.copy(_vecA);
        rig.root.rotation.set(0, piece.color === 'w' ? Math.PI : 0, 0);
        rig.root.scale.setScalar(1);
        rig.hitBox.userData.square = { row: r, col: c };
        this.resetRigPose(rig);
      }
    }

    for (const [id, rig] of this.piecesById.entries()) {
      if (!activeIds.has(id)) {
        this.pieceGroup.remove(rig.root);
        rig.dispose();
        this.piecesById.delete(id);
      }
    }
  }

  private resetRigPose(rig: WarriorRig): void {
    rig.bodyPivot.position.set(0, 0, 0);
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.headGroup.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);
    rig.weaponPivot.rotation.set(rig.weaponType === 'lightning' ? 0 : Math.PI / 3.4, 0, 0);
    rig.capePivot.rotation.set(0, 0, 0);
  }

  public isAnimatingMove(): boolean {
    return this.activeSequence !== null;
  }

  public animateChessMove(
    move: ChessMove,
    nextState: GameState,
    onComplete: () => void
  ): void {
    const attacker = this.piecesById.get(move.piece.id);
    if (!attacker) {
      this.syncBoardState(nextState);
      onComplete();
      return;
    }

    const fromPos = squareToWorld(move.from, new THREE.Vector3());
    const toPos = squareToWorld(move.to, new THREE.Vector3());

    let rookRig: WarriorRig | undefined;
    let rookFromPos: THREE.Vector3 | undefined;
    let rookToPos: THREE.Vector3 | undefined;
    if (move.isCastle && move.rookFrom && move.rookTo) {
      const rookPiece = nextState.board[move.rookTo.row][move.rookTo.col];
      if (rookPiece) {
        rookRig = this.piecesById.get(rookPiece.id);
        rookFromPos = squareToWorld(move.rookFrom, new THREE.Vector3());
        rookToPos = squareToWorld(move.rookTo, new THREE.Vector3());
      }
    }

    let victim: WarriorRig | undefined;
    if (move.captured) {
      victim = this.piecesById.get(move.captured.id);
    }

    const totalDist = fromPos.distanceTo(toPos);
    const stopOffset = Math.min(1.36, totalDist * 0.48);
    const dir = _vecA.subVectors(toPos, fromPos).normalize();
    const captureStopPos = victim
      ? toPos.clone().addScaledVector(dir, -stopOffset)
      : toPos.clone();

    this.activeSequence = {
      move,
      attacker,
      rookRig,
      victim,
      fromPos,
      toPos,
      rookFromPos,
      rookToPos,
      captureStopPos,
      walkDist: fromPos.distanceTo(captureStopPos),
      elapsed: 0,
      phase: 'walk',
      phaseTime: 0,
      stepAccumulator: 0,
      strikeTriggered: false,
      onDone: () => {
        this.syncBoardState(nextState);
        onComplete();
      },
    };
  }

  private updateActiveMove(dt: number): void {
    const seq = this.activeSequence;
    if (!seq) return;

    seq.elapsed += dt;
    seq.phaseTime += dt;
    const { attacker, victim } = seq;

    if (seq.phase === 'walk') {
      const walkSpeed = 4.65;
      const duration = Math.max(0.28, seq.walkDist / walkSpeed);
      const t = Math.min(1, seq.phaseTime / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      attacker.root.position.lerpVectors(seq.fromPos, seq.captureStopPos, eased);

      // Face walking direction
      const targetYaw = Math.atan2(
        seq.toPos.x - seq.fromPos.x,
        seq.toPos.z - seq.fromPos.z
      );
      attacker.root.rotation.y = this.lerpAngle(attacker.root.rotation.y, targetYaw, Math.min(1, dt * 12));

      // Gait synced to distance traveled (never skates)
      const distMoved = eased * seq.walkDist;
      const stridePhase = distMoved * 4.0;
      const swing = Math.sin(stridePhase) * 0.55;
      attacker.leftLeg.rotation.x = swing;
      attacker.rightLeg.rotation.x = -swing;
      attacker.leftArm.rotation.x = -swing * 0.52;
      attacker.rightArm.rotation.x = swing * 0.42;
      attacker.bodyPivot.position.y = Math.abs(Math.sin(stridePhase)) * 0.085;
      attacker.bodyPivot.rotation.x = 0.08;
      attacker.capePivot.rotation.x = 0.25 + Math.abs(Math.sin(stridePhase)) * 0.14;

      // Castling rook walks in tandem
      if (seq.rookRig && seq.rookFromPos && seq.rookToPos) {
        seq.rookRig.root.position.lerpVectors(seq.rookFromPos, seq.rookToPos, eased);
        const rPhase = distMoved * 4.0;
        seq.rookRig.leftLeg.rotation.x = Math.sin(rPhase) * 0.45;
        seq.rookRig.rightLeg.rotation.x = -Math.sin(rPhase) * 0.45;
        seq.rookRig.bodyPivot.position.y = Math.abs(Math.sin(rPhase)) * 0.06;
      }

      // Footstep audio & dust synced to stride crossings
      if (distMoved - seq.stepAccumulator > 0.72) {
        seq.stepAccumulator = distMoved;
        arenaAudio.playFootstep(0.92 + Math.random() * 0.16);
        this.vfx.spawnFootDust(attacker.root.position);
      }

      if (t >= 1) {
        this.resetRigPose(attacker);
        if (seq.rookRig) this.resetRigPose(seq.rookRig);
        if (victim) {
          seq.phase = 'windup';
          seq.phaseTime = 0;
          arenaAudio.playWindup(attacker.weaponType);
          if (attacker.weaponType === 'lightning') {
            this.vfx.startLightningCharge(seq.toPos);
          }
        } else {
          const finish = seq.onDone;
          this.activeSequence = null;
          finish();
        }
      }
    } else if (seq.phase === 'windup') {
      // Slow, deliberate, weighty anticipation so every weapon raise / skyward summon reads clearly
      const windupDur =
        attacker.weaponType === 'sword' ? 0.68 : attacker.weaponType === 'hammer' ? 0.86 : 0.82;
      const t = Math.min(1, seq.phaseTime / windupDur);
      const coil = 1 - Math.pow(1 - Math.min(1, t / 0.88), 2.2);

      const faceYaw = Math.atan2(
        seq.toPos.x - attacker.root.position.x,
        seq.toPos.z - attacker.root.position.z
      );
      attacker.root.rotation.y = this.lerpAngle(attacker.root.rotation.y, faceYaw, Math.min(1, dt * 16));

      if (attacker.weaponType === 'sword') {
        attacker.rightArm.rotation.x = -2.25 * coil;
        attacker.rightArm.rotation.z = -0.78 * coil;
        attacker.weaponPivot.rotation.x = THREE.MathUtils.lerp(Math.PI / 3.4, -0.35, coil);
        attacker.leftArm.rotation.x = -0.82 * coil;
        attacker.leftArm.rotation.y = 0.45 * coil;
        attacker.bodyPivot.rotation.y = -0.72 * coil;
        attacker.bodyPivot.rotation.x = -0.18 * coil;
        attacker.bodyPivot.position.y = -0.06 * coil;
      } else if (attacker.weaponType === 'hammer') {
        attacker.rightArm.rotation.x = -2.78 * coil;
        attacker.rightArm.rotation.z = -0.18 * coil;
        attacker.leftArm.rotation.x = -1.65 * coil;
        attacker.leftArm.rotation.z = 0.22 * coil;
        attacker.weaponPivot.rotation.x = THREE.MathUtils.lerp(Math.PI / 3.4, 0.25, coil);
        attacker.bodyPivot.rotation.x = -0.36 * coil;
        attacker.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.14;
      } else {
        // Unarmed caster raises both empty hands skyward to summon lightning
        attacker.rightArm.rotation.x = -2.45 * coil;
        attacker.rightArm.rotation.z = -0.45 * coil;
        attacker.leftArm.rotation.x = -2.45 * coil;
        attacker.leftArm.rotation.z = 0.45 * coil;
        attacker.headGroup.rotation.x = -0.34 * coil;
        attacker.bodyPivot.rotation.x = -0.22 * coil;
        attacker.bodyPivot.position.y = 0.1 * coil;
      }

      // Victim visibly tenses / braces right before impact
      if (victim && t > 0.5) {
        const brace = (t - 0.5) * 2;
        victim.bodyPivot.position.y = -0.04 * brace;
        victim.leftArm.rotation.x = -0.75 * brace;
      }

      if (t >= 1) {
        seq.phase = 'strike';
        seq.phaseTime = 0;
        seq.strikeTriggered = false;
      }
    } else if (seq.phase === 'strike') {
      const strikeDur =
        attacker.weaponType === 'sword' ? 0.54 : attacker.weaponType === 'hammer' ? 0.62 : 0.58;
      const t = Math.min(1, seq.phaseTime / strikeDur);
      const hitT = attacker.weaponType === 'lightning' ? 0.28 : 0.46;
      const swingT = Math.min(1, t / hitT);

      if (attacker.weaponType === 'sword') {
        const cleave = Math.pow(swingT, 1.85);
        attacker.rightArm.rotation.x = THREE.MathUtils.lerp(-2.25, 1.08, cleave);
        attacker.rightArm.rotation.z = THREE.MathUtils.lerp(-0.78, 0.58, cleave);
        attacker.weaponPivot.rotation.x = THREE.MathUtils.lerp(-0.35, Math.PI / 2.2, cleave);
        attacker.leftArm.rotation.x = THREE.MathUtils.lerp(-0.82, 0.3, cleave);
        attacker.leftArm.rotation.y = THREE.MathUtils.lerp(0.45, -0.15, cleave);
        attacker.bodyPivot.rotation.y = THREE.MathUtils.lerp(-0.72, 0.72, cleave);
        attacker.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.28, cleave);
        attacker.bodyPivot.position.y = THREE.MathUtils.lerp(-0.06, -0.1, cleave);
      } else if (attacker.weaponType === 'hammer') {
        const slam = Math.pow(swingT, 2.35);
        attacker.rightArm.rotation.x = THREE.MathUtils.lerp(-2.78, 1.32, slam);
        attacker.rightArm.rotation.z = THREE.MathUtils.lerp(-0.18, 0.05, slam);
        attacker.leftArm.rotation.x = THREE.MathUtils.lerp(-1.65, 0.75, slam);
        attacker.weaponPivot.rotation.x = THREE.MathUtils.lerp(0.25, Math.PI / 1.9, slam);
        attacker.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.36, 0.48, slam);
        attacker.bodyPivot.position.y = THREE.MathUtils.lerp(0.12, -0.12, slam);
      } else {
        const castSnap = Math.min(1, t / 0.34);
        attacker.rightArm.rotation.x = THREE.MathUtils.lerp(-2.45, -0.78, castSnap);
        attacker.leftArm.rotation.x = THREE.MathUtils.lerp(-2.45, -0.78, castSnap);
        attacker.rightArm.rotation.z = THREE.MathUtils.lerp(-0.45, -0.22, castSnap);
        attacker.leftArm.rotation.z = THREE.MathUtils.lerp(0.45, 0.22, castSnap);
        attacker.headGroup.rotation.x = THREE.MathUtils.lerp(-0.34, 0.08, castSnap);
        attacker.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.22, 0.16, castSnap);
        attacker.bodyPivot.position.y = THREE.MathUtils.lerp(0.1, 0, castSnap);
      }

      if (!seq.strikeTriggered && t >= hitT) {
        seq.strikeTriggered = true;
        const victimPrimaryHex = victim?.color === 'w' ? 0xe7dfd0 : 0x38414e;
        const victimTrimHex = victim?.color === 'w' ? 0xdaa83c : 0xb2bfd1;

        if (attacker.weaponType === 'sword') {
          arenaAudio.playSwordStrike();
          this.vfx.triggerSwordStrike(seq.toPos, attacker.root.rotation.y, victimPrimaryHex, victimTrimHex);
          this.trauma = Math.min(1, this.trauma + 0.48);
          this.hitstopTimer = 0.085;
        } else if (attacker.weaponType === 'hammer') {
          arenaAudio.playHammerSmash();
          this.vfx.triggerHammerSmash(seq.toPos, victimPrimaryHex, victimTrimHex);
          this.trauma = Math.min(1, this.trauma + 0.78);
          this.hitstopTimer = 0.12;
        } else {
          arenaAudio.playLightningSpell();
          this.vfx.triggerLightningSpell(seq.toPos, victimPrimaryHex, victimTrimHex);
          this.trauma = Math.min(1, this.trauma + 0.62);
          this.hitstopTimer = 0.095;
        }

        if (victim) {
          this.piecesById.delete(seq.move.captured!.id);
          const knockDir = _vecB
            .subVectors(seq.toPos, seq.fromPos)
            .setY(0)
            .normalize();
          this.dyingPieces.push({
            rig: victim,
            elapsed: 0,
            duration: 0.16,
            dir: knockDir.clone(),
            weaponType: attacker.weaponType,
          });
        }
      }

      if (t >= 1) {
        this.resetRigPose(attacker);
        seq.phase = 'advance';
        seq.phaseTime = 0;
      }
    } else if (seq.phase === 'advance') {
      const advDur = 0.38;
      const t = Math.min(1, seq.phaseTime / advDur);
      attacker.root.position.lerpVectors(seq.captureStopPos, seq.toPos, t);
      const stride = t * Math.PI * 2;
      attacker.leftLeg.rotation.x = Math.sin(stride) * 0.42;
      attacker.rightLeg.rotation.x = -Math.sin(stride) * 0.42;
      attacker.bodyPivot.position.y = Math.abs(Math.sin(stride)) * 0.055;

      if (t >= 1) {
        this.resetRigPose(attacker);
        const finish = seq.onDone;
        this.activeSequence = null;
        finish();
      }
    }
  }

  private updateDyingPieces(dt: number): void {
    for (let i = this.dyingPieces.length - 1; i >= 0; i--) {
      const d = this.dyingPieces[i];
      d.elapsed += dt;
      const t = Math.min(1, d.elapsed / d.duration);

      if (d.weaponType === 'lightning') {
        // Brief electrocution spasm before shattering into charred stone crumbles
        d.rig.bodyPivot.position.x = (Math.random() - 0.5) * 0.09;
        d.rig.bodyPivot.position.z = (Math.random() - 0.5) * 0.09;
        d.rig.root.scale.set(1 + t * 0.08, Math.max(0.15, 1 - t * 0.65), 1 + t * 0.08);
      } else {
        // Sharp recoil knockback before breaking apart into physical floor crumbles
        d.rig.root.position.addScaledVector(d.dir, dt * 2.2 * (1 - t));
        d.rig.root.rotation.x = t * 0.68;
        d.rig.root.rotation.z = t * 0.25;
        d.rig.root.scale.set(1 + t * 0.1, Math.max(0.2, 1 - t * 0.65), 1 + t * 0.1);
      }

      if (t >= 1) {
        this.pieceGroup.remove(d.rig.root);
        d.rig.dispose();
        this.dyingPieces.splice(i, 1);
      }
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const maxDt = this.isSoftwareGl ? 0.14 : 0.05;
      const dt = Math.min(Math.max(rawDt, 0.001), maxDt);

      // Update atmosphere (Playdead INSIDE two-layer mist, lively brazier fire, rising embers, & critical red glow)
      const timeSec = now * 0.001;
      const targetCrit = this.isCritical ? 1 : 0;
      if (this.isSoftwareGl) {
        this.criticalBlend = targetCrit;
      } else {
        this.criticalBlend += (targetCrit - this.criticalBlend) * Math.min(1, dt * 8.0);
      }
      const crit = this.criticalBlend;

      this.arena.flameOuterMat.color.copy(_colOuterNorm).lerp(_colOuterCrit, crit);
      this.arena.flameMidMat.color.copy(_colMidNorm).lerp(_colMidCrit, crit);
      this.arena.flameCoreMat.color.copy(_colCoreNorm).lerp(_colCoreCrit, crit);
      this.arena.haloMat.color.copy(_colHaloNorm).lerp(_colHaloCrit, crit);
      this.arena.emberMat.emissive.copy(_colEmberNorm).lerp(_colEmberCrit, crit);
      this.arena.emberMat.color.copy(_colOuterNorm).lerp(_colOuterCrit, crit);
      this.arena.sparkMat.color.copy(_colSparkNorm).lerp(_colSparkCrit, crit);

      const flickerSpeed = 1 + crit * 0.5;
      for (let i = 0; i < this.arena.braziers.length; i++) {
        const b = this.arena.braziers[i];
        const t1 = timeSec * 8.2 * flickerSpeed + b.phase;
        const t2 = timeSec * 13.7 * flickerSpeed + b.phase * 1.9;
        const flicker = Math.sin(t1) * 0.55 + Math.sin(t2) * 0.45;

        const heightScale = (1.02 + crit * 0.36) + flicker * 0.22;
        const widthScale = 0.96 - flicker * 0.08 + crit * 0.14;
        b.outerPivot.scale.set(widthScale, heightScale, widthScale);
        b.outerPivot.rotation.z = Math.sin(t1 * 0.7) * (0.14 + crit * 0.1);
        b.outerPivot.rotation.x = Math.cos(t2 * 0.55) * 0.1;
        b.outerPivot.rotation.y += dt * (0.65 + crit * 0.6);

        b.midPivot.scale.set(widthScale * 0.98, 0.98 + Math.cos(t2) * 0.22 + crit * 0.28, widthScale * 0.98);
        b.midPivot.rotation.z = -Math.sin(t2 * 0.8) * 0.16;
        b.midPivot.rotation.y -= dt * 0.9;

        b.coreMesh.scale.set(1 + Math.sin(t2) * 0.12, 0.95 + Math.sin(t1 * 1.4) * 0.22 + crit * 0.25, 1 + Math.cos(t2) * 0.12);

        const haloPulse = 0.95 + crit * 0.38 + flicker * 0.12;
        b.haloMesh.scale.setScalar(haloPulse);
        b.haloMesh.lookAt(this.camera.position);

        b.emberMesh.scale.setScalar(0.95 + Math.sin(t1 * 0.5) * 0.08);
      }

      this.arena.haloMat.opacity = 0.5 + crit * 0.32 + Math.sin(timeSec * 9) * 0.05;
      this.arena.emberMat.emissiveIntensity = 3.4 + crit * 2.2 + Math.sin(timeSec * 11) * 0.5;

      for (let i = 0; i < this.arena.brazierLights.length; i++) {
        const light = this.arena.brazierLights[i];
        light.color.copy(_colLightNorm).lerp(_colLightCrit, crit);
        light.intensity = (10.5 + crit * 6.5) + Math.sin(timeSec * 9.5 * flickerSpeed + i * 2.1) * 2.4;
      }

      const sparks = this.arena.sparkParticles;
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        sp.age += dt * (1 + crit * 0.45);
        if (sp.age >= sp.life) {
          sp.age = sp.age % sp.life;
        }
        const progress = sp.age / sp.life;
        const brazier = this.arena.braziers[sp.brazierIdx];
        const swirl = sp.angle + timeSec * 1.4 + progress * 2.4;
        const radial = 0.12 + progress * sp.radialSpeed * (1.2 + crit * 0.6);
        _sparkDummy.position.set(
          brazier.x + Math.cos(swirl) * radial,
          1.85 + progress * sp.riseSpeed * 1.95,
          brazier.z + Math.sin(swirl) * radial
        );
        const fadeScale = Math.sin(progress * Math.PI) * sp.size * (1 + crit * 0.35);
        _sparkDummy.scale.setScalar(Math.max(0.01, fadeScale));
        _sparkDummy.rotation.set(timeSec * 3 + sp.swayPhase, timeSec * 2, 0);
        _sparkDummy.updateMatrix();
        this.arena.sparkInstanced.setMatrixAt(i, _sparkDummy.matrix);
      }
      this.arena.sparkInstanced.instanceMatrix.needsUpdate = true;

      for (const mist of this.arena.mistPlanes) {
        const a = mist.baseAngle + timeSec * mist.speed;
        mist.mesh.position.x = Math.cos(a) * mist.radius;
        mist.mesh.position.z = Math.sin(a) * mist.radius;
        if (mist.isGroundFog) {
          mist.mesh.position.y = mist.baseY + Math.sin(timeSec * 0.55 + mist.bobPhase) * 0.14;
          mist.mesh.rotation.z = a + timeSec * 0.04;
        } else {
          mist.mesh.position.y = mist.baseY + Math.sin(timeSec * 0.4 + mist.bobPhase) * 0.45;
          mist.mesh.lookAt(this.camera.position.x, mist.mesh.position.y, this.camera.position.z);
        }
      }

      // Hitstop freezes simulation kinematics while VFX/shake keep ticking
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.updateActiveMove(dt);
        this.updateDyingPieces(dt);
      }
      this.vfx.update(dt);

      // Camera Choreography
      if (this.appPhase === 'title') {
        this.titleAngle += dt * 0.12;
        const r = 15.5;
        this.camera.position.set(
          Math.sin(this.titleAngle) * r,
          10.2 + Math.sin(this.titleAngle * 0.6) * 1.1,
          Math.cos(this.titleAngle) * r
        );
        this.controls.target.set(0, 0.8, 0);
        this.controls.update();
      } else {
        if (this.cameraTransitioning) {
          const preset = CAMERA_PRESETS[this.cameraTargetPreset];
          _camGoalPos.set(...preset.pos);
          _camGoalTarget.set(...preset.target);
          const alpha = 1 - Math.exp(-11.0 * dt);
          this.camera.position.lerp(_camGoalPos, alpha);
          this.controls.target.lerp(_camGoalTarget, alpha);
          if (
            this.camera.position.distanceTo(_camGoalPos) < 0.08 &&
            this.controls.target.distanceTo(_camGoalTarget) < 0.08
          ) {
            this.camera.position.copy(_camGoalPos);
            this.controls.target.copy(_camGoalTarget);
            this.cameraTransitioning = false;
          }
        }
        this.controls.update();
      }

      // Trauma camera shake on heavy strikes
      if (this.trauma > 0) {
        const shake = this.trauma * this.trauma * 0.22;
        this.camera.position.x += (Math.random() - 0.5) * shake;
        this.camera.position.y += (Math.random() - 0.5) * shake;
        this.trauma = Math.max(0, this.trauma - dt * 2.4);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 24);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointermove', this.handlePointerMove);

    this.controls.dispose();
    this.arena.dispose();
    this.vfx.dispose();
    this.palettes.w.dispose();
    this.palettes.b.dispose();
    this.envTexture.dispose();

    for (const rig of this.piecesById.values()) {
      rig.dispose();
    }
    this.piecesById.clear();

    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
