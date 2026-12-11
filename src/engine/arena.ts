import * as THREE from 'three';
import type { SquareCoord } from '../chess/engine';
import type { TileTextureSet } from './textures';

export const TILE_SIZE = 1.65;
export const TILE_GAP = 0.08;
export const TILE_STRIDE = TILE_SIZE + TILE_GAP;
export const TILE_HEIGHT = 0.26;
export const TILE_TOP_Y = TILE_HEIGHT; // Ground surface where pieces stand

export type TileHighlightKind = 'none' | 'selected' | 'move' | 'capture' | 'last' | 'check';

export interface TileVisual {
  row: number;
  col: number;
  mesh: THREE.Mesh;
  hitBox: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  fillMesh: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  baseY: number;
}

export interface BrazierFlameRig {
  x: number;
  z: number;
  phase: number;
  outerPivot: THREE.Group;
  midPivot: THREE.Group;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  emberMesh: THREE.Mesh;
}

export interface EmberSparkParticle {
  brazierIdx: number;
  age: number;
  life: number;
  angle: number;
  radialSpeed: number;
  riseSpeed: number;
  swayPhase: number;
  size: number;
}

export interface MistPlaneRig {
  mesh: THREE.Mesh;
  baseAngle: number;
  speed: number;
  radius: number;
  baseY: number;
  bobPhase: number;
  isGroundFog: boolean;
}

export interface ArenaBuildResult {
  arenaGroup: THREE.Group;
  tiles: TileVisual[][];
  tileHitMeshes: THREE.Mesh[];
  mistPlanes: MistPlaneRig[];
  braziers: BrazierFlameRig[];
  brazierLights: THREE.PointLight[];
  emberMat: THREE.MeshStandardMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameMidMat: THREE.MeshBasicMaterial;
  flameCoreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  sparkInstanced: THREE.InstancedMesh;
  sparkMat: THREE.MeshBasicMaterial;
  sparkParticles: EmberSparkParticle[];
  dispose: () => void;
}

export function squareToWorld(sq: SquareCoord, out = new THREE.Vector3()): THREE.Vector3 {
  const x = (sq.col - 3.5) * TILE_STRIDE;
  const z = (sq.row - 3.5) * TILE_STRIDE;
  return out.set(x, TILE_TOP_Y, z);
}

