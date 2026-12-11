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
    const armor = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xdad0be : 0x262b33,
      roughness: isWhite ? 0.36 : 0.3,
      metalness: isWhite ? 0.14 : 0.28,
    });
    const metal = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xd2a34c : 0x5c6673,
      roughness: 0.22,
      metalness: 0.9,
    });
    const cloth = new THREE.MeshStandardMaterial({
      color: isWhite ? 0x7b2c25 : 0x181c22,
      roughness: 0.86,
      metalness: 0.04,
    });
    const stoneBase = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xb5aa96 : 0x1e2228,
      roughness: 0.72,
      metalness: 0.08,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xffcf70 : 0x6ec3e8,
      emissive: isWhite ? 0x996515 : 0x1b668c,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.3,
    });
    const blade = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xe8edf2 : 0x9ba6b4,
      roughness: 0.18,
      metalness: 0.95,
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

function buildSwordMesh(pal: PiecePalette, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.035 * scale, 0.22 * scale, 8), pal.metal);
  hilt.position.y = 0.08 * scale;
  g.add(hilt);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.045 * scale, 0.06 * scale), pal.metal);
  guard.position.y = 0.2 * scale;
  g.add(guard);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085 * scale, 0.76 * scale, 0.028 * scale), pal.blade);
  blade.position.y = 0.6 * scale;
  blade.castShadow = true;
  g.add(blade);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.052 * scale, 0.14 * scale, 4), pal.blade);
  tip.rotation.y = Math.PI / 4;
  tip.position.y = 1.05 * scale;
  g.add(tip);

  return g;
}

function buildHammerMesh(pal: PiecePalette, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.038 * scale, 1.05 * scale, 8), pal.cloth);
  shaft.position.y = 0.45 * scale;
  shaft.castShadow = true;
  g.add(shaft);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.055 * scale, 0.14 * scale, 8), pal.metal);
  collar.position.y = 0.92 * scale;
  g.add(collar);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, 0.22 * scale, 0.44 * scale), pal.metal);
  head.position.y = 1.02 * scale;
  head.castShadow = true;
  g.add(head);

  const coreBand = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.12 * scale, 0.16 * scale), pal.armor);
  coreBand.position.y = 1.02 * scale;
  g.add(coreBand);

  return g;
}

