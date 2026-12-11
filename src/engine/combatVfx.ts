import * as THREE from 'three';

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

const POOL_SIZE = 160;
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();

export class CombatVfxManager {
  public readonly group = new THREE.Group();
  private particles: ParticleSlot[] = [];
  private instanced: THREE.InstancedMesh;
  private particleGeo: THREE.DodecahedronGeometry;
  private particleMat: THREE.MeshStandardMaterial;

  // Shockwave ring (hammer & heavy impact)
  private shockwaveMesh: THREE.Mesh;
  private shockwaveMat: THREE.MeshBasicMaterial;
  private shockwaveLife = 0;
  private shockwaveMax = 0.45;

  // Sword slash arc
  private slashMesh: THREE.Mesh;
  private slashMat: THREE.MeshBasicMaterial;
  private slashLife = 0;
  private slashMax = 0.28;

  // Lightning strike bolt + flash
  private boltGroup = new THREE.Group();
  private boltSegments: THREE.Mesh[] = [];
  private boltMat: THREE.MeshBasicMaterial;
  private boltLight: THREE.PointLight | null = null;
  private boltLife = 0;
  private boltMax = 0.36;

  private cursor = 0;

  constructor(isSoftwareGl: boolean) {
    this.particleGeo = new THREE.DodecahedronGeometry(0.085, 0);
    this.particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.4,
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

    // Shockwave ring
    const ringGeo = new THREE.RingGeometry(0.35, 0.55, 28);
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

    // Sword slash arc
    const slashGeo = new THREE.RingGeometry(0.62, 1.08, 24, 1, -Math.PI * 0.45, Math.PI * 0.9);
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

    // Lightning bolt segments
    this.boltMat = new THREE.MeshBasicMaterial({
      color: 0x9be7ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const segGeo = new THREE.CylinderGeometry(0.055, 0.08, 1, 6);
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(segGeo, this.boltMat);
      this.boltSegments.push(seg);
      this.boltGroup.add(seg);
    }
    this.boltGroup.visible = false;
    this.group.add(this.boltGroup);

    if (!isSoftwareGl) {
      this.boltLight = new THREE.PointLight(0x7fd8ff, 0, 14, 1.5);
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
    slot.rotVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    slot.scale = scale;
    slot.gravity = gravity;
    slot.color.setHex(colorHex);
  }

  public spawnFootDust(pos: THREE.Vector3): void {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 0.8;
      this.spawnParticle(
        new THREE.Vector3(pos.x, pos.y + 0.06, pos.z),
        new THREE.Vector3(Math.cos(a) * spd, 0.7 + Math.random() * 0.6, Math.sin(a) * spd),
        0x7a746a,
        0.55 + Math.random() * 0.4,
        0.32 + Math.random() * 0.14,
        2.5
      );
    }
  }

  public triggerSwordStrike(origin: THREE.Vector3, yaw: number, victimHex: number): void {
    this.slashLife = this.slashMax;
    this.slashMesh.position.set(origin.x, origin.y + 0.95, origin.z);
    this.slashMesh.rotation.set(0.32, yaw - Math.PI / 2, 0.25);
    this.slashMesh.scale.setScalar(1);
    this.slashMesh.visible = true;

    // Metallic sparks + shattered armor fragments
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      const isSpark = i < 14;
      this.spawnParticle(
        new THREE.Vector3(origin.x, origin.y + 0.85, origin.z),
        new THREE.Vector3(Math.cos(a) * spd, 2.2 + Math.random() * 4.2, Math.sin(a) * spd),
        isSpark ? 0xffd275 : victimHex,
        isSpark ? 0.5 + Math.random() * 0.45 : 0.9 + Math.random() * 0.7,
        0.45 + Math.random() * 0.35,
        14
      );
    }
  }

