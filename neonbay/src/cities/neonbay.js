import { MAP, CITY, SEED } from '../config.js';

export default {
  id: 'neonbay',
  name: 'Neon Bay',
  description: 'Küste, Hafen und die Geschichte der Hafenwacht.',
  seed: SEED,
  kind: 'coast',
  map: { ...MAP, half: 300, edge: 296, theme: 'evening', ground: '#cdb7ad', waterColor: '#1f6f93' },
  roads: { ...CITY },
  signs: ['KOLIBRI BAR', 'SALZWERK', 'MOTEL LUNAFLUT', 'PINA SOL', 'NACHTWELLE', 'HAFENGLUT', 'ZITRUSKINO', 'FUNKENSNACK',
    'KORALLE 7', 'TIDENHUB', 'PALMA VISTA', 'BLAUE STUNDE', 'EISZAUBER', 'RADIO MÖWE', 'DÜNENCLUB', 'SIRUP & CO'],
  palettes: {
    towers: ['#8fb3c9', '#a9c4d6', '#d9c7b0', '#7e9ab5', '#c6b1c9', '#e3d5c4'],
    old: ['#f2a07b', '#f6c177', '#f4d8a8', '#e58a8a', '#9fd3c3', '#f0b6a0', '#e9e0cf'],
    shore: ['#fbe3cf', '#9fe0d6', '#ffb3a7', '#ffd59e', '#c9b6f2', '#f8f1e4'],
    warehouse: ['#b86f55', '#8d97a3', '#a89a86', '#6f8f94'],
    mixed: ['#e9d3bd', '#c8d5d2', '#f1b99a', '#bfa6c4', '#d6c08f', '#a8c0d8']
  },
  lotMax: { towers: 34, old: 22, warehouse: 40, mixed: 28 },
  // Benannte Orte für die Geschichte (x, z)
  anchors: { ferry: [219, 246], hafenbuero: [256, 196], fiete: [219, 262], eisdiele: [44, 197], werkstatt: [62, 90], kiosk1: [-62, 196] },
  district(block) {
    if (block.j === 5) return block.cx > 120 ? 'warehouse' : 'shore';
    if (Math.abs(block.cx + 20) < 125 && block.cz < -80) return 'towers';
    if (block.cx < -110) return 'old';
    if (block.cx > 140 && block.cz > -40) return 'warehouse';
    return 'mixed';
  }
};
