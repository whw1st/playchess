import * as THREE from 'three';

/**
 * Rich, distinct 3D Attack VFX Factory for all 6 Medieval Chess Piece Types:
 * - Pawn ('p'):   Cross-Slash + Full-Body Glowing Sword Pierce + Exit Spark Geyser
 * - Bishop ('b'): Charged Longbow Arrow Flight + Sonic Wind Rings + Starburst Impale
 * - Knight ('n'): Rearing Hoof Trample + Cracked-Earth Shockwaves + Flying Stone Shards
 * - Rook ('r'):   Siege Ram Fiery Explosion Sphere + Twin Blast Rings + Ember Storm
 * - Queen ('q'):  Sovereign's Arcane Sky-Beam Pillar + Spinning Rune Circle + Stardust
 * - King ('k'):   Royal Scepter Jagged 3D Lightning Bolt + Imperial Golden Dome + Electric Sparks
 */

function makeParticles(parent, count, originFn, velFn, colorFn, geom, size = 1) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorFn(i),
      transparent: true,
      opacity: 1.0,
    });
    const mesh = new THREE.Mesh(geom, mat);
    const pos = originFn(i);
    mesh.position.copy(pos);
    mesh.scale.setScalar(size);
    const vel = velFn(i);
    parent.add(mesh);
    list.push({
      mesh,
      vx: vel.x,
      vy: vel.y,
      vz: vel.z,
      spin: (Math.random() - 0.5) * 14,
      baseScale: size,
    });
  }
  return list;
}

/**
 * 1. PAWN: Cross-slash + directional exit geyser of crimson & gold sparks
 */
export function createPawnPierceVFX(vfxGroup, victimPos, dirVec, attackerColor) {
  const fx = new THREE.Group();
  fx.position.set(victimPos.x, 0.05, victimPos.z);
  vfxGroup.add(fx);

  const mainColor = attackerColor === 'w' ? 0x62d4ff : 0xff3b47;
  const yaw = Math.atan2(-dirVec.x, -dirVec.z);

  // Double X cross-slash arcs
  const slash1 = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.60, 28, 1, 0, Math.PI * 1.1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, side: THREE.DoubleSide, depthWrite: false })
  );
  slash1.position.y = 0.54;
  slash1.rotation.set(0.45, yaw, 0.65);

  const slash2 = new THREE.Mesh(
    new THREE.RingGeometry(0.30, 0.56, 28, 1, 0, Math.PI * 1.1),
    new THREE.MeshBasicMaterial({ color: mainColor, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
  );
  slash2.position.y = 0.54;
  slash2.rotation.set(-0.45, yaw, -0.65);
  fx.add(slash1, slash2);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.34, 32),
    new THREE.MeshBasicMaterial({ color: mainColor, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  fx.add(ring);

  const particles = makeParticles(
    fx,
    46,
    (i) => new THREE.Vector3(i < 28 ? dirVec.x * 0.16 : 0, 0.48 + (Math.random() - 0.5) * 0.22, i < 28 ? dirVec.z * 0.16 : 0),
    (i) => {
      if (i < 28) {
        const sp = 2.8 + Math.random() * 3.4;
        return new THREE.Vector3(
          dirVec.x * sp + (Math.random() - 0.5) * 1.2,
          1.2 + Math.random() * 2.5,
          dirVec.z * sp + (Math.random() - 0.5) * 1.2
        );
      }
      const a = Math.random() * Math.PI * 2;
      const sp = 1.4 + Math.random() * 2.4;
      return new THREE.Vector3(Math.cos(a) * sp, 1.6 + Math.random() * 2.8, Math.sin(a) * sp);
    },
    (i) => (i < 28 ? (i % 3 === 0 ? 0xffd166 : 0xff2a38) : mainColor),
    new THREE.OctahedronGeometry(0.06, 0)
  );

  return {
    group: fx,
    elapsed: 0,
    duration: 0.95,
    update(dt, p) {
      ring.scale.setScalar(1 + p * 3.5);
      ring.material.opacity = (1 - p) * 0.92;
      const sp = Math.min(p * 2.2, 1);
      slash1.scale.setScalar(0.85 + sp * 1.5);
      slash2.scale.setScalar(0.85 + sp * 1.5);
      slash1.rotation.z += dt * 7.5;
      slash2.rotation.z -= dt * 7.5;
      slash1.material.opacity = Math.max(0, 1 - sp);
      slash2.material.opacity = Math.max(0, 1 - sp);
      updateParticleList(particles, dt, p, 8.0);
    },
  };
}

/**
 * 2. BISHOP (ARCHER): 3D Flying Feathered Arrow + Sonic Wind Rings + Impact Starburst
 */
export function createFlyingArrowMesh(attackerColor) {
  const arrow = new THREE.Group();
  const accent = attackerColor === 'w' ? 0x52e0ff : 0xff5263;

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8),
    new THREE.MeshStandardMaterial({ color: 0xc29258, roughness: 0.6 })
  );
  shaft.rotation.x = Math.PI / 2;
  arrow.add(shaft);

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.036, 0.14, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  tip.rotation.x = -Math.PI / 2;
  tip.position.z = -0.40;
  arrow.add(tip);

  const fletch = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.075, 0.14),
    new THREE.MeshBasicMaterial({ color: accent })
  );
  fletch.position.z = 0.30;
  arrow.add(fletch);

  // Glowing comet energy trail behind the flying arrow
  const trail = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 1.35, 10),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.62, depthWrite: false })
  );
  trail.rotation.x = -Math.PI / 2;
  trail.position.z = 0.72;
  arrow.add(trail);

  return arrow;
}

