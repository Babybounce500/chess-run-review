export default {
  id: 'kronhafen',
  name: 'Kronhafen',
  description: 'Backsteinviertel, Hochhäuser, Docks und zwei Brücken.',
  themes: ['overcast', 'citynight'],
  seed: 20261201,
  kind: 'river',
  map: {
    half: 300, edge: 296, theme: 'overcast', ground: '#a9a5a0',
    river: { x0: 16, x1: 34, z0: -296, z1: 296 }, waterColor: '#3e7db0',
    bridgeRows: [2, 6]
  },
  roads: {
    vRoads: 9, hRoads: 9, vFrom: -282, vTo: 282, hFrom: -282, hTo: 282,
    road: 11, avenue: 22, beachRoad: 11, sidewalk: 4, alley: 7, merges: 3, curbCars: 40
  },
  traffic: [['taxi', 5], ['limo', 3], ['van', 2], ['kompakt', 2]],
  signs: ['KRONENKINO', 'NORDLICHT DELI', 'GLEIS 9', 'ASPHALT RADIO', 'KUPFER & CO', 'NACHTZUG', 'WERKSTADT', 'HAFENBLICK',
    'ROTER FADEN', 'KONTOR', 'EISENHERZ', 'KLEINE WELLE', 'BRÜCKENKIOSK', 'NORDPOL', 'KLINKER', 'LETZTE RUNDE'],
  palettes: {
    towers: ['#6f8395', '#9aa8af', '#4f6478', '#c4b6a0'],
    brick: ['#8d493e', '#a65a48', '#b87758', '#70433d'],
    docks: ['#697780', '#89918e', '#a89c86', '#5e6d74'],
    mixed: ['#b9b2a8', '#8f9b9a', '#b58b75', '#6f7885']
  },
  lotMax: { towers: 34, brick: 22, docks: 40, mixed: 28 },
  // Benannte Orte für die Geschichte (x, z); die Geschichte sucht daneben einen freien Gehwegpunkt
  anchors: {
    ferry: [-138, 17], taxihof: [-208, 17], keller: [-224, 62], park: [-40, -88], redaktion: [126, 17], docks: [210, 17],
    turm: [-84, 146], plaza: [75, 179], kino: [75, -179], parkhaus: [102, 232], bridgeW: [10, 146], bridgeE: [42, 146], bridgeN: [10, -151], verlag: [126, -60]
  },
  building(rng, type) {
    if (type === 'towers') return {
      floors: rng.int(14, 34), style: rng.pick([0, 0, 7, 2]),
      architecture: rng.pick(['artdeco', 'granite-tower', 'artdeco']),
      top: rng.chance(0.48) ? { inset: rng.range(2, 4), floors: rng.int(2, 6) } : null
    };
    if (type === 'brick') return {
      floors: rng.int(4, 7), style: rng.pick([1, 1, 2]), ground: 4,
      architecture: rng.pick(['iron-row', 'fire-escape', 'mansard-row']),
      shopfront: rng.chance(0.72)
    };
    if (type === 'docks') return {
      floors: rng.int(2, 3), floor: 3.5, style: 3, ground: 3,
      architecture: 'sawtooth-warehouse', shopfront: rng.chance(0.16)
    };
    return {
      floors: rng.int(3, 8), style: rng.pick([1, 2, 7, 0]),
      architecture: rng.pick(['iron-row', 'mansard-row', 'granite-tower']),
      shopfront: rng.chance(0.46)
    };
  },
  spawn(roads) {
    const sx = roads.vx[2] ?? roads.vx[0], j = Math.floor(roads.hz.length / 2), sz = roads.hz[j];
    return { car: { x: sx, z: sz, h: Math.PI / 2 }, player: { x: sx - 4.2, z: sz + roads.hw[j] / 2 + 2.5, h: Math.PI / 2 } };
  },
  district({ x0, x1, cx, cz }) {
    if (this.map.river && x0 < this.map.river.x1 && x1 > this.map.river.x0) return 'river';
    if (cx > -60 && cx < -10 && cz < 60 && cz > -270) return 'park';
    if (cx < -100) return 'brick';
    if (cx > 110) return 'docks';
    if (cx > -70 && cx < 110 && cz > -120 && cz < 170) return 'towers';
    return 'mixed';
  },
  skipRoadSegment({ dir, i, j, ax, bx }) {
    const river = this.map.river;
    if (dir === 'v') return ax > river.x0 && ax < river.x1;
    if (ax >= river.x1 || bx <= river.x0) return false;
    return !this.map.bridgeRows.includes(j);
  }
};
