export default {
  id: 'solseco',
  name: 'Sol Seco',
  description: 'Weite Wüstenstraßen, niedrige Häuser und heiße Tage.',
  themes: ['noon', 'desertnight'],
  seed: 20261202,
  kind: 'desert',
  map: { half: 300, edge: 296, theme: 'noon', ground: '#c8a66f', waterColor: '#1f6f93' },
  roads: {
    vRoads: 7, hRoads: 6, vFrom: -250, vTo: 250, hFrom: -220, hTo: 220,
    road: 16, avenue: 24, beachRoad: 16, sidewalk: 5, alley: 6, merges: 2, curbCars: 18
  },
  traffic: [['buggy', 5], ['van', 3], ['kompakt', 2]],
  signs: ['SOL MARKET', 'RADIO SECO', 'LA OASIS', 'TALLER NORTE', 'DOS LUNAS', 'POLVO BAR', 'VIA 7', 'CASA DEL PAN',
    'ALAMEDA', 'SOL DE NOCHE', 'EL MIRADOR', 'MOTOR SUR', 'LA PARADA', 'BUENA VIDA', 'TINTA ROJA', 'FARO'],
  palettes: {
    adobe: ['#d8b781', '#ead5a9', '#c58d63', '#eee1c1'],
    market: ['#f0d9ae', '#c98c5c', '#ead1a0', '#a95f47'],
    plaza: ['#f0d9ae', '#c98c5c', '#ead1a0', '#a95f47'],
    taller: ['#9c8b70', '#b6a17b', '#847761', '#b66d4c'],
    mixed: ['#dfbd84', '#c68b5e', '#e1c89c', '#a87450']
  },
  lotMax: { adobe: 48, market: 44, plaza: 44, taller: 62, mixed: 50 },
  // Benannte Orte für die Geschichte (x, z)
  anchors: {
    bus: [-238, 56], brunnen: [-118, 50], taller: [146, -22], station: [44, -210], buero: [-37, -24], damm: [240, -141], mercado: [-37, 56],
    brunnenA: [-250, -141], brunnenB: [250, 142], brunnenC: [-75, 212], hof1: [-158, 212], hof2: [156, 212], hof3: [250, 46]
  },
  building(rng, type) {
    if (type === 'market' || type === 'plaza') return {
      floor: 3.7, floors: rng.int(1, 2), style: 1, ground: 4, top: null,
      architecture: 'mercado-arcade', shopfront: true
    };
    if (type === 'taller') return {
      floor: 3.6, floors: rng.int(1, 2), style: 5, ground: 5, top: null,
      architecture: rng.pick(['desert-workshop', 'service-court']), shopfront: rng.chance(0.42)
    };
    return {
      floor: 3.6, floors: rng.int(1, 2), style: rng.pick([1, 2, 7]), ground: rng.chance(0.48) ? 4 : 2, top: null,
      architecture: rng.pick(['adobe-courtyard', 'ramada-house', 'mission-house']),
      shopfront: rng.chance(type === 'mixed' ? 0.62 : 0.28)
    };
  },
  spawn(roads) {
    const i = Math.floor(roads.vx.length / 2), j = Math.floor(roads.hz.length / 2), sx = roads.vx[i], sz = roads.hz[j];
    return { car: { x: sx, z: sz, h: Math.PI / 2 }, player: { x: sx - 4.2, z: sz + roads.hw[j] / 2 + 2.5, h: Math.PI / 2 } };
  },
  district({ cx, cz }) {
    if (cx < -90 && cz < 0) return 'park';
    if (cx > 100) return 'taller';
    if (Math.abs(cx) < 65 && Math.abs(cz) < 70) return 'market';
    if (Math.abs(cx) < 145 && Math.abs(cz) < 145) return 'mixed';
    return 'adobe';
  }
};
