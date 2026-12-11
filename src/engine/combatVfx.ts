import * as THREE from 'three';
import type { WeaponType } from '../chess/engine';
import { TILE_TOP_Y } from './arena';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  gravity: number;
  color: THREE.Color;
}

interface RubbleSlot {
  active: boolean;
  age: number;
  restDuration: number;
  fadeDuration: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  baseScale: THREE.Vector3;
  floorY: number;
  settled: boolean;
  color: THREE.Color;
}

const POOL_SIZE = 180;
const RUBBLE_POOL_SIZE = 128;

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class CombatVfxManager {
  public readonly group = new THREE.Group();

  // Fast sparks & dust pool
  private particles: ParticleSlot[] = [];
  private instanced: THREE.InstancedMesh;
  private particleGeo: THREE.DodecahedronGeometry;
  private particleMat: THREE.MeshStandardMaterial;
  private cursor = 0;

  // Persistent ground stone & armor crumbles that settle on the floor and diminish momentarily
  private rubble: RubbleSlot[] = [];
  private rubbleInstanced: THREE.InstancedMesh;
  private rubbleGeo: THREE.IcosahedronGeometry;
  private rubbleMat: THREE.MeshStandardMaterial;
  private rubbleCursor = 0;

  // Shockwave ring (hammer & lightning impact)
  private shockwaveMesh: THREE.Mesh;
  private shockwaveMat: THREE.MeshBasicMaterial;
  private shockwaveLife = 0;
  private shockwaveMax = 0.62;

  // Sword slash arc
  private slashMesh: THREE.Mesh;
  private slashMat: THREE.MeshBasicMaterial;
  private slashLife = 0;
  private slashMax = 0.42;

  // Lightning summoning floor ring (during caster windup)
  private chargeMesh: THREE.Mesh;
  private chargeMat: THREE.MeshBasicMaterial;
  private chargeActive = false;
  private chargeElapsed = 0;
  private chargeSparkAccum = 0;

  // Lightning strike primary bolt + 2 jagged side forks + flash
  private boltGroup = new THREE.Group();
  private boltSegments: THREE.Mesh[] = [];
  private forkSegmentsA: THREE.Mesh[] = [];
  private forkSegmentsB: THREE.Mesh[] = [];
  private boltMat: THREE.MeshBasicMaterial;
  private boltLight: THREE.PointLight | null = null;
  private boltLife = 0;
  private boltMax = 0.52;

  constructor(isSoftwareGl: boolean) {
    // 1. Sparks & dust pool
    this.particleGeo = new THREE.DodecahedronGeometry(0.08, 0);
    this.particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.38,
    });

    this.instanced = new THREE.InstancedMesh(this.particleGeo, this.particleMat, POOL_SIZE);
    this.instanced.frustumCulled = false;
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    const defaultColor = new THREE.Color(0xffffff);
    for (let i = 0; i < POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: 1,
        gravity: 12,
        color: new THREE.Color(0xffffff),
      });
      this.instanced.setMatrixAt(i, zeroMat);
      this.instanced.setColorAt(i, defaultColor);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.group.add(this.instanced);

    // 2. Victim stone & armor rubble pool
    this.rubbleGeo = new THREE.IcosahedronGeometry(0.11, 0);
    this.rubbleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.16,
    });

    this.rubbleInstanced = new THREE.InstancedMesh(
      this.rubbleGeo,
      this.rubbleMat,
      RUBBLE_POOL_SIZE
    );
    this.rubbleInstanced.frustumCulled = false;
    this.rubbleInstanced.castShadow = !isSoftwareGl;
    this.rubbleInstanced.receiveShadow = true;
    this.rubbleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < RUBBLE_POOL_SIZE; i++) {
      this.rubble.push({
        active: false,
        age: 0,
        restDuration: 2.0,
        fadeDuration: 0.75,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        baseScale: new THREE.Vector3(1, 1, 1),
        floorY: TILE_TOP_Y + 0.06,
        settled: false,
        color: new THREE.Color(0xffffff),
      });
      this.rubbleInstanced.setMatrixAt(i, zeroMat);
      this.rubbleInstanced.setColorAt(i, defaultColor);
    }
    this.rubbleInstanced.instanceMatrix.needsUpdate = true;
    if (this.rubbleInstanced.instanceColor) this.rubbleInstanced.instanceColor.needsUpdate = true;
    this.group.add(this.rubbleInstanced);

    // 3. Shockwave ring
    const ringGeo = new THREE.RingGeometry(0.32, 0.62, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xe6b566,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shockwaveMesh = new THREE.Mesh(ringGeo, this.shockwaveMat);
    this.shockwaveMesh.visible = false;
    this.group.add(this.shockwaveMesh);

    // 4. Sword slash arc
    const slashGeo = new THREE.RingGeometry(0.68, 1.24, 28, 1, -Math.PI * 0.55, Math.PI * 1.1);
    slashGeo.rotateX(-Math.PI / 2);
    this.slashMat = new THREE.MeshBasicMaterial({
      color: 0xffe4a0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.slashMesh = new THREE.Mesh(slashGeo, this.slashMat);
    this.slashMesh.visible = false;
    this.group.add(this.slashMesh);

    // 5. Lightning summoning charge ring (visible during caster windup)
    const chargeGeo = new THREE.RingGeometry(0.56, 0.74, 24);
    chargeGeo.rotateX(-Math.PI / 2);
    this.chargeMat = new THREE.MeshBasicMaterial({
      color: 0x76e1ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.chargeMesh = new THREE.Mesh(chargeGeo, this.chargeMat);
    this.chargeMesh.visible = false;
    this.group.add(this.chargeMesh);

    // 6. Lightning bolt main shaft + 2 jagged forks
    this.boltMat = new THREE.MeshBasicMaterial({
      color: 0xb0f0ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const segGeo = new THREE.CylinderGeometry(0.065, 0.095, 1, 6);
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(segGeo, this.boltMat);
      this.boltSegments.push(seg);
      this.boltGroup.add(seg);
    }
    const forkGeo = new THREE.CylinderGeometry(0.032, 0.048, 1, 5);
    for (let i = 0; i < 4; i++) {
      const fA = new THREE.Mesh(forkGeo, this.boltMat);
      const fB = new THREE.Mesh(forkGeo, this.boltMat);
      this.forkSegmentsA.push(fA);
      this.forkSegmentsB.push(fB);
      this.boltGroup.add(fA, fB);
    }
    this.boltGroup.visible = false;
    this.group.add(this.boltGroup);

    if (!isSoftwareGl) {
      this.boltLight = new THREE.PointLight(0x8be2ff, 0, 16, 1.4);
      this.group.add(this.boltLight);
    }
  }

  private spawnParticle(
    origin: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    scale: number,
    maxLife: number,
    gravity = 12
  ): void {
    const slot = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    slot.active = true;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.pos.copy(origin);
    slot.vel.copy(vel);
    slot.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    slot.rotVel.set(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14
    );
    slot.scale = scale;
    slot.gravity = gravity;
    slot.color.setHex(colorHex);
  }

  private spawnRubbleChunk(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    sx: number,
    sy: number,
    sz: number,
    colorHex: number,
    restDuration: number
  ): void {
    const slot = this.rubble[this.rubbleCursor];
    this.rubbleCursor = (this.rubbleCursor + 1) % RUBBLE_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.restDuration = restDuration;
    slot.fadeDuration = 0.78;
    slot.pos.set(x, y, z);
    slot.vel.set(vx, vy, vz);
    slot.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    slot.rotVel.set(
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 10
    );
    slot.baseScale.set(sx, sy, sz);
    slot.floorY = TILE_TOP_Y + sy * 0.082;
    slot.settled = false;
    slot.color.setHex(colorHex);
  }

  public spawnVictimRubble(
    origin: THREE.Vector3,
    victimPrimaryHex: number,
    victimTrimHex: number,
    weaponType: WeaponType
  ): void {
    const count = weaponType === 'hammer' ? 28 : weaponType === 'lightning' ? 24 : 22;
    const radialBoost = weaponType === 'hammer' ? 1.35 : weaponType === 'lightning' ? 1.15 : 1.0;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const speed = (0.75 + Math.random() * 2.45) * radialBoost;
      const upVel = (1.6 + Math.random() * 3.1) * (weaponType === 'hammer' ? 1.2 : 1.0);

      // Mix irregular slab proportions: flat armor plates, broken plinth wedges, rough stone blocks
      const kind = i % 3;
      const sx = kind === 0 ? 1.1 + Math.random() * 0.7 : 0.75 + Math.random() * 0.65;
      const sy = kind === 1 ? 0.55 + Math.random() * 0.45 : 0.8 + Math.random() * 0.6;
      const sz = kind === 2 ? 1.2 + Math.random() * 0.65 : 0.75 + Math.random() * 0.6;

      let chunkHex = victimPrimaryHex;
      if (i % 4 === 1) chunkHex = victimTrimHex;
      else if (i % 5 === 2) chunkHex = 0x5c574f; // raw fractured stone interior
      if (weaponType === 'lightning' && i % 3 === 0) {
        chunkHex = 0x222730; // charred ash stone
      }

      this.spawnRubbleChunk(
        origin.x + (Math.random() - 0.5) * 0.34,
        TILE_TOP_Y + 0.16 + Math.random() * 0.85,
        origin.z + (Math.random() - 0.5) * 0.34,
        Math.cos(angle) * speed,
        upVel,
        Math.sin(angle) * speed,
        sx,
        sy,
        sz,
        chunkHex,
        1.75 + Math.random() * 0.85
      );
    }
  }

  public spawnFootDust(pos: THREE.Vector3): void {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.45 + Math.random() * 0.7;
      this.spawnParticle(
        new THREE.Vector3(pos.x, pos.y + 0.06, pos.z),
        new THREE.Vector3(Math.cos(a) * spd, 0.55 + Math.random() * 0.5, Math.sin(a) * spd),
        0x726c62,
        0.55 + Math.random() * 0.4,
        0.34 + Math.random() * 0.14,
        2.2
      );
    }
  }

  public startLightningCharge(origin: THREE.Vector3): void {
    this.chargeActive = true;
    this.chargeElapsed = 0;
    this.chargeSparkAccum = 0;
    this.chargeMesh.position.set(origin.x, TILE_TOP_Y + 0.03, origin.z);
    this.chargeMesh.scale.setScalar(1.35);
    this.chargeMesh.visible = true;
    this.chargeMat.opacity = 0.7;
  }

  public stopLightningCharge(): void {
    this.chargeActive = false;
    this.chargeMesh.visible = false;
    this.chargeMat.opacity = 0;
  }

  public triggerSwordStrike(
    origin: THREE.Vector3,
    yaw: number,
    victimPrimaryHex: number,
    victimTrimHex: number
  ): void {
    this.slashLife = this.slashMax;
    this.slashMesh.position.set(origin.x, origin.y + 0.92, origin.z);
    this.slashMesh.rotation.set(0.35, yaw - Math.PI / 2, 0.28);
    this.slashMesh.scale.setScalar(1);
    this.slashMesh.visible = true;

    // Hot metallic sparks burst
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.4;
      this.spawnParticle(
        new THREE.Vector3(origin.x, origin.y + 0.85, origin.z),
        new THREE.Vector3(Math.cos(a) * spd, 2.0 + Math.random() * 3.8, Math.sin(a) * spd),
        i < 13 ? 0xffcb66 : 0xd8a84e,
        0.5 + Math.random() * 0.45,
        0.42 + Math.random() * 0.28,
        14
      );
    }

    this.spawnVictimRubble(origin, victimPrimaryHex, victimTrimHex, 'sword');
  }

  public triggerHammerSmash(
    origin: THREE.Vector3,
    victimPrimaryHex: number,
    victimTrimHex: number
  ): void {
    this.shockwaveLife = this.shockwaveMax;
    this.shockwaveMesh.position.set(origin.x, TILE_TOP_Y + 0.045, origin.z);
    this.shockwaveMesh.scale.setScalar(0.55);
    this.shockwaveMat.color.setHex(0xdcb878);
    this.shockwaveMesh.visible = true;

    // Dense stone impact dust plume
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.2;
      this.spawnParticle(
        new THREE.Vector3(origin.x, TILE_TOP_Y + 0.22, origin.z),
        new THREE.Vector3(Math.cos(a) * spd, 1.4 + Math.random() * 2.8, Math.sin(a) * spd),
        i % 2 === 0 ? 0x8a8174 : 0x615a50,
        0.95 + Math.random() * 0.8,
        0.58 + Math.random() * 0.35,
        6
      );
    }

    this.spawnVictimRubble(origin, victimPrimaryHex, victimTrimHex, 'hammer');
  }

  private buildBoltChain(
    segments: THREE.Mesh[],
    startX: number,
    startY: number,
    startZ: number,
    endX: number,
    endY: number,
    endZ: number,
    jitterAmt: number
  ): void {
    let prevX = startX;
    let prevY = startY;
    let prevZ = startZ;
    const steps = segments.length;

    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps;
      const j = (1 - t * 0.7) * jitterAmt;
      const nextX =
        i === steps - 1 ? endX : THREE.MathUtils.lerp(startX, endX, t) + (Math.random() - 0.5) * j;
      const nextY = THREE.MathUtils.lerp(startY, endY, t);
      const nextZ =
        i === steps - 1 ? endZ : THREE.MathUtils.lerp(startZ, endZ, t) + (Math.random() - 0.5) * j;

      _pA.set(prevX, prevY, prevZ);
      _pB.set(nextX, nextY, nextZ);
      _dir.subVectors(_pB, _pA);
      const len = Math.max(0.05, _dir.length());
      _dir.normalize();

      const seg = segments[i];
      seg.position.copy(_pA).addScaledVector(_dir, len * 0.5);
      seg.quaternion.setFromUnitVectors(_up, _dir);
      seg.scale.set(1, len * 1.06, 1);

      prevX = nextX;
      prevY = nextY;
      prevZ = nextZ;
    }
  }

  public triggerLightningSpell(
    origin: THREE.Vector3,
    victimPrimaryHex: number,
    victimTrimHex: number
  ): void {
    this.stopLightningCharge();
    this.boltLife = this.boltMax;
    this.boltGroup.visible = true;

    this.shockwaveLife = this.shockwaveMax;
    this.shockwaveMesh.position.set(origin.x, TILE_TOP_Y + 0.045, origin.z);
    this.shockwaveMesh.scale.setScalar(0.5);
    this.shockwaveMat.color.setHex(0x88e4ff);
    this.shockwaveMesh.visible = true;

    // Primary jagged sky-to-victim bolt + two jagged side branches
    const topX = origin.x + (Math.random() - 0.5) * 1.1;
    const topZ = origin.z + (Math.random() - 0.5) * 1.1;
    this.buildBoltChain(
      this.boltSegments,
      topX,
      origin.y + 13.0,
      topZ,
      origin.x,
      TILE_TOP_Y + 0.35,
      origin.z,
      1.15
    );
    this.buildBoltChain(
      this.forkSegmentsA,
      origin.x + 0.2,
      origin.y + 7.2,
      origin.z - 0.15,
      origin.x + (Math.random() > 0.5 ? 1.2 : -1.2),
      TILE_TOP_Y + 0.45,
      origin.z + 0.8,
      0.85
    );
    this.buildBoltChain(
      this.forkSegmentsB,
      origin.x - 0.25,
      origin.y + 6.0,
      origin.z + 0.2,
      origin.x + (Math.random() > 0.5 ? -1.15 : 1.15),
      TILE_TOP_Y + 0.45,
      origin.z - 0.85,
      0.85
    );

    if (this.boltLight) {
      this.boltLight.position.set(origin.x, origin.y + 2.5, origin.z);
      this.boltLight.intensity = 22;
    }

    // Electric discharge sparks
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.6;
      this.spawnParticle(
        new THREE.Vector3(origin.x, TILE_TOP_Y + 0.7, origin.z),
        new THREE.Vector3(Math.cos(a) * spd, 2.0 + Math.random() * 4.8, Math.sin(a) * spd),
        i < 16 ? 0x8ae6ff : 0xffffff,
        0.55 + Math.random() * 0.45,
        0.42 + Math.random() * 0.3,
        9
      );
    }

    this.spawnVictimRubble(origin, victimPrimaryHex, victimTrimHex, 'lightning');
  }

  public isActive(): boolean {
    if (this.shockwaveLife > 0 || this.slashLife > 0 || this.boltLife > 0 || this.chargeActive) {
      return true;
    }
    return this.particles.some((p) => p.active) || this.rubble.some((r) => r.active);
  }

  public update(dt: number): void {
    // 1. Update fast sparks & dust
    let anyParticleUpdated = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticleUpdated = true;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.instanced.setMatrixAt(i, _mat4);
        continue;
      }

      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < TILE_TOP_Y + 0.04) {
        p.pos.y = TILE_TOP_Y + 0.04;
        p.vel.y *= -0.32;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const t = p.life / p.maxLife;
      const s = p.scale * (0.28 + 0.72 * t);
      _quat.setFromEuler(p.rot);
      _scaleVec.set(s, s, s);
      _mat4.compose(p.pos, _quat, _scaleVec);
      this.instanced.setMatrixAt(i, _mat4);
      this.instanced.setColorAt(i, p.color);
    }

    if (anyParticleUpdated) {
      this.instanced.instanceMatrix.needsUpdate = true;
      if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    }

    // 2. Update persistent ground rubble crumbles (bounce -> rest visibly on floor -> diminish)
    let anyRubbleUpdated = false;
    for (let i = 0; i < RUBBLE_POOL_SIZE; i++) {
      const r = this.rubble[i];
      if (!r.active) continue;
      anyRubbleUpdated = true;

      r.age += dt;
      const totalLife = r.restDuration + r.fadeDuration;
      if (r.age >= totalLife) {
        r.active = false;
        _mat4.makeScale(0, 0, 0);
        this.rubbleInstanced.setMatrixAt(i, _mat4);
        continue;
      }

      if (!r.settled) {
        r.vel.y -= 14.5 * dt;
        r.pos.addScaledVector(r.vel, dt);
        if (r.pos.y <= r.floorY) {
          r.pos.y = r.floorY;
          if (Math.abs(r.vel.y) < 0.65) {
            r.vel.set(0, 0, 0);
            r.rotVel.set(0, 0, 0);
            r.settled = true;
          } else {
            r.vel.y = -r.vel.y * 0.28;
            r.vel.x *= 0.52;
            r.vel.z *= 0.52;
            r.rotVel.multiplyScalar(0.5);
          }
        } else {
          r.rot.x += r.rotVel.x * dt;
          r.rot.y += r.rotVel.y * dt;
          r.rot.z += r.rotVel.z * dt;
        }
      }

      let fade = 1;
      if (r.age > r.restDuration) {
        const ft = Math.min(1, (r.age - r.restDuration) / r.fadeDuration);
        fade = Math.max(0.001, 1 - ft * ft);
        r.pos.y = TILE_TOP_Y + r.baseScale.y * 0.082 * fade;
      }

      _quat.setFromEuler(r.rot);
      _scaleVec.set(r.baseScale.x * fade, r.baseScale.y * fade, r.baseScale.z * fade);
      _mat4.compose(r.pos, _quat, _scaleVec);
      this.rubbleInstanced.setMatrixAt(i, _mat4);
      this.rubbleInstanced.setColorAt(i, r.color);
    }

    if (anyRubbleUpdated) {
      this.rubbleInstanced.instanceMatrix.needsUpdate = true;
      if (this.rubbleInstanced.instanceColor) this.rubbleInstanced.instanceColor.needsUpdate = true;
    }

    // 3. Lightning summoning charge ring + rising static sparks
    if (this.chargeActive) {
      this.chargeElapsed += dt;
      this.chargeSparkAccum += dt;
      const pulse = 0.85 + Math.sin(this.chargeElapsed * 14) * 0.12;
      const tighten = Math.max(0.75, 1.35 - this.chargeElapsed * 0.65);
      this.chargeMesh.scale.setScalar(tighten * pulse);
      this.chargeMesh.rotation.y += dt * 4.5;
      this.chargeMat.opacity = 0.45 + Math.sin(this.chargeElapsed * 18) * 0.25;

      if (this.chargeSparkAccum >= 0.075) {
        this.chargeSparkAccum = 0;
        const a = Math.random() * Math.PI * 2;
        const rad = 0.48 + Math.random() * 0.25;
        this.spawnParticle(
          new THREE.Vector3(
            this.chargeMesh.position.x + Math.cos(a) * rad,
            TILE_TOP_Y + 0.15,
            this.chargeMesh.position.z + Math.sin(a) * rad
          ),
          new THREE.Vector3(-Math.cos(a) * 0.6, 2.2 + Math.random() * 1.4, -Math.sin(a) * 0.6),
          0x8ae6ff,
          0.42 + Math.random() * 0.25,
          0.32,
          -1.5
        );
      }
    }

    // 4. Shockwave ring
    if (this.shockwaveLife > 0) {
      this.shockwaveLife = Math.max(0, this.shockwaveLife - dt);
      const p = 1 - this.shockwaveLife / this.shockwaveMax;
      const sc = 0.55 + p * 4.2;
      this.shockwaveMesh.scale.set(sc, 1, sc);
      this.shockwaveMat.opacity = (1 - p) * 0.88;
      if (this.shockwaveLife === 0) this.shockwaveMesh.visible = false;
    }

    // 5. Sword slash arc
    if (this.slashLife > 0) {
      this.slashLife = Math.max(0, this.slashLife - dt);
      const p = 1 - this.slashLife / this.slashMax;
      this.slashMesh.rotation.y += dt * 5.2;
      this.slashMesh.scale.setScalar(0.95 + p * 0.78);
      this.slashMat.opacity = (1 - p) * 0.94;
      if (this.slashLife === 0) this.slashMesh.visible = false;
    }

    // 6. Lightning bolt flicker decay
    if (this.boltLife > 0) {
      this.boltLife = Math.max(0, this.boltLife - dt);
      const p = this.boltLife / this.boltMax;
      const flash = Math.random() > 0.25 ? 1 : 0.45;
      this.boltMat.opacity = Math.min(1, p * 1.2) * flash;
      if (this.boltLight) {
        this.boltLight.intensity = p * 22 * flash;
      }
      if (this.boltLife === 0) {
        this.boltGroup.visible = false;
        if (this.boltLight) this.boltLight.intensity = 0;
      }
    }
  }

  public dispose(): void {
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.rubbleGeo.dispose();
    this.rubbleMat.dispose();
    this.shockwaveMesh.geometry.dispose();
    this.shockwaveMat.dispose();
    this.slashMesh.geometry.dispose();
    this.slashMat.dispose();
    this.chargeMesh.geometry.dispose();
    this.chargeMat.dispose();
    this.boltMat.dispose();
    if (this.boltSegments[0]) this.boltSegments[0].geometry.dispose();
    if (this.forkSegmentsA[0]) this.forkSegmentsA[0].geometry.dispose();
  }
}