export function createSonicWindRingVFX(vfxGroup, pos, yaw, color) {
  const fx = new THREE.Group();
  fx.position.copy(pos);
  fx.rotation.y = yaw;
  vfxGroup.add(fx);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.09, 0.18, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  fx.add(ring);

  return {
    group: fx,
    elapsed: 0,
    duration: 0.42,
    update(dt, p) {
      ring.scale.setScalar(1 + p * 3.0);
      ring.material.opacity = (1 - p) * 0.82;
    },
  };
}

export function createArrowImpactVFX(vfxGroup, victimPos, dirVec, attackerColor) {
  const fx = new THREE.Group();
  fx.position.set(victimPos.x, 0.05, victimPos.z);
  vfxGroup.add(fx);

  const windColor = attackerColor === 'w' ? 0x52e5ff : 0xff5263;
  const gold = 0xffe066;

  // Expanding starburst ring + vertical impact flash
  const ring1 = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.32, 32),
    new THREE.MeshBasicMaterial({ color: windColor, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ring1.rotation.x = -Math.PI / 2;

  const burstSphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.26, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, wireframe: true })
  );
  burstSphere.position.y = 0.56;
  fx.add(ring1, burstSphere);

  const particles = makeParticles(
    fx,
    42,
    () => new THREE.Vector3(0, 0.54, 0),
    (i) => {
      if (i < 24) {
        const sp = 3.2 + Math.random() * 3.5;
        return new THREE.Vector3(
          dirVec.x * sp + (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 2.2,
          dirVec.z * sp + (Math.random() - 0.5) * 1.4
        );
      }
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 2.6;
      return new THREE.Vector3(Math.cos(a) * sp, 1.4 + Math.random() * 2.6, Math.sin(a) * sp);
    },
    (i) => (i % 3 === 0 ? gold : i % 2 === 0 ? windColor : 0xff3b47),
    new THREE.TetrahedronGeometry(0.065, 0)
  );

  return {
    group: fx,
    elapsed: 0,
    duration: 0.9,
    update(dt, p) {
      ring1.scale.setScalar(1 + p * 3.8);
      ring1.material.opacity = (1 - p) * 0.9;
      burstSphere.scale.setScalar(1 + p * 2.8);
      burstSphere.rotation.y += dt * 8;
      burstSphere.material.opacity = Math.max(0, 1 - p * 1.8);
      updateParticleList(particles, dt, p, 7.2);
    },
  };
}