function buildLightningStaffMesh(pal: PiecePalette, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * scale, 0.034 * scale, 1.25 * scale, 8), pal.metal);
  staff.position.y = 0.52 * scale;
  staff.castShadow = true;
  g.add(staff);

  const prongGeo = new THREE.BoxGeometry(0.032 * scale, 0.24 * scale, 0.032 * scale);
  for (const sx of [-1, 1]) {
    const prong = new THREE.Mesh(prongGeo, pal.metal);
    prong.position.set(sx * 0.085 * scale, 1.2 * scale, 0);
    prong.rotation.z = -sx * 0.25;
    g.add(prong);
  }

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * scale, 0), pal.accent);
  orb.position.y = 1.24 * scale;
  g.add(orb);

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

  const scaleMap: Record<PieceType, number> = {
    p: 0.88,
    n: 1.02,
    b: 1.02,
    r: 1.04,
    q: 1.1,
    k: 1.15,
  };
  const s = scaleMap[type];

  // Grounded stone plinth / sandals base (sits flush at y=0)
  const plinthGeo = new THREE.CylinderGeometry(0.42 * s, 0.48 * s, 0.12, 16);
  const plinth = new THREE.Mesh(plinthGeo, pal.stoneBase);
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  const rimGeo = new THREE.TorusGeometry(0.43 * s, 0.025, 8, 24);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, pal.metal);
  rim.position.y = 0.12;
  root.add(rim);

  // Contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.62 * s, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // Articulated Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14 * s, 0.56 * s, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14 * s, 0.56 * s, 0);

  const legGeo = new THREE.CylinderGeometry(0.085 * s, 0.072 * s, 0.44 * s, 8);
  const bootGeo = new THREE.BoxGeometry(0.14 * s, 0.12 * s, 0.22 * s);

  const lLegMesh = new THREE.Mesh(legGeo, pal.armor);
  lLegMesh.position.y = -0.2 * s;
  lLegMesh.castShadow = true;
  const lBoot = new THREE.Mesh(bootGeo, pal.metal);
  lBoot.position.set(0, -0.4 * s, 0.03 * s);
  leftLeg.add(lLegMesh, lBoot);

  const rLegMesh = new THREE.Mesh(legGeo, pal.armor);
  rLegMesh.position.y = -0.2 * s;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(bootGeo, pal.metal);
  rBoot.position.set(0, -0.4 * s, 0.03 * s);
  rightLeg.add(rLegMesh, rBoot);

  bodyPivot.add(leftLeg, rightLeg);

  // Torso (layered breastplate + tunic skirt + pauldrons)
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.28 * s, 0.28 * s, 10), pal.cloth);
  skirt.position.y = 0.58 * s;
  skirt.castShadow = true;
  bodyPivot.add(skirt);

  const torsoW = type === 'r' ? 0.44 * s : 0.36 * s;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(torsoW * 0.68, torsoW * 0.5, 0.54 * s, 10), pal.armor);
  torso.position.y = 0.9 * s;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(torsoW * 0.54, torsoW * 0.54, 0.08 * s, 10), pal.metal);
  belt.position.y = 0.68 * s;
  bodyPivot.add(belt);

  // Pauldrons (shoulders)
  const pauldronGeo = new THREE.SphereGeometry(0.13 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
  for (const sx of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeo, pal.metal);
    pauldron.position.set(sx * (torsoW * 0.68), 1.1 * s, 0);
    pauldron.rotation.z = -sx * 0.35;
    pauldron.castShadow = true;
    bodyPivot.add(pauldron);
  }

  // Cape / Mantle (for Queen, King, Bishop, Knight)
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.12 * s, -0.18 * s);
  if (type === 'k' || type === 'q' || type === 'b') {
    const capeGeo = new THREE.BoxGeometry(0.42 * s, 0.72 * s, 0.04 * s);
    const capeMesh = new THREE.Mesh(capeGeo, pal.cloth);
    capeMesh.position.set(0, -0.34 * s, -0.02 * s);
    capeMesh.rotation.x = 0.14;
    capeMesh.castShadow = true;
    capePivot.add(capeMesh);
  }
  bodyPivot.add(capePivot);

  // Head & Archetype Crest (unmistakable chess silhouettes!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.28 * s, 0);
  bodyPivot.add(headGroup);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.15 * s, 0.24 * s, 10), pal.armor);
  helm.castShadow = true;
  headGroup.add(helm);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.145 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), pal.metal);
  dome.position.y = 0.11 * s;
  headGroup.add(dome);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.045 * s, 0.08 * s), pal.accent);
  visor.position.set(0, 0.02 * s, 0.12 * s);
  headGroup.add(visor);

  if (type === 'p') {
    // Gladiator crest ridge
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05 * s, 0.12 * s, 0.24 * s), pal.cloth);
    crest.position.set(0, 0.22 * s, -0.01 * s);
    headGroup.add(crest);
  } else if (type === 'r') {
    // Battlement Tower Crown
    const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.16 * s, 0.1 * s, 8), pal.metal);
    turretRing.position.y = 0.17 * s;
    headGroup.add(turretRing);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.1 * s, 0.08 * s), pal.armor);
      merlon.position.set(Math.cos(ang) * 0.13 * s, 0.25 * s, Math.sin(ang) * 0.13 * s);
      headGroup.add(merlon);
    }
  } else if (type === 'n') {
    // Equine / Charger Gladiator Helm Crest
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.13 * s, 0.22 * s, 0.18 * s), pal.metal);
    neck.position.set(0, 0.18 * s, 0.04 * s);
    neck.rotation.x = 0.35;
    headGroup.add(neck);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.11 * s, 0.24 * s), pal.armor);
    snout.position.set(0, 0.24 * s, 0.15 * s);
    snout.rotation.x = 0.35;
    headGroup.add(snout);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.045 * s, 0.28 * s, 0.14 * s), pal.cloth);
    mane.position.set(0, 0.2 * s, -0.1 * s);
    mane.rotation.x = -0.25;
    headGroup.add(mane);
  } else if (type === 'b') {
    // Tall Split Storm-Prelate Mitre
    const mitreL = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.3 * s, 6), pal.armor);
    mitreL.position.set(-0.05 * s, 0.27 * s, 0);
    mitreL.rotation.z = 0.15;
    const mitreR = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.3 * s, 6), pal.armor);
    mitreR.position.set(0.05 * s, 0.27 * s, 0);
    mitreR.rotation.z = -0.15;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05 * s), pal.accent);
    gem.position.set(0, 0.22 * s, 0.08 * s);
    headGroup.add(mitreL, mitreR, gem);
  } else if (type === 'q') {
    // Five-point Arcane Crown
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.14 * s, 0.07 * s, 10), pal.metal);
    band.position.y = 0.16 * s;
    headGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036 * s, 0.16 * s, 4), pal.metal);
      spike.position.set(Math.cos(a) * 0.13 * s, 0.26 * s, Math.sin(a) * 0.13 * s);
      headGroup.add(spike);
    }
    const crownOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.06 * s), pal.accent);
    crownOrb.position.y = 0.28 * s;
    headGroup.add(crownOrb);
  } else if (type === 'k') {
    // Imperator Crown + Cross Crest
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * s, 0.15 * s, 0.09 * s, 10), pal.metal);
    band.position.y = 0.17 * s;
    headGroup.add(band);
    const vCross = new THREE.Mesh(new THREE.BoxGeometry(0.05 * s, 0.26 * s, 0.05 * s), pal.metal);
    vCross.position.y = 0.3 * s;
    const hCross = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.05 * s, 0.05 * s), pal.metal);
    hCross.position.y = 0.34 * s;
    headGroup.add(vCross, hCross);
  }

  // Left Arm (Shield / Arcane Offhand)
  const leftArm = new THREE.Group();
  leftArm.position.set(-(torsoW * 0.68), 1.06 * s, 0);
  const lArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.055 * s, 0.4 * s, 8), pal.armor);
  lArmMesh.position.y = -0.18 * s;
  leftArm.add(lArmMesh);

  if (type === 'p' || type === 'k' || type === 'r') {
    const shieldGeo =
      type === 'r'
        ? new THREE.BoxGeometry(0.06 * s, 0.62 * s, 0.42 * s)
        : new THREE.CylinderGeometry(0.24 * s, 0.24 * s, 0.05 * s, 14);
    const shield = new THREE.Mesh(shieldGeo, pal.metal);
    if (type !== 'r') {
      shield.rotation.z = Math.PI / 2;
    }
    shield.position.set(-0.08 * s, -0.22 * s, 0.12 * s);
    shield.castShadow = true;
    leftArm.add(shield);

    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 8, 8), pal.armor);
    boss.position.set(-0.12 * s, -0.22 * s, 0.12 * s);
    leftArm.add(boss);
  }
  bodyPivot.add(leftArm);

  // Right Arm + Signature Weapon
  const rightArm = new THREE.Group();
  rightArm.position.set(torsoW * 0.68, 1.06 * s, 0);
  const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.055 * s, 0.4 * s, 8), pal.armor);
  rArmMesh.position.y = -0.18 * s;
  rightArm.add(rArmMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.35 * s, 0.06 * s);
  weaponPivot.rotation.x = Math.PI / 3.2; // Forward ready pose
  const weaponType = getPieceWeapon(type);

  if (weaponType === 'sword') {
    weaponPivot.add(buildSwordMesh(pal, type === 'k' ? s * 1.15 : s * 0.95));
  } else if (weaponType === 'hammer') {
    weaponPivot.add(buildHammerMesh(pal, s * 1.02));
  } else {
    weaponPivot.add(buildLightningStaffMesh(pal, s * 1.04));
  }
  rightArm.add(weaponPivot);
  bodyPivot.add(rightArm);

  // Simplified invisible collision box for crisp click picking
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.56 * s, 0.84), hitMat);
  hitBox.position.set(0, 0.78 * s, 0);
  hitBox.layers.set(1);
  root.add(hitBox);

  // White pieces start at row 6-7 facing North (-Z, Math.PI), Black faces South (+Z, 0)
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