function createCoordinateCanvas(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#a49884';
  ctx.font = '600 30px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildGladiatorArena(
  textures: TileTextureSet,
  isSoftwareGl: boolean
): ArenaBuildResult {
  const arenaGroup = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Shared materials
  const lightTileMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.lightMap,
    bumpMap: textures.tileBump,
    bumpScale: 0.025,
    roughnessMap: textures.tileRoughness,
    roughness: 0.72,
    metalness: 0.05,
  });
  const darkTileMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.darkMap,
    bumpMap: textures.tileBump,
    bumpScale: 0.025,
    roughnessMap: textures.tileRoughness,
    roughness: 0.66,
    metalness: 0.12,
  });
  const mortarMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.94,
    metalness: 0.04,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.wallMap,
    bumpMap: textures.wallBump,
    bumpScale: 0.04,
    roughness: 0.8,
    metalness: 0.08,
  });
  const bronzeTrimMat = new THREE.MeshStandardMaterial({
    color: 0x7c6342,
    roughness: 0.34,
    metalness: 0.82,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.sandMap,
    bumpMap: textures.sandBump,
    bumpScale: 0.05,
    roughness: 0.95,
    metalness: 0.02,
  });
  const arenaStoneMat = new THREE.MeshStandardMaterial({
    color: 0x89919b,
    map: textures.wallMap,
    bumpMap: textures.wallBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.06,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x21252b,
    roughness: 0.45,
    metalness: 0.85,
  });

  disposables.push(
    lightTileMat,
    darkTileMat,
    mortarMat,
    curbMat,
    bronzeTrimMat,
    sandMat,
    arenaStoneMat,
    darkIronMat
  );

  // Recessed Mortar Bed under the 64 tactile tiles
  const boardSpan = 8 * TILE_STRIDE;
  const mortarBedGeo = new THREE.BoxGeometry(boardSpan + 0.3, 0.35, boardSpan + 0.3);
  const mortarBed = new THREE.Mesh(mortarBedGeo, mortarMat);
  mortarBed.position.set(0, -0.05, 0);
  mortarBed.receiveShadow = true;
  arenaGroup.add(mortarBed);
  disposables.push(mortarBedGeo);

  // Carved Stone Curb framing the 8x8 tile pit (Order of the Sinking Star monolith border)
  const frameOuter = boardSpan + 1.45;
  const curbLongGeo = new THREE.BoxGeometry(frameOuter, 0.36, 0.62);
  const curbShortGeo = new THREE.BoxGeometry(0.62, 0.36, boardSpan + 0.25);
  disposables.push(curbLongGeo, curbShortGeo);

  const halfOuter = (boardSpan + 0.82) / 2;
  const northCurb = new THREE.Mesh(curbLongGeo, curbMat);
  northCurb.position.set(0, 0.14, -halfOuter);
  northCurb.receiveShadow = true;
  northCurb.castShadow = true;

  const southCurb = new THREE.Mesh(curbLongGeo, curbMat);
  southCurb.position.set(0, 0.14, halfOuter);
  southCurb.receiveShadow = true;
  southCurb.castShadow = true;

  const westCurb = new THREE.Mesh(curbShortGeo, curbMat);
  westCurb.position.set(-halfOuter, 0.14, 0);
  westCurb.receiveShadow = true;
  westCurb.castShadow = true;

  const eastCurb = new THREE.Mesh(curbShortGeo, curbMat);
  eastCurb.position.set(halfOuter, 0.14, 0);
  eastCurb.receiveShadow = true;
  eastCurb.castShadow = true;

  arenaGroup.add(northCurb, southCurb, westCurb, eastCurb);

  // Corner bronze plinths around board frame
  const cornerPlinthGeo = new THREE.BoxGeometry(0.76, 0.44, 0.76);
  disposables.push(cornerPlinthGeo);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const plinth = new THREE.Mesh(cornerPlinthGeo, bronzeTrimMat);
      plinth.position.set(sx * halfOuter, 0.18, sz * halfOuter);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      arenaGroup.add(plinth);
    }
  }

  // Coordinate engravings along south and west curb tops
  const files = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const labelGeo = new THREE.PlaneGeometry(0.45, 0.45);
  disposables.push(labelGeo);
  for (let i = 0; i < 8; i++) {
    const fTex = createCoordinateCanvas(files[i]);
    const fMat = new THREE.MeshBasicMaterial({
      map: fTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const fMesh = new THREE.Mesh(labelGeo, fMat);
    fMesh.rotation.x = -Math.PI / 2;
    fMesh.position.set((i - 3.5) * TILE_STRIDE, 0.33, halfOuter);
    arenaGroup.add(fMesh);
    disposables.push(fTex, fMat);

    const rTex = createCoordinateCanvas(String(8 - i));
    const rMat = new THREE.MeshBasicMaterial({
      map: rTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const rMesh = new THREE.Mesh(labelGeo, rMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(-halfOuter, 0.33, (i - 3.5) * TILE_STRIDE);
    arenaGroup.add(rMesh);
    disposables.push(rTex, rMat);
  }

  // Build 64 crisp bevelled stone tiles
  const tileGeo = new THREE.BoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE);
  const hitBoxGeo = new THREE.BoxGeometry(TILE_STRIDE, 0.45, TILE_STRIDE);
  const ringGeo = new THREE.RingGeometry(TILE_SIZE * 0.34, TILE_SIZE * 0.45, 4);
  ringGeo.rotateZ(Math.PI / 4); // Crisp diamond/square stone inlay ring
  ringGeo.rotateX(-Math.PI / 2);
  const fillGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.9, TILE_SIZE * 0.9);
  fillGeo.rotateX(-Math.PI / 2);
  disposables.push(tileGeo, hitBoxGeo, ringGeo, fillGeo);

  const tiles: TileVisual[][] = [];
  const tileHitMeshes: THREE.Mesh[] = [];

  for (let row = 0; row < 8; row++) {
    const rowArr: TileVisual[] = [];
    for (let col = 0; col < 8; col++) {
      const isLight = (row + col) % 2 === 0;
      const pos = squareToWorld({ row, col });
      const tileMesh = new THREE.Mesh(tileGeo, isLight ? lightTileMat : darkTileMat);
      // Slight organic stone height micro-variation for tactile diorama feel
      const microY = ((row * 7 + col * 13) % 5 - 2) * 0.0025;
      tileMesh.position.set(pos.x, TILE_HEIGHT / 2 + microY, pos.z);
      tileMesh.receiveShadow = true;
      tileMesh.castShadow = false;
      arenaGroup.add(tileMesh);

      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitBoxGeo, hitMat);
      hitMesh.position.set(pos.x, TILE_TOP_Y + 0.12, pos.z);
      hitMesh.userData.square = { row, col };
      hitMesh.layers.set(1); // Dedicated raycast layer
      arenaGroup.add(hitMesh);
      tileHitMeshes.push(hitMesh);
      disposables.push(hitMat);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xd9a84e,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(pos.x, TILE_TOP_Y + 0.015 + microY, pos.z);
      arenaGroup.add(ringMesh);
      disposables.push(ringMat);

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xd9a84e,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const fillMesh = new THREE.Mesh(fillGeo, fillMat);
      fillMesh.position.set(pos.x, TILE_TOP_Y + 0.01 + microY, pos.z);
      arenaGroup.add(fillMesh);
      disposables.push(fillMat);

      rowArr.push({
        row,
        col,
        mesh: tileMesh,
        hitBox: hitMesh,
        ringMesh,
        ringMat,
        fillMesh,
        fillMat,
        baseY: TILE_HEIGHT / 2 + microY,
      });
    }
    tiles.push(rowArr);
  }

  // Sunken Gladiator Sand Pit Floor (darker damp arena sand for INSIDE mood & crisp board contrast)
  const sandGeo = new THREE.CylinderGeometry(24, 24, 0.4, 48);
  const dampSandMat = sandMat.clone();
  dampSandMat.color.setHex(0x6b6760);
  const sandMesh = new THREE.Mesh(sandGeo, dampSandMat);
  sandMesh.position.set(0, -0.22, 0);
  sandMesh.receiveShadow = true;
  arenaGroup.add(sandMesh);
  disposables.push(sandGeo, dampSandMat);

  // Inner Podium Retaining Wall (keeps the fighting pit grounded)
  const podiumWallGeo = new THREE.CylinderGeometry(13.2, 13.5, 2.4, 48, 1, true);
  const podiumMat = arenaStoneMat.clone();
  podiumMat.side = THREE.DoubleSide;
  const podiumWall = new THREE.Mesh(podiumWallGeo, podiumMat);
  podiumWall.position.set(0, 1.0, 0);
  podiumWall.receiveShadow = true;
  arenaGroup.add(podiumWall);
  disposables.push(podiumWallGeo, podiumMat);

  // Podium top ledge
  const ledgeGeo = new THREE.RingGeometry(13.1, 15.0, 48);
  ledgeGeo.rotateX(-Math.PI / 2);
  const ledgeMesh = new THREE.Mesh(ledgeGeo, arenaStoneMat);
  ledgeMesh.position.set(0, 2.2, 0);
  ledgeMesh.receiveShadow = true;
  arenaGroup.add(ledgeMesh);
  disposables.push(ledgeGeo);

  // Concentric Stepped Amphitheater Seating Tiers (blocks low angles & builds monumentality)
  const tierCount = 4;
  for (let t = 0; t < tierCount; t++) {
    const innerR = 14.9 + t * 2.1;
    const outerR = innerR + 2.15;
    const tierY = 2.2 + t * 1.25;
    const riserGeo = new THREE.CylinderGeometry(innerR, innerR, 1.25, 48, 1, true);
    const riserMesh = new THREE.Mesh(riserGeo, podiumMat);
    riserMesh.position.set(0, tierY + 0.62, 0);
    riserMesh.receiveShadow = true;
    arenaGroup.add(riserMesh);

    const stepGeo = new THREE.RingGeometry(innerR, outerR, 48);
    stepGeo.rotateX(-Math.PI / 2);
    const stepMesh = new THREE.Mesh(stepGeo, arenaStoneMat);
    stepMesh.position.set(0, tierY + 1.25, 0);
    stepMesh.receiveShadow = true;
    arenaGroup.add(stepMesh);
    disposables.push(riserGeo, stepGeo);
  }

  // Towering 360-degree Gladiator Colonnade Pillars & Arches looming in the fog (blocks horizon!)
  const pillarCount = 20;
  const colonnadeRadius = 21.8;
  const baseColonnadeY = 7.2;
  const pillarGeo = new THREE.BoxGeometry(1.75, 13.0, 2.1);
  const capGeo = new THREE.BoxGeometry(2.25, 0.75, 2.5);
  const archSpanGeo = new THREE.BoxGeometry(7.2, 2.8, 2.2);
  disposables.push(pillarGeo, capGeo, archSpanGeo);

  const pillarInstanced = new THREE.InstancedMesh(pillarGeo, arenaStoneMat, pillarCount);
  const capInstanced = new THREE.InstancedMesh(capGeo, arenaStoneMat, pillarCount);
  const archInstanced = new THREE.InstancedMesh(archSpanGeo, arenaStoneMat, pillarCount);
  pillarInstanced.receiveShadow = true;
  pillarInstanced.castShadow = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2;
    const px = Math.cos(angle) * colonnadeRadius;
    const pz = Math.sin(angle) * colonnadeRadius;

    dummy.position.set(px, baseColonnadeY + 6.5, pz);
    dummy.rotation.set(0, -angle, 0);
    dummy.updateMatrix();
    pillarInstanced.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, baseColonnadeY + 13.1, pz);
    dummy.updateMatrix();
    capInstanced.setMatrixAt(i, dummy.matrix);

    const midAngle = angle + Math.PI / pillarCount;
    dummy.position.set(
      Math.cos(midAngle) * colonnadeRadius,
      baseColonnadeY + 14.5,
      Math.sin(midAngle) * colonnadeRadius
    );
    dummy.rotation.set(0, -midAngle + Math.PI / 2, 0);
    dummy.updateMatrix();
    archInstanced.setMatrixAt(i, dummy.matrix);
  }
  pillarInstanced.computeBoundingSphere();
  capInstanced.computeBoundingSphere();
  archInstanced.computeBoundingSphere();
  arenaGroup.add(pillarInstanced, capInstanced, archInstanced);

  // Outer Monolithic Enclosure Drum (guarantees zero horizon visibility from any angle)
  const outerWallGeo = new THREE.CylinderGeometry(28.5, 29.5, 42, 48, 1, true);
  const outerWallMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.96,
    metalness: 0.02,
    side: THREE.BackSide,
  });
  const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
  outerWall.position.set(0, 17, 0);
  arenaGroup.add(outerWall);
  disposables.push(outerWallGeo, outerWallMat);

  // 4 Cardinal Iron Gladiator Gates embedded in the podium wall with stone jambs
  const gateVoidGeo = new THREE.BoxGeometry(2.6, 2.1, 0.35);
  const gateVoidMat = new THREE.MeshBasicMaterial({ color: 0x090b0e });
  const gateJambGeo = new THREE.BoxGeometry(0.45, 2.3, 0.6);
  const gateLintelGeo = new THREE.BoxGeometry(3.6, 0.45, 0.65);
  const gateBarGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.05, 6);
  disposables.push(gateVoidGeo, gateVoidMat, gateJambGeo, gateLintelGeo, gateBarGeo);
  for (let g = 0; g < 4; g++) {
    const angle = (g * Math.PI) / 2 + Math.PI / 4;
    const gateGroup = new THREE.Group();
    gateGroup.position.set(Math.cos(angle) * 13.05, 1.05, Math.sin(angle) * 13.05);
    gateGroup.rotation.y = -angle + Math.PI / 2;

    const recess = new THREE.Mesh(gateVoidGeo, gateVoidMat);
    gateGroup.add(recess);
    const jambL = new THREE.Mesh(gateJambGeo, curbMat);
    jambL.position.set(-1.5, 0, 0.12);
    const jambR = new THREE.Mesh(gateJambGeo, curbMat);
    jambR.position.set(1.5, 0, 0.12);
    const lintel = new THREE.Mesh(gateLintelGeo, curbMat);
    lintel.position.set(0, 1.15, 0.12);
    gateGroup.add(jambL, jambR, lintel);

    for (let b = -3; b <= 3; b++) {
      const bar = new THREE.Mesh(gateBarGeo, darkIronMat);
      bar.position.set(b * 0.34, 0, 0.24);
      gateGroup.add(bar);
    }
    arenaGroup.add(gateGroup);
  }

  // 8 Wrought-Iron Arena Braziers with Multi-Layered Animated Fire, Halos, & Rising Embers
  const braziers: BrazierFlameRig[] = [];
  const brazierLights: THREE.PointLight[] = [];

  const brazierStandGeo = new THREE.CylinderGeometry(0.22, 0.42, 1.48, 8);
  const brazierBowlGeo = new THREE.CylinderGeometry(0.64, 0.28, 0.5, 8);
  const emberGeo = new THREE.DodecahedronGeometry(0.36, 0);
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff7b22,
    emissive: 0xff4808,
    emissiveIntensity: 3.6,
    roughness: 0.4,
  });

  const flameOuterGeo = new THREE.PlaneGeometry(0.96, 1.65);
  flameOuterGeo.translate(0, 0.78, 0);
  const flameMidGeo = new THREE.PlaneGeometry(0.66, 1.24);
  flameMidGeo.translate(0, 0.58, 0);
  const flameCoreGeo = new THREE.ConeGeometry(0.18, 0.72, 7);
  flameCoreGeo.translate(0, 0.36, 0);
  const haloGeo = new THREE.PlaneGeometry(3.4, 3.4);

  const flameOuterMat = new THREE.MeshBasicMaterial({
    map: textures.flameWispTexture,
    color: 0xff5a12,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameMidMat = new THREE.MeshBasicMaterial({
    map: textures.flameWispTexture,
    color: 0xffab2e,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffe494,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    map: textures.torchHaloTexture,
    color: 0xff7824,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  disposables.push(
    brazierStandGeo,
    brazierBowlGeo,
    emberGeo,
    emberMat,
    flameOuterGeo,
    flameMidGeo,
    flameCoreGeo,
    haloGeo,
    flameOuterMat,
    flameMidMat,
    flameCoreMat,
    haloMat
  );

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = 10.9;
    const bx = Math.cos(angle) * r;
    const bz = Math.sin(angle) * r;

    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);

    const stand = new THREE.Mesh(brazierStandGeo, darkIronMat);
    stand.position.y = 0.74;
    stand.castShadow = true;
    bGroup.add(stand);

    const bowl = new THREE.Mesh(brazierBowlGeo, darkIronMat);
    bowl.position.y = 1.58;
    bowl.castShadow = true;
    bGroup.add(bowl);

    const emberMesh = new THREE.Mesh(emberGeo, emberMat);
    emberMesh.position.y = 1.76;
    bGroup.add(emberMesh);

    const outerPivot = new THREE.Group();
    outerPivot.position.y = 1.74;
    for (let p = 0; p < 3; p++) {
      const plane = new THREE.Mesh(flameOuterGeo, flameOuterMat);
      plane.rotation.y = (p * Math.PI) / 3;
      outerPivot.add(plane);
    }
    bGroup.add(outerPivot);

    const midPivot = new THREE.Group();
    midPivot.position.y = 1.76;
    for (let p = 0; p < 2; p++) {
      const plane = new THREE.Mesh(flameMidGeo, flameMidMat);
      plane.rotation.y = (p * Math.PI) / 2 + Math.PI / 4;
      midPivot.add(plane);
    }
    bGroup.add(midPivot);

    const coreMesh = new THREE.Mesh(flameCoreGeo, flameCoreMat);
    coreMesh.position.y = 1.78;
    bGroup.add(coreMesh);

    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.y = 2.45;
    bGroup.add(haloMesh);

    if (i % 2 === 0) {
      const pLight = new THREE.PointLight(0xff7a28, isSoftwareGl ? 10.0 : 11.5, 22, 1.5);
      pLight.position.set(bx, 2.55, bz);
      arenaGroup.add(pLight);
      brazierLights.push(pLight);
    }

    arenaGroup.add(bGroup);
    braziers.push({
      x: bx,
      z: bz,
      phase: i * 1.37,
      outerPivot,
      midPivot,
      coreMesh,
      haloMesh,
      emberMesh,
    });
  }

  // Rising Fire Embers / Sparks swirling upward from all 8 braziers
  const sparkCount = 96;
  const sparkGeo = new THREE.OctahedronGeometry(0.06, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xff9b38,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
  sparkInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkInstanced.frustumCulled = false;
  arenaGroup.add(sparkInstanced);
  disposables.push(sparkGeo, sparkMat);

  const sparkParticles: EmberSparkParticle[] = [];
  for (let i = 0; i < sparkCount; i++) {
    const life = 1.2 + ((i * 37) % 100) / 100 * 1.4;
    sparkParticles.push({
      brazierIdx: i % 8,
      age: ((i * 19) % 100) / 100 * life,
      life,
      angle: ((i * 53) % 360) * (Math.PI / 180),
      radialSpeed: 0.14 + ((i * 29) % 100) / 100 * 0.25,
      riseSpeed: 1.45 + ((i * 41) % 100) / 100 * 1.35,
      swayPhase: i * 0.9,
      size: 0.6 + ((i * 17) % 100) / 100 * 0.85,
    });
  }

  // Two-Layer Playdead's INSIDE Atmospheric Mist
  const mistPlanes: MistPlaneRig[] = [];
  const mistBillboardGeo = new THREE.PlaneGeometry(18, 9.5);
  const groundFogGeo = new THREE.PlaneGeometry(11.5, 7.5);
  const mistMat = new THREE.MeshBasicMaterial({
    map: textures.mistTexture,
    color: 0xa6b8cc,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const groundFogMat = new THREE.MeshBasicMaterial({
    map: textures.mistTexture,
    color: 0x8ea0b5,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(mistBillboardGeo, groundFogGeo, mistMat, groundFogMat);

  const groundFogCount = 16;
  for (let i = 0; i < groundFogCount; i++) {
    const angle = (i / groundFogCount) * Math.PI * 2;
    const radius = 10.6 + (i % 3) * 1.5;
    const baseY = 0.45 + (i % 2) * 0.35;
    const mesh = new THREE.Mesh(groundFogGeo, groundFogMat);
    mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
    mesh.rotation.x = -Math.PI / 2.35;
    mesh.rotation.z = angle;
    arenaGroup.add(mesh);
    mistPlanes.push({
      mesh,
      baseAngle: angle,
      speed: (i % 2 === 0 ? 1 : -1) * (0.024 + (i % 3) * 0.008),
      radius,
      baseY,
      bobPhase: i * 0.85,
      isGroundFog: true,
    });
  }

  const bankCount = 24;
  for (let i = 0; i < bankCount; i++) {
    const angle = (i / bankCount) * Math.PI * 2;
    const radius = 13.6 + (i % 3) * 3.6;
    const baseY = 2.4 + (i % 4) * 1.25;
    const mesh = new THREE.Mesh(mistBillboardGeo, mistMat);
    mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
    arenaGroup.add(mesh);
    mistPlanes.push({
      mesh,
      baseAngle: angle,
      speed: (i % 2 === 0 ? 1 : -1) * (0.015 + (i % 3) * 0.007),
      radius,
      baseY,
      bobPhase: i * 1.1,
      isGroundFog: false,
    });
  }

  return {
    arenaGroup,
    tiles,
    tileHitMeshes,
    mistPlanes,
    braziers,
    brazierLights,
    emberMat,
    flameOuterMat,
    flameMidMat,
    flameCoreMat,
    haloMat,
    sparkInstanced,
    sparkMat,
    sparkParticles,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function applyTileHighlight(tile: TileVisual, kind: TileHighlightKind): void {
  switch (kind) {
    case 'none':
      tile.ringMat.opacity = 0;
      tile.fillMat.opacity = 0;
      break;
    case 'selected':
      tile.ringMat.color.setHex(0xf2b94b);
      tile.ringMat.opacity = 0.95;
      tile.fillMat.color.setHex(0xf2b94b);
      tile.fillMat.opacity = 0.2;
      break;
    case 'move':
      tile.ringMat.color.setHex(0x88c0d0);
      tile.ringMat.opacity = 0.78;
      tile.fillMat.color.setHex(0x88c0d0);
      tile.fillMat.opacity = 0.1;
      break;
    case 'capture':
      tile.ringMat.color.setHex(0xd94b3d);
      tile.ringMat.opacity = 0.92;
      tile.fillMat.color.setHex(0xd94b3d);
      tile.fillMat.opacity = 0.22;
      break;
    case 'last':
      tile.ringMat.color.setHex(0xc89a4a);
      tile.ringMat.opacity = 0.42;
      tile.fillMat.color.setHex(0xc89a4a);
      tile.fillMat.opacity = 0.08;
      break;
    case 'check':
      tile.ringMat.color.setHex(0xe53935);
      tile.ringMat.opacity = 0.95;
      tile.fillMat.color.setHex(0xe53935);
      tile.fillMat.opacity = 0.28;
      break;
  }
}
