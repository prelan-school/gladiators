import * as THREE from 'three';
import type { Color, PieceType, WeaponType } from '../chess/engine';
import { getPieceWeapon } from '../chess/engine';
import type { TileTextureSet } from './textures';

export interface WarriorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponPivot: THREE.Group;
  capePivot: THREE.Group;
  contactShadow: THREE.Mesh;
  hitBox: THREE.Mesh;
  weaponType: WeaponType;
  color: Color;
  type: PieceType;
  dispose: () => void;
}

export interface PiecePalette {
  armor: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial;
  stoneBase: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  blade: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createPiecePalettes(): { w: PiecePalette; b: PiecePalette } {
  const buildPalette = (isWhite: boolean): PiecePalette => {
    // High-contrast silhouettes: White Ivory + Gold + Crimson vs Black Gunmetal + Bright Silver + Deep Cobalt
    const armor = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xe7dfd0 : 0x38414e,
      roughness: isWhite ? 0.34 : 0.28,
      metalness: isWhite ? 0.14 : 0.34,
    });
    const metal = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xdaa83c : 0xb2bfd1,
      roughness: 0.2,
      metalness: 0.9,
    });
    const cloth = new THREE.MeshStandardMaterial({
      color: isWhite ? 0x8d2d25 : 0x1e3552,
      roughness: 0.84,
      metalness: 0.05,
    });
    const stoneBase = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xc2b6a0 : 0x282e37,
      roughness: 0.68,
      metalness: 0.12,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xffd56e : 0x62e1ff,
      emissive: isWhite ? 0xb57714 : 0x1685ad,
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.25,
    });
    const blade = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xf2f6fa : 0xc5d2e0,
      roughness: 0.16,
      metalness: 0.96,
    });

    return {
      armor,
      metal,
      cloth,
      stoneBase,
      accent,
      blade,
      dispose: () => {
        armor.dispose();
        metal.dispose();
        cloth.dispose();
        stoneBase.dispose();
        accent.dispose();
        blade.dispose();
      },
    };
  };

  return { w: buildPalette(true), b: buildPalette(false) };
}

function buildSwordMesh(pal: PiecePalette, scale = 1, heavy = false): THREE.Group {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035 * scale, 0.038 * scale, 0.24 * scale, 8),
    pal.metal
  );
  hilt.position.y = 0.09 * scale;
  g.add(hilt);

  const guardW = heavy ? 0.34 : 0.24;
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(guardW * scale, 0.05 * scale, 0.07 * scale),
    pal.metal
  );
  guard.position.y = 0.21 * scale;
  g.add(guard);

  const bladeW = heavy ? 0.12 : 0.085;
  const bladeH = heavy ? 0.96 : 0.72;
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(bladeW * scale, bladeH * scale, 0.032 * scale),
    pal.blade
  );
  blade.position.y = (0.23 + bladeH / 2) * scale;
  blade.castShadow = true;
  g.add(blade);

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(bladeW * 0.68 * scale, 0.16 * scale, 4),
    pal.blade
  );
  tip.rotation.y = Math.PI / 4;
  tip.position.y = (0.23 + bladeH + 0.07) * scale;
  g.add(tip);

  return g;
}

function buildHammerMesh(pal: PiecePalette, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036 * scale, 0.042 * scale, 1.18 * scale, 8),
    pal.cloth
  );
  shaft.position.y = 0.52 * scale;
  shaft.castShadow = true;
  g.add(shaft);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065 * scale, 0.065 * scale, 0.16 * scale, 8),
    pal.metal
  );
  collar.position.y = 1.04 * scale;
  g.add(collar);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.26 * scale, 0.26 * scale, 0.52 * scale),
    pal.metal
  );
  head.position.y = 1.15 * scale;
  head.castShadow = true;
  g.add(head);

  const coreBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.29 * scale, 0.14 * scale, 0.18 * scale),
    pal.armor
  );
  coreBand.position.y = 1.15 * scale;
  g.add(coreBand);

  return g;
}

