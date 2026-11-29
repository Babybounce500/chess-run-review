// Funkel: ein kleiner Laternengeist. Bauchige Glaslaterne mit Messingreif, Lampenschirm als Hut (zugleich Gleiter),
// kurze Beine und dehnbare Gummiarme, die immer am Körper hängen. Alles aus Grundformen gebaut.
const B = window.BABYLON;
const ARM_POINTS = 12;

export function buildHero(scene, kit) {
  const { mat, make, place } = kit;
  const root = new B.TransformNode('funkel', scene), body = new B.TransformNode('rumpf', scene); body.parent = root;
  const brass = mat('#d99a35', { glow: 0.08 }), brassDark = mat('#8a5a2a'), glass = mat('#ffa83a', { glow: 0.36 }), core = mat('#fff3c4', { unlit: true }), rubber = mat('#ff6f61', { glow: 0.16 }),
    glove = mat('#fff0d6', { glow: 0.1 }), white = mat('#f4f2ff', { glow: 0.12 }), dark = mat('#2a1636'), shade = mat('#2fc6c0', { glow: 0.18 }), shadeRim = mat('#ffe08a', { glow: 0.28 }), flame = mat('#ffd45a', { glow: 0.95 });
  core.glows = false;
  const part = (mesh, m, x, y, z, o = {}) => place(mesh, m, x, y, z, { parent: body, ...o });
  // Bauch
  part(make.ball(0.76, 14), glass, 0, 0.66, 0, { sy: 0.96, sz: 0.9 });
  part(make.cyl(0.16, 0.5, 0.62, 14), brass, 0, 0.3, 0);
  part(make.cyl(0.12, 0.46, 0.56, 14), brass, 0, 1.01, 0);
  part(make.torus(0.75, 0.05, 28), brass, 0, 0.5, 0, { sz: 0.9 });
  kit.fuse(body);
  // Gesicht: schaut leicht zur Kamera
  const face = new B.TransformNode('gesicht', scene); face.parent = body;
  const eyes = [], pupils = [];
  for (const s of [-1, 1]) {
    const e = place(make.ball(0.23, 10), white, 0.14 * s, 0.76, -0.33, { parent: face, sz: 0.55 });
    const p = place(make.ball(0.11, 8), dark, 0.15 * s, 0.76, -0.41, { parent: face, sz: 0.5 });
    eyes.push(e); pupils.push(p);
  }
  const mouth = place(make.ball(0.17, 10), dark, 0.03, 0.55, -0.36, { parent: face, sy: 0.42, sz: 0.3 });
  // Schirm (Hut) und Flamme obendrauf
  const hat = new B.TransformNode('schirm', scene); hat.parent = body; hat.position.y = 1.08;
  const cone = place(make.cyl(0.34, 0.26, 0.9, 12), shade, 0, 0.12, 0, { parent: hat });
  const rim = place(make.torus(0.9, 0.06, 24), shadeRim, 0, -0.05, 0, { parent: hat });
  place(make.ball(0.16, 8), brass, 0, 0.33, 0, { parent: hat });
  const tuft = place(make.cyl(0.3, 0.0, 0.17, 8), flame, 0, 0.52, 0, { parent: hat });
  // Beine: Stiele fest am Boden der Laterne, runde Schuhe am Ende
  const legs = [-1, 1].map((s) => {
    const hip = new B.TransformNode('bein', scene); hip.parent = body; hip.position.set(0.15 * s, 0.28, 0.05 * s);
    place(make.cyl(0.26, 0.11, 0.11, 8), brassDark, 0, -0.12, 0, { parent: hip });
    place(make.ball(0.24, 8), brass, 0.05, -0.23, 0, { parent: hip, sy: 0.6, sx: 1.25 });
    return hip;
  });
  // Gummiarme als Schläuche, jedes Bild neu geformt
  const arms = [-1, 1].map((s) => {
    const path = Array.from({ length: ARM_POINTS }, (_, i) => new B.Vector3(0.3 * s + i * 0.02 * s, 0.6 - i * 0.02, -0.05 * s));
    const tube = B.MeshBuilder.CreateTube('arm', { path, radius: 0.065, tessellation: 7, updatable: true, cap: B.Mesh.CAP_ALL }, scene);
    tube.material = rubber; tube.parent = root; tube.isPickable = false; tube.alwaysSelectAsActiveMesh = true; kit.glowing.push(tube);
    const hand = place(make.ball(0.25, 10), glove, 0, 0, 0, { parent: root, sy: 0.85 });
    const thumb = place(make.ball(0.11, 8), glove, 0.05 * s, 0.1, 0, { parent: hand });
    return { s, path, tube, hand, thumb };
  });

  function setArm(a, from, to, sag, thick) {
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
    for (let i = 0; i < ARM_POINTS; i++) {
      const t = i / (ARM_POINTS - 1), bow = Math.sin(t * Math.PI) * sag;
      a.path[i].set(from.x + dx * t - (len > 0.01 ? (dy / len) * bow * 0.3 : 0), from.y + dy * t - bow, from.z + (to.z - from.z) * t);
    }
    // Je länger gezogen, desto dünner: das macht den Gummi spürbar
    B.MeshBuilder.CreateTube('arm', { path: a.path, radius: thick, instance: a.tube });
    a.hand.position.copyFrom(to);
  }
  const from = new B.Vector3(), to = new B.Vector3();
  let turn = 1, step = 0, squash = 0, blink = 2, glideK = 0;

  // pose: { vx, vy, ground, face, gliding, sliding, wall, arm, target:{x,y}|null (relativ zu den Füßen), t, dt }
  function update(pose) {
    const { vx, vy, ground, face: dir, gliding, sliding, wall, arm, target, t, dt } = pose;
    const k = Math.min(1, dt * 14);
    turn += (dir - turn) * k;
    const speed = Math.abs(vx) / 8;
    step += dt * (4 + speed * 13) * (ground && speed > 0.08 ? 1 : 0);
    squash *= Math.exp(-dt * 11);
    const air = ground ? 0 : Math.max(-0.12, Math.min(0.16, vy * 0.011));
    const idle = ground && speed < 0.08 ? Math.sin(t * 3) * 0.018 : 0;
    const sy = 1 + air * (gliding ? 0 : 1) - squash + idle;
    body.scaling.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    body.position.y = ground && speed > 0.08 ? Math.abs(Math.sin(step)) * 0.09 * speed : 0;
    const swing = arm && arm.mode === 'ring' ? -arm.th * 0.55 : 0;
    body.rotation.z = swing || (ground ? -vx * 0.018 : -vx * 0.01) + (sliding ? wall * 0.14 : 0);
    face.rotation.y = -turn * 0.5;
    hat.rotation.z = Math.sin(t * 2.3) * 0.04 + vx * 0.012;
    glideK += ((gliding ? 1 : 0) - glideK) * Math.min(1, dt * 18);
    hat.position.y = 1.08 + glideK * 0.55;
    cone.scaling.set(1 + glideK * 1.35, 1 - glideK * 0.35, 1 + glideK * 1.0); rim.scaling.set(cone.scaling.x, 1, cone.scaling.z);
    tuft.scaling.y = 1 + Math.sin(t * 17) * 0.14 + Math.sin(t * 29) * 0.08; tuft.rotation.z = -vx * 0.05 + Math.sin(t * 9) * 0.08;
    blink -= dt; const lid = blink < 0.12 ? 0.12 : 1; if (blink < 0) blink = 1.6 + Math.abs(Math.sin(t * 7.3)) * 2.4;
    eyes.forEach((e) => { e.scaling.y = lid; }); pupils.forEach((p) => { p.scaling.y = lid; p.position.x = (p.position.x > 0 ? 0.15 : -0.15) + turn * 0.025; p.position.y = 0.76 + Math.max(-0.03, Math.min(0.03, vy * 0.004)); });
    mouth.scaling.y = !ground && !gliding ? 0.9 : arm ? 0.7 : 0.42;
    legs.forEach((l, i) => {
      const s = i ? 1 : -1;
      l.rotation.z = ground ? (speed > 0.08 ? Math.sin(step + i * Math.PI) * 0.95 * speed * Math.sign(vx || 1) : 0) : gliding ? s * 0.22 + Math.sin(t * 6 + i) * 0.15 : s * 0.3 - vy * 0.012;
    });
    for (const a of arms) {
      const front = a.s === (turn >= 0 ? 1 : -1);
      from.set(0.31 * a.s, 0.66 + body.position.y, -0.06);
      let sag = 0.16, thick = 0.065;
      if (gliding) { to.set(0.85 * a.s, 1.62 + Math.sin(t * 8 + a.s) * 0.03, -0.1); sag = -0.12; }
      else if (target && (front || (arm && arm.mode === 'ring' && false))) {
        to.set(target.x, target.y, -0.35); from.z = -0.2;
        const len = Math.hypot(to.x - from.x, to.y - from.y);
        sag = arm.mode === 'punch' ? Math.sin(arm.t * 1.4) * 0.12 : arm.mode === 'pull' && !arm.moving ? 0.1 : 0;
        thick = Math.max(0.038, 0.075 - len * 0.008);
      } else if (sliding && a.s === wall) { to.set(0.42 * wall, 1.25, -0.2); sag = -0.1; }
      else if (!ground) { to.set(0.68 * a.s - vx * 0.02, 0.82 - vy * 0.022, -0.12 * a.s); sag = 0.08; }
      else { const w = speed > 0.08 ? Math.sin(step + (a.s > 0 ? Math.PI : 0)) * speed : 0; to.set(0.52 * a.s + w * 0.42 - vx * 0.025, 0.33 + Math.abs(w) * 0.2 + body.position.y + idle, -0.14 * a.s); sag = 0.12; }
      setArm(a, from, to, sag, thick);
      a.hand.scaling.setAll(target && front && arm.mode === 'punch' ? 1.45 : 1);
    }
  }
  return { root, update, land: (v) => { squash = Math.min(0.34, v * 0.018); }, bounce: () => { squash = -0.28; } };
}