  public triggerHammerSmash(origin: THREE.Vector3, victimHex: number): void {
    this.shockwaveLife = this.shockwaveMax;
    this.shockwaveMesh.position.set(origin.x, origin.y + 0.04, origin.z);
    this.shockwaveMesh.scale.setScalar(0.6);
    this.shockwaveMat.color.setHex(0xdcb878);
    this.shockwaveMesh.visible = true;

    // Heavy stone splinters & debris
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 5.2;
      const isStone = i % 2 === 0;
      this.spawnParticle(
        new THREE.Vector3(origin.x, origin.y + 0.3, origin.z),
        new THREE.Vector3(Math.cos(a) * spd, 3.2 + Math.random() * 5.0, Math.sin(a) * spd),
        isStone ? 0x8f8779 : victimHex,
        0.8 + Math.random() * 0.9,
        0.55 + Math.random() * 0.35,
        16
      );
    }
  }

  public triggerLightningSpell(origin: THREE.Vector3, victimHex: number): void {
    this.boltLife = this.boltMax;
    this.boltGroup.visible = true;

    this.shockwaveLife = this.shockwaveMax;
    this.shockwaveMesh.position.set(origin.x, origin.y + 0.04, origin.z);
    this.shockwaveMesh.scale.setScalar(0.5);
    this.shockwaveMat.color.setHex(0x88e4ff);
    this.shockwaveMesh.visible = true;

    // Build jagged sky-to-target bolt
    let prevX = origin.x + (Math.random() - 0.5) * 0.8;
    let prevY = origin.y + 11.5;
    let prevZ = origin.z + (Math.random() - 0.5) * 0.8;
    const steps = this.boltSegments.length;

    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps;
      const jitter = (1 - t) * 0.95;
      const nextX = origin.x + (i === steps - 1 ? 0 : (Math.random() - 0.5) * jitter);
      const nextY = THREE.MathUtils.lerp(origin.y + 11.5, origin.y + 0.35, t);
      const nextZ = origin.z + (i === steps - 1 ? 0 : (Math.random() - 0.5) * jitter);

      pA.set(prevX, prevY, prevZ);
      pB.set(nextX, nextY, nextZ);
      dir.subVectors(pB, pA);
      const len = dir.length();
      dir.normalize();

      const seg = this.boltSegments[i];
      seg.position.copy(pA).addScaledVector(dir, len * 0.5);
      seg.quaternion.setFromUnitVectors(up, dir);
      seg.scale.set(1, len * 1.05, 1);

      prevX = nextX;
      prevY = nextY;
      prevZ = nextZ;
    }

    if (this.boltLight) {
      this.boltLight.position.set(origin.x, origin.y + 2.2, origin.z);
      this.boltLight.intensity = 18;
    }

    // Electric arcs & vaporized shards
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.8;
      const isArc = i < 18;
      this.spawnParticle(
        new THREE.Vector3(origin.x, origin.y + 0.65, origin.z),
        new THREE.Vector3(Math.cos(a) * spd, 1.8 + Math.random() * 5.2, Math.sin(a) * spd),
        isArc ? 0x8ae6ff : victimHex,
        isArc ? 0.55 + Math.random() * 0.45 : 0.85 + Math.random() * 0.65,
        0.4 + Math.random() * 0.35,
        10
      );
    }
  }

  public isActive(): boolean {
    if (this.shockwaveLife > 0 || this.slashLife > 0 || this.boltLife > 0) return true;
    return this.particles.some((p) => p.active);
  }

  public update(dt: number): void {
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
      if (p.pos.y < 0.28) {
        p.pos.y = 0.28;
        p.vel.y *= -0.35;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const t = p.life / p.maxLife;
      const s = p.scale * (0.3 + 0.7 * t);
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

    if (this.shockwaveLife > 0) {
      this.shockwaveLife = Math.max(0, this.shockwaveLife - dt);
      const p = 1 - this.shockwaveLife / this.shockwaveMax;
      const sc = 0.6 + p * 3.8;
      this.shockwaveMesh.scale.set(sc, 1, sc);
      this.shockwaveMat.opacity = (1 - p) * 0.85;
      if (this.shockwaveLife === 0) this.shockwaveMesh.visible = false;
    }

    if (this.slashLife > 0) {
      this.slashLife = Math.max(0, this.slashLife - dt);
      const p = 1 - this.slashLife / this.slashMax;
      this.slashMesh.rotation.y += dt * 7.5;
      this.slashMesh.scale.setScalar(0.9 + p * 0.7);
      this.slashMat.opacity = (1 - p) * 0.92;
      if (this.slashLife === 0) this.slashMesh.visible = false;
    }

    if (this.boltLife > 0) {
      this.boltLife = Math.max(0, this.boltLife - dt);
      const p = this.boltLife / this.boltMax;
      this.boltMat.opacity = p;
      if (this.boltLight) {
        this.boltLight.intensity = p * 18;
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
    this.shockwaveMesh.geometry.dispose();
    this.shockwaveMat.dispose();
    this.slashMesh.geometry.dispose();
    this.slashMat.dispose();
    this.boltMat.dispose();
    if (this.boltSegments[0]) this.boltSegments[0].geometry.dispose();
  }
}