function buildCasterHandFocus(pal: PiecePalette, scale = 1): THREE.Group {
  const g = new THREE.Group();
  // Unarmed open gauntlet wrist cuff + subtle arcane palm sigil (no weapon held)
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.068 * scale, 0.018 * scale, 6, 12),
    pal.metal
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = -0.02 * scale;
  g.add(cuff);

  const hand = new THREE.Mesh(
    new THREE.SphereGeometry(0.056 * scale, 8, 8),
    pal.armor
  );
  hand.position.y = -0.075 * scale;
  g.add(hand);

  const palmSigil = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.046 * scale, 0),
    pal.accent
  );
  palmSigil.position.set(0, -0.08 * scale, 0.045 * scale);
  g.add(palmSigil);

  return g;
}

export function buildWarriorPiece(
  type: PieceType,
  color: Color,
  pal: PiecePalette,
  textures: TileTextureSet
): WarriorRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Distinct stature hierarchy: Pawn compact -> Rook/Knight/Bishop medium -> Queen regal -> King towering
  const scaleMap: Record<PieceType, number> = {
    p: 0.78,
    r: 0.98,
    n: 1.0,
    b: 1.05,
    q: 1.14,
    k: 1.24,
  };
  const s = scaleMap[type];

  // Archetype-specific stone plinth so piece ranks are readable even at base level
  const isRoyalty = type === 'k' || type === 'q';
  const isFortress = type === 'r';
  const plinthSegments = isFortress ? 8 : 16;
  const plinthRadiusTop = isFortress ? 0.5 : isRoyalty ? 0.48 : 0.41;
  const plinthRadiusBot = isFortress ? 0.54 : isRoyalty ? 0.53 : 0.46;
  const plinthH = isRoyalty ? 0.16 : 0.12;

  const plinthGeo = new THREE.CylinderGeometry(
    plinthRadiusTop * s,
    plinthRadiusBot * s,
    plinthH,
    plinthSegments
  );
  const plinth = new THREE.Mesh(plinthGeo, pal.stoneBase);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  const rimGeo = new THREE.TorusGeometry(plinthRadiusTop * s, 0.03, 8, plinthSegments === 8 ? 8 : 24);
  rimGeo.rotateX(Math.PI / 2);
  if (isFortress) rimGeo.rotateY(Math.PI / 8);
  const rim = new THREE.Mesh(rimGeo, pal.metal);
  rim.position.y = plinthH + 0.005;
  root.add(rim);

  if (isRoyalty) {
    const stepGeo = new THREE.CylinderGeometry(0.38 * s, 0.44 * s, 0.08, 16);
    const step = new THREE.Mesh(stepGeo, pal.metal);
    step.position.y = plinthH + 0.04;
    root.add(step);
  }

  // Contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.62 * s, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // Articulated Legs
  const legSpread = isFortress ? 0.18 * s : 0.14 * s;
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-legSpread, 0.56 * s, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(legSpread, 0.56 * s, 0);

  const legGeo = new THREE.CylinderGeometry(0.085 * s, 0.072 * s, 0.42 * s, 8);
  const bootGeo = new THREE.BoxGeometry(0.14 * s, 0.12 * s, 0.22 * s);

  const lLegMesh = new THREE.Mesh(legGeo, pal.armor);
  lLegMesh.position.y = -0.19 * s;
  lLegMesh.castShadow = true;
  const lBoot = new THREE.Mesh(bootGeo, pal.metal);
  lBoot.position.set(0, -0.38 * s, 0.03 * s);
  leftLeg.add(lLegMesh, lBoot);

  const rLegMesh = new THREE.Mesh(legGeo, pal.armor);
  rLegMesh.position.y = -0.19 * s;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(bootGeo, pal.metal);
  rBoot.position.set(0, -0.38 * s, 0.03 * s);
  rightLeg.add(rLegMesh, rBoot);

  bodyPivot.add(leftLeg, rightLeg);

  // Torso Silhouette by Class
  const skirtBottom = type === 'q' ? 0.38 * s : type === 'b' ? 0.34 * s : 0.28 * s;
  const skirtH = type === 'q' || type === 'b' ? 0.38 * s : 0.26 * s;
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * s, skirtBottom, skirtH, isFortress ? 8 : 10),
    pal.cloth
  );
  skirt.position.y = (type === 'q' || type === 'b' ? 0.52 : 0.58) * s;
  skirt.castShadow = true;
  bodyPivot.add(skirt);

  const torsoW = isFortress ? 0.5 * s : type === 'k' ? 0.42 * s : type === 'b' ? 0.31 * s : 0.36 * s;
  const torsoGeo = isFortress
    ? new THREE.BoxGeometry(torsoW * 1.08, 0.56 * s, torsoW * 0.92)
    : new THREE.CylinderGeometry(torsoW * 0.7, torsoW * 0.5, 0.54 * s, 10);
  const torso = new THREE.Mesh(torsoGeo, pal.armor);
  torso.position.y = 0.9 * s;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const belt = new THREE.Mesh(
    isFortress
      ? new THREE.BoxGeometry(torsoW * 1.12, 0.09 * s, torsoW * 0.96)
      : new THREE.CylinderGeometry(torsoW * 0.55, torsoW * 0.55, 0.08 * s, 10),
    pal.metal
  );
  belt.position.y = 0.68 * s;
  bodyPivot.add(belt);

  // Distinct Shoulder Armor / Pauldrons
  if (isFortress) {
    const rampartGeo = new THREE.BoxGeometry(0.22 * s, 0.24 * s, 0.32 * s);
    for (const sx of [-1, 1]) {
      const rampart = new THREE.Mesh(rampartGeo, pal.metal);
      rampart.position.set(sx * (torsoW * 0.66), 1.12 * s, 0);
      rampart.castShadow = true;
      bodyPivot.add(rampart);
    }
  } else {
    const pauldronScale = type === 'k' ? 0.16 : type === 'q' ? 0.14 : 0.12;
    const pauldronGeo = new THREE.SphereGeometry(pauldronScale * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(pauldronGeo, pal.metal);
      pauldron.position.set(sx * (torsoW * 0.7), 1.1 * s, 0);
      pauldron.rotation.z = -sx * 0.35;
      pauldron.castShadow = true;
      bodyPivot.add(pauldron);
    }
  }

  // Flowing Capes for Royalty & Clergy
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.14 * s, -0.18 * s);
  if (type === 'k' || type === 'q' || type === 'b') {
    const capeW = type === 'k' ? 0.56 * s : type === 'q' ? 0.5 * s : 0.36 * s;
    const capeH = type === 'k' || type === 'q' ? 0.84 * s : 0.72 * s;
    const capeGeo = new THREE.BoxGeometry(capeW, capeH, 0.045 * s);
    const capeMesh = new THREE.Mesh(capeGeo, pal.cloth);
    capeMesh.position.set(0, -capeH * 0.47, -0.04 * s);
    capeMesh.rotation.x = 0.16;
    capeMesh.castShadow = true;
    capePivot.add(capeMesh);

    if (type === 'k' || type === 'q') {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(capeW * 1.02, 0.08 * s, 0.055 * s), pal.metal);
      trim.position.set(0, -capeH * 0.9, -0.1 * s);
      trim.rotation.x = 0.16;
      capePivot.add(trim);
    }
  }
  bodyPivot.add(capePivot);

  // Head & Iconic Chess Crowns / Crests
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.29 * s, 0);
  bodyPivot.add(headGroup);

  const helm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145 * s, 0.16 * s, 0.25 * s, 10),
    pal.armor
  );
  helm.castShadow = true;
  headGroup.add(helm);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.15 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    pal.metal
  );
  dome.position.y = 0.11 * s;
  headGroup.add(dome);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.21 * s, 0.05 * s, 0.09 * s), pal.accent);
  visor.position.set(0, 0.02 * s, 0.13 * s);
  headGroup.add(visor);

  if (type === 'p') {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.055 * s, 0.13 * s, 0.24 * s), pal.cloth);
    crest.position.set(0, 0.22 * s, -0.01 * s);
    headGroup.add(crest);
  } else if (type === 'r') {
    const turretRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26 * s, 0.2 * s, 0.14 * s, 8),
      pal.metal
    );
    turretRing.position.y = 0.2 * s;
    turretRing.castShadow = true;
    headGroup.add(turretRing);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const merlon = new THREE.Mesh(
        new THREE.BoxGeometry(0.13 * s, 0.16 * s, 0.13 * s),
        pal.armor
      );
      merlon.position.set(Math.cos(ang) * 0.18 * s, 0.34 * s, Math.sin(ang) * 0.18 * s);
      merlon.castShadow = true;
      headGroup.add(merlon);
    }
  } else if (type === 'n') {
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.15 * s, 0.3 * s, 0.22 * s), pal.metal);
    neck.position.set(0, 0.24 * s, 0.04 * s);
    neck.rotation.x = 0.35;
    neck.castShadow = true;
    headGroup.add(neck);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.14 * s, 0.34 * s), pal.armor);
    snout.position.set(0, 0.34 * s, 0.2 * s);
    snout.rotation.x = 0.42;
    snout.castShadow = true;
    headGroup.add(snout);

    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04 * s, 0.14 * s, 4), pal.metal);
      ear.position.set(sx * 0.065 * s, 0.44 * s, 0.04 * s);
      ear.rotation.x = 0.15;
      headGroup.add(ear);
    }

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.44 * s, 0.18 * s), pal.cloth);
    mane.position.set(0, 0.25 * s, -0.15 * s);
    mane.rotation.x = -0.35;
    mane.castShadow = true;
    headGroup.add(mane);
  } else if (type === 'b') {
    const mitreL = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.42 * s, 6), pal.armor);
    mitreL.position.set(-0.07 * s, 0.33 * s, 0);
    mitreL.rotation.z = 0.22;
    mitreL.castShadow = true;
    const mitreR = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.42 * s, 6), pal.armor);
    mitreR.position.set(0.07 * s, 0.33 * s, 0);
    mitreR.rotation.z = -0.22;
    mitreR.castShadow = true;
    const mitreBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17 * s, 0.16 * s, 0.07 * s, 10),
      pal.metal
    );
    mitreBand.position.y = 0.16 * s;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 * s), pal.accent);
    gem.position.set(0, 0.34 * s, 0.02 * s);
    headGroup.add(mitreBand, mitreL, mitreR, gem);
  } else if (type === 'q') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21 * s, 0.17 * s, 0.09 * s, 10),
      pal.metal
    );
    band.position.y = 0.17 * s;
    headGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.048 * s, 0.24 * s, 4), pal.metal);
      spike.position.set(Math.cos(a) * 0.18 * s, 0.31 * s, Math.sin(a) * 0.18 * s);
      spike.rotation.z = -Math.cos(a) * 0.28;
      spike.rotation.x = Math.sin(a) * 0.28;
      headGroup.add(spike);
    }
    const crownOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 * s), pal.accent);
    crownOrb.position.y = 0.37 * s;
    headGroup.add(crownOrb);
  } else if (type === 'k') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * s, 0.18 * s, 0.12 * s, 10),
      pal.metal
    );
    band.position.y = 0.18 * s;
    headGroup.add(band);

    const velvetCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.17 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      pal.cloth
    );
    velvetCap.position.y = 0.21 * s;
    headGroup.add(velvetCap);

    const vCross = new THREE.Mesh(new THREE.BoxGeometry(0.075 * s, 0.38 * s, 0.075 * s), pal.metal);
    vCross.position.y = 0.42 * s;
    vCross.castShadow = true;
    const hCross = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.075 * s, 0.075 * s), pal.metal);
    hCross.position.y = 0.47 * s;
    hCross.castShadow = true;
    headGroup.add(vCross, hCross);
  }

  // Left Arm (Class-Distinct Shields)
  const leftArm = new THREE.Group();
  leftArm.position.set(-(torsoW * 0.72), 1.06 * s, 0);
  const lArmMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * s, 0.055 * s, 0.4 * s, 8),
    pal.armor
  );
  lArmMesh.position.y = -0.18 * s;
  leftArm.add(lArmMesh);

  const weaponType = getPieceWeapon(type);

  if (weaponType === 'lightning') {
    const lCasterHand = buildCasterHandFocus(pal, s);
    lCasterHand.position.set(0, -0.34 * s, 0.02 * s);
    leftArm.add(lCasterHand);
  } else if (type === 'p' || type === 'k' || type === 'r') {
    if (type === 'r') {
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(0.07 * s, 0.82 * s, 0.5 * s),
        pal.metal
      );
      shield.position.set(-0.11 * s, -0.2 * s, 0.14 * s);
      shield.castShadow = true;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.085 * s, 0.68 * s, 0.34 * s),
        pal.armor
      );
      trim.position.set(-0.11 * s, -0.2 * s, 0.14 * s);
      leftArm.add(shield, trim);
    } else if (type === 'k') {
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(0.06 * s, 0.62 * s, 0.42 * s),
        pal.cloth
      );
      shield.position.set(-0.1 * s, -0.22 * s, 0.14 * s);
      shield.castShadow = true;
      const boss = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 * s), pal.metal);
      boss.position.set(-0.14 * s, -0.22 * s, 0.14 * s);
      leftArm.add(shield, boss);
    } else {
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24 * s, 0.24 * s, 0.05 * s, 14),
        pal.metal
      );
      shield.rotation.z = Math.PI / 2;
      shield.position.set(-0.08 * s, -0.22 * s, 0.12 * s);
      shield.castShadow = true;
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 8, 8), pal.armor);
      boss.position.set(-0.12 * s, -0.22 * s, 0.12 * s);
      leftArm.add(shield, boss);
    }
  }
  bodyPivot.add(leftArm);

  // Right Arm + Signature Weapon (or unarmed casting hand for lightning summoners)
  const rightArm = new THREE.Group();
  rightArm.position.set(torsoW * 0.72, 1.06 * s, 0);
  const rArmMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * s, 0.055 * s, 0.4 * s, 8),
    pal.armor
  );
  rArmMesh.position.y = -0.18 * s;
  rightArm.add(rArmMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.02 * s, -0.34 * s, 0.06 * s);
  weaponPivot.rotation.x = Math.PI / 3.4;

  if (weaponType === 'sword') {
    weaponPivot.add(buildSwordMesh(pal, type === 'k' ? s * 1.15 : s * 0.95, type === 'k'));
  } else if (weaponType === 'hammer') {
    weaponPivot.add(buildHammerMesh(pal, s * 1.05));
  } else {
    weaponPivot.rotation.x = 0;
    weaponPivot.add(buildCasterHandFocus(pal, s));
  }
  rightArm.add(weaponPivot);
  bodyPivot.add(rightArm);

  // Tight invisible collision box for crisp click picking
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.56 * s, 0.84), hitMat);
  hitBox.position.set(0, 0.78 * s, 0);
  hitBox.layers.set(1);
  root.add(hitBox);

  root.rotation.y = color === 'w' ? Math.PI : 0;

  return {
    root,
    bodyPivot,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponPivot,
    capePivot,
    contactShadow,
    hitBox,
    weaponType,
    color,
    type,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
        }
      });
      shadowMat.dispose();
      hitMat.dispose();
    },
  };
}
