// Die Bewohner der Grotte: Murkel, Stachling und Hüpfling. Eigene Figuren aus Grundformen.
// Lesbar auf den ersten Blick: der Stachling zittert und glüht, bevor die Stacheln kommen; der Hüpfling duckt sich.
const B = window.BABYLON;

export function buildFoe(scene, kit, f, i) {
  const { mat, make, place } = kit;
  const root = new B.TransformNode('gegner' + i, scene), body = new B.TransformNode('gegnerrumpf' + i, scene), face = new B.TransformNode('gegnergesicht' + i, scene);
  body.parent = root; face.parent = body;
  const white = mat('#fff6f0', { glow: 0.25 }), dark = mat('#1c1024');
  const eyes = (y, z, gap, size) => { for (const s of [-1, 1]) { place(make.ball(size, 8), white, s * gap, y, z, { parent: face, sz: 0.55 }); place(make.ball(size * 0.45, 6), dark, s * gap + 0.03, y - 0.01, z - size * 0.3, { parent: face, sz: 0.5 }); } };
  let spikes = null, flash = null, feet = [];
  if (f.type === 'murkel') {
    const skin = mat('#8a4fd0', { glow: 0.22 }), belly = mat('#ffb0e0', { glow: 0.2 });
    place(make.ball(1, 12), skin, 0, 0.46, 0, { parent: body, sy: 0.76, sz: 0.85 });
    place(make.ball(0.62, 10), belly, 0.05, 0.3, -0.2, { parent: body, sy: 0.55, sz: 0.7 });
    place(make.cyl(0.28, 0.04, 0.07, 5), mat('#4ad08a', { glow: 0.2 }), 0, 0.92, 0, { parent: body, rz: 0.3 });
    place(make.ball(0.22, 6), mat('#7affb0', { glow: 0.5 }), -0.08, 1.05, 0, { parent: body, sy: 0.4, rz: 0.3 });
    eyes(0.57, -0.42, 0.18, 0.26);
    for (const s of [-1, 1]) place(make.box(0.26, 0.06, 0.05), dark, s * 0.19, 0.76, -0.45, { parent: face, rz: -s * 0.35 });
    feet = [-1, 1].map((s) => place(make.ball(0.3, 8), mat('#4a2a70'), s * 0.26, 0.08, -0.05, { parent: root, sy: 0.55 }));
  } else if (f.type === 'stachel') {
    const shell = mat('#2a8aa0', { glow: 0.16 }), skin = mat('#bfe8d8', { glow: 0.14 }), tip = mat('#ffd45a', { glow: 0.75 });
    place(make.ball(1.02, 12), shell, 0, 0.44, 0.04, { parent: body, sy: 0.72, sz: 0.85 });
    place(make.cyl(0.18, 1.06, 1.0, 14), skin, 0, 0.2, 0.02, { parent: body, sz: 0.82 });
    eyes(0.4, -0.45, 0.16, 0.22);
    spikes = new B.TransformNode('stacheln' + i, scene); spikes.parent = body; spikes.position.y = 0.44;
    for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.42; place(make.cyl(0.55, 0, 0.2, 6), tip, Math.sin(a) * 0.62, Math.cos(a) * 0.46, -0.05, { parent: spikes, rz: -a }); }
    flash = place(make.torus(1.5, 0.05, 24), mat('#ff7a3a', { glow: 0.9 }), 0, 0.5, -0.1, { parent: root, rx: Math.PI / 2 });
    feet = [-1, 1].map((s) => place(make.ball(0.28, 8), mat('#17566a'), s * 0.3, 0.07, -0.05, { parent: root, sy: 0.5 }));
  } else {
    const skin = mat('#b8e04a', { glow: 0.18 }), throat = mat('#fff09a', { glow: 0.3 });
    place(make.ball(0.98, 12), skin, 0, 0.36, 0, { parent: body, sy: 0.64, sz: 0.8 });
    place(make.ball(0.6, 10), throat, 0, 0.24, -0.22, { parent: body, sy: 0.5, sz: 0.6 });
    for (const s of [-1, 1]) place(make.ball(0.34, 10), skin, s * 0.25, 0.68, -0.05, { parent: body });
    eyes(0.72, -0.2, 0.25, 0.25);
    feet = [-1, 1].map((s) => place(make.ball(0.42, 8), mat('#6a9a2a'), s * 0.42, 0.1, 0.05, { parent: root, sy: 0.45 }));
  }
  kit.fuse(body);
  if (spikes) kit.fuse(spikes);
  let gone = 0;
  // st: Ergebnis von foeAt; defeated: Sekunden seit dem Vertreiben (oder -1); t: Zeit fürs Zappeln
  function update(st, defeated, t) {
    if (defeated >= 0) {
      gone = defeated;
      if (gone > 0.55) { root.setEnabled(false); return; }
      root.setEnabled(true);
      root.rotation.z = gone * 14; root.scaling.setAll(Math.max(0.05, 1 - gone * 1.7)); root.position.y += 0.07;
      return;
    }
    root.setEnabled(true); root.rotation.z = 0; root.scaling.setAll(1);
    const shake = st.warn ? Math.sin(t * 60) * 0.07 : 0;
    root.position.set(st.x + st.w / 2 + shake, st.y, 0);
    face.rotation.y = -st.dir * 0.4;
    const walk = f.type === 'huepfer' ? 0 : Math.sin(t * 9 + i);
    body.position.y = Math.abs(walk) * 0.05;
    const sq = st.crouch ? 0.62 + Math.sin(t * 40) * 0.03 : st.air ? 1.22 : 1;
    body.scaling.set(1 / Math.sqrt(sq), sq, 1);
    feet.forEach((m, k) => { const s = k ? 1 : -1; m.position.y = 0.08 + Math.max(0, walk * s) * 0.14; if (f.type === 'huepfer') m.position.y = st.air ? -0.08 : 0.1; });
    if (spikes) {
      const out = st.spiky ? 1.18 : st.warn ? 0.72 + Math.sin(t * 24) * 0.08 : 0.35;
      spikes.scaling.setAll(out);
      flash.setEnabled(st.warn); flash.scaling.setAll(1 + Math.sin(t * 18) * 0.12);
    }
  }
  return { root, update };
}