/**
 * 3. KNIGHT (WARHORSE): Rearing Hoof Trample + Cracked-Earth Dual Shockwaves + Stone Shard Eruption
 */
export function createHoofTrampleVFX(vfxGroup, victimPos) {
  const fx = new THREE.Group();
  fx.position.set(victimPos.x, 0.04, victimPos.z);
  vfxGroup.add(fx);

  const ringOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.44, 36),
    new THREE.MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ringOuter.rotation.x = -Math.PI / 2;

  const ringInner = new THREE.Mesh(
    new THREE.RingGeometry(0.10, 0.24, 36),
    new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.01;
  fx.add(ringOuter, ringInner);

  // Radial jagged earth-crack spikes popping up around impact
  const spikes = [];
  const spikeGeom = new THREE.ConeGeometry(0.08, 0.42, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sp = new THREE.Mesh(
      spikeGeom,
      new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9, transparent: true, opacity: 0.95 })
    );
    sp.position.set(Math.cos(a) * 0.42, 0.12, Math.sin(a) * 0.42);
    sp.rotation.z = -Math.cos(a) * 0.35;
    sp.rotation.x = Math.sin(a) * 0.35;
    fx.add(sp);
    spikes.push(sp);
  }

  const particles = makeParticles(
    fx,
    40,
    () => new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.12, (Math.random() - 0.5) * 0.4),
    () => {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 2.8;
      return new THREE.Vector3(Math.cos(a) * sp, 2.4 + Math.random() * 3.0, Math.sin(a) * sp);
    },
    (i) => (i % 3 === 0 ? 0xffd54f : i % 2 === 0 ? 0xa1887f : 0xff8a65),
    new THREE.DodecahedronGeometry(0.065, 0)
  );

  return {
    group: fx,
    elapsed: 0,
    duration: 1.0,
    update(dt, p) {
      ringOuter.scale.setScalar(1 + p * 4.2);
      ringOuter.material.opacity = (1 - p) * 0.9;
      ringInner.scale.setScalar(1 + p * 2.6);
      ringInner.material.opacity = (1 - p) * 0.85;
      const spikeY = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
      for (const sp of spikes) {
        sp.scale.y = Math.max(0.01, spikeY);
        sp.material.opacity = 1 - p;
      }
      updateParticleList(particles, dt, p, 9.2);
    },
  };
}

/**
 * 4. ROOK (SIEGE CHARIOT): Fiery Ram Explosion Sphere + Twin Blast Rings + Ember Storm
 */
export function createChariotBlastVFX(vfxGroup, victimPos) {
  const fx = new THREE.Group();
  fx.position.set(victimPos.x, 0.05, victimPos.z);
  vfxGroup.add(fx);

  const fireball = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xff6d24, transparent: true, opacity: 0.92, depthWrite: false })
  );
  fireball.position.y = 0.42;

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff176, transparent: true, opacity: 0.98, depthWrite: false })
  );
  core.position.y = 0.42;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.20, 0.45, 36),
    new THREE.MeshBasicMaterial({ color: 0xff5722, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  fx.add(fireball, core, ring);

  const particles = makeParticles(
    fx,
    52,
    () => new THREE.Vector3(0, 0.38, 0),
    () => {
      const a = Math.random() * Math.PI * 2;
      const sp = 2.0 + Math.random() * 3.6;
      return new THREE.Vector3(Math.cos(a) * sp, 1.8 + Math.random() * 3.4, Math.sin(a) * sp);
    },
    (i) => (i % 3 === 0 ? 0xfff176 : i % 2 === 0 ? 0xff7043 : 0xd84315),
    new THREE.BoxGeometry(0.075, 0.075, 0.075)
  );

  return {
    group: fx,
    elapsed: 0,
    duration: 1.05,
    update(dt, p) {
      const blast = Math.min(p * 2.2, 1);
      fireball.scale.setScalar(1 + blast * 3.2);
      fireball.material.opacity = Math.max(0, (1 - blast) * 0.88);
      core.scale.setScalar(1 + blast * 2.2);
      core.material.opacity = Math.max(0, 1 - blast * 1.3);
      ring.scale.setScalar(1 + p * 4.4);
      ring.material.opacity = (1 - p) * 0.92;
      updateParticleList(particles, dt, p, 7.6);
    },
  };
}

/**
 * 5. QUEEN (WESTERN QUEEN): Sovereign's Vertical Arcane Sky-Beam Pillar + Spinning Rune Circle + Stardust
 */
export function createQueenArcaneVFX(vfxGroup, victimPos, attackerColor) {
  const fx = new THREE.Group();
  fx.position.set(victimPos.x, 0.03, victimPos.z);
  vfxGroup.add(fx);

  const primary = attackerColor === 'w' ? 0xf5d061 : 0xc77dff;
  const secondary = attackerColor === 'w' ? 0xffffff : 0xff66c4;

  // Vertical Pillar of Royal Light from the Sky!
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 7.5, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 3.75;

  const innerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 7.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: secondary, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  innerBeam.position.y = 3.75;

  // Spinning royal arcane rune ring on the ground
  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.50, 6),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  runeRing.rotation.x = -Math.PI / 2;

  const risingRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.03, 10, 28),
    new THREE.MeshBasicMaterial({ color: secondary, transparent: true, opacity: 0.9, depthWrite: false })
  );
  risingRing.rotation.x = Math.PI / 2;
  fx.add(beam, innerBeam, runeRing, risingRing);

  const particles = makeParticles(
    fx,
    46,
    () => {
      const a = Math.random() * Math.PI * 2;
      const r = 0.15 + Math.random() * 0.35;
      return new THREE.Vector3(Math.cos(a) * r, Math.random() * 1.6, Math.sin(a) * r);
    },
    () => new THREE.Vector3((Math.random() - 0.5) * 1.4, 2.2 + Math.random() * 3.0, (Math.random() - 0.5) * 1.4),
    (i) => (i % 2 === 0 ? primary : secondary),
    new THREE.OctahedronGeometry(0.055, 0)
  );

  return {
    group: fx,
    elapsed: 0,
    duration: 1.05,
    update(dt, p) {
      const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
      beam.scale.set(1 + p * 0.5, 1, 1 + p * 0.5);
      beam.material.opacity = Math.max(0, fade * 0.68);
      innerBeam.scale.set(Math.max(0.05, 1 - p * 0.8), 1, Math.max(0.05, 1 - p * 0.8));
      innerBeam.material.opacity = Math.max(0, fade * 0.95);
      runeRing.rotation.z += dt * 4.5;
      runeRing.scale.setScalar(1 + p * 1.2);
      runeRing.material.opacity = (1 - p) * 0.9;
      risingRing.position.y = p * 2.8;
      risingRing.scale.setScalar(1 + p * 1.4);
      risingRing.material.opacity = (1 - p) * 0.85;
      updateParticleList(particles, dt, p, 1.2); // floating stardust!
    },
  };
}

/**
 * 6. KING (WESTERN KING): Royal Scepter Jagged 3D Lightning Bolt + Imperial Golden Shockwave Dome
 */
export function createKingThunderVFX(vfxGroup, victimPos) {
  const fx = new THREE.Group();
  fx.position.set(victimPos.x, 0.04, victimPos.z);
  vfxGroup.add(fx);

  // Jagged 3D Lightning Bolt from sky straight into the victim
  const boltPts = [
    new THREE.Vector3(0.35, 6.5, -0.2),
    new THREE.Vector3(-0.22, 4.9, 0.18),
    new THREE.Vector3(0.26, 3.3, -0.15),
    new THREE.Vector3(-0.18, 1.9, 0.12),
    new THREE.Vector3(0.0, 0.35, 0.0),
  ];
  const boltCurve = new THREE.CatmullRomCurve3(boltPts);
  const bolt = new THREE.Mesh(
    new THREE.TubeGeometry(boltCurve, 24, 0.065, 8, false),
    new THREE.MeshBasicMaterial({ color: 0xfff9c4, transparent: true, opacity: 1.0 })
  );
  const boltGlow = new THREE.Mesh(
    new THREE.TubeGeometry(boltCurve, 24, 0.15, 8, false),
    new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.55, depthWrite: false })
  );

  // Imperial Golden Shockwave Dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
  );

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.40, 36),
    new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  fx.add(bolt, boltGlow, dome, ring);

  const particles = makeParticles(
    fx,
    50,
    () => new THREE.Vector3(0, 0.45, 0),
    () => {
      const a = Math.random() * Math.PI * 2;
      const sp = 2.0 + Math.random() * 3.6;
      return new THREE.Vector3(Math.cos(a) * sp, 1.8 + Math.random() * 3.5, Math.sin(a) * sp);
    },
    (i) => (i % 3 === 0 ? 0xffffff : i % 2 === 0 ? 0xffd54f : 0x4fc3f7),
    new THREE.OctahedronGeometry(0.06, 0)
  );

  return {
    group: fx,
    elapsed: 0,
    duration: 1.0,
    update(dt, p) {
      const boltFade = Math.max(0, 1 - p * 2.5);
      bolt.material.opacity = boltFade;
      boltGlow.material.opacity = boltFade * 0.55;
      dome.scale.setScalar(1 + p * 3.6);
      dome.material.opacity = Math.max(0, (1 - p * 1.25) * 0.65);
      ring.scale.setScalar(1 + p * 4.5);
      ring.material.opacity = (1 - p) * 0.92;
      updateParticleList(particles, dt, p, 7.8);
    },
  };
}

function updateParticleList(particles, dt, p, gravity) {
  for (const pt of particles) {
    pt.vy -= gravity * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y = Math.max(0.02, pt.mesh.position.y + pt.vy * dt);
    pt.mesh.position.z += pt.vz * dt;
    pt.mesh.rotation.x += pt.spin * dt;
    pt.mesh.rotation.y += pt.spin * dt;
    const s = Math.max(0.01, (1 - p) * pt.baseScale);
    pt.mesh.scale.setScalar(s);
    pt.mesh.material.opacity = 1 - p;
  }
}

/**
 * PAWN PROMOTION: Golden Ascending Holy Pillar + Spinning Halo + Rising Gold Sparks
 */
export function createPromotionVFX(vfxGroup, pos) {
  const fx = new THREE.Group();
  fx.position.set(pos.x, 0.03, pos.z);
  vfxGroup.add(fx);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.44, 6.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd564,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pillar.position.y = 3.1;

  const halo1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.032, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.95, depthWrite: false })
  );
  halo1.rotation.x = Math.PI / 2;

  const halo2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.025, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xffca3a, transparent: true, opacity: 0.9, depthWrite: false })
  );
  halo2.rotation.x = Math.PI / 2;

  fx.add(pillar, halo1, halo2);

  const particles = makeParticles(
    fx,
    40,
    () => {
      const a = Math.random() * Math.PI * 2;
      const r = 0.14 + Math.random() * 0.34;
      return new THREE.Vector3(Math.cos(a) * r, 0.1 + Math.random() * 0.6, Math.sin(a) * r);
    },
    () => new THREE.Vector3((Math.random() - 0.5) * 0.9, 2.2 + Math.random() * 2.4, (Math.random() - 0.5) * 0.9),
    (i) => (i % 2 === 0 ? 0xffe066 : 0xffffff),
    new THREE.OctahedronGeometry(0.052, 0)
  );

  return {
    group: fx,
    elapsed: 0,
    duration: 1.35,
    update(dt, p) {
      const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
      pillar.material.opacity = Math.max(0, fade * 0.72);
      pillar.scale.set(1 + p * 0.35, 1, 1 + p * 0.35);
      halo1.position.y = p * 2.4;
      halo1.rotation.z += dt * 4;
      halo1.material.opacity = Math.max(0, (1 - p) * 0.95);
      halo2.position.y = Math.max(0, (p - 0.15) * 2.6);
      halo2.rotation.z -= dt * 5;
      halo2.material.opacity = Math.max(0, (1 - p) * 0.9);
      updateParticleList(particles, dt, p, 0.4);
    },
  };
}
