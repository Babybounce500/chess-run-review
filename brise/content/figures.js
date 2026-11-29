// Aussehen der Figuren (Daten für den Figurenbaukasten in src/view/figure.js) und Sprechernamen.

export const speakers = {
  joris: { name: 'Joris „Knopfauge“ Windt', color: '#8fd3ff', pitch: 1.0 },
  brodel: { name: 'Hafenmeister Brodel', color: '#ffc067', pitch: 0.62 },
  fipsi: { name: 'Fipsi', color: '#b6f27a', pitch: 1.6 },
  marenna: { name: 'Tante Marenna', color: '#ff9fb2', pitch: 1.22 },
  kiekser: { name: 'Kiekser', color: '#ff7a5c', pitch: 1.95 },
  barnaby: { name: 'Barnaby', color: '#ff9a86', pitch: 0.82 },
  nebelbart: { name: 'Käpt’n Nebelbart', color: '#a8fff0', pitch: 0.5 },
  dengel: { name: 'Meister Dengel', color: '#ffd0a0', pitch: 0.55 },
  lady: { name: 'Lady Pumpernickel', color: '#e2c2ff', pitch: 1.35 },
  graete: { name: 'Käpt’n Gräte', color: '#9fe39f', pitch: 0.72 }
};

export const figures = {
  dengel: {
    skin: 0xc4825e, coat: 0x5a4a44, shirt: 0x8a7a68, pants: 0x2a2428, sash: 0x3a2a20, hair: 0x2c1c14,
    hat: 'glatze', beard: true, belly: 1.38, scale: 1.08, brow: 0.12, buttons: false, apron: 0x7a4a2a
  },
  lady: {
    skin: 0xe8b8a0, coat: 0x6a3a8a, shirt: 0xf8f0ff, pants: 0x3a2048, sash: 0xe0b23a, hair: 0xeeeaf6,
    hat: 'peruecke', skirt: 0x58307a, belly: 1.2, scale: 1.0
  },
  graete: {
    skin: 0xd8a882, coat: 0x25503f, shirt: 0xe8ddc4, pants: 0x1c1a24, sash: 0xa8302a, hair: 0x6a6a70,
    hat: 'dreispitz', hatColor: 0x173028, feather: 0xe0a63a, beard: 'lang', belly: 0.95, scale: 1.1, brow: 0.3
  },
  joris: {
    skin: 0xdca078, coat: 0x1f4a7a, shirt: 0xf1e6d0, pants: 0x2a2438, sash: 0xb3342c, hair: 0x5a3418,
    hat: 'dreispitz', hatColor: 0x1b1f33, feather: 0xe8e4f0, patch: 'knopf', scale: 1
  },
  brodel: {
    skin: 0xd09474, coat: 0x2f5a3a, shirt: 0xe0d2b0, pants: 0x3a2c22, sash: 0x8a5a2a, hair: 0x9a9088,
    hat: 'muetze', hatColor: 0x22304a, beard: true, belly: 1.32, scale: 1.03, brow: 0.1, buttons: true
  },
  fipsi: {
    skin: 0xe3ad82, coat: 0x9a6a2a, shirt: 0xd8c7a0, pants: 0x3f5266, sash: 0x3e7a5c, hair: 0xc0561f,
    hat: 'tuch', hatColor: 0x2f8a78, scale: 0.74, headSize: 1.22, freckles: true, buttons: false
  },
  marenna: {
    skin: 0xc98a66, coat: 0x7a2c52, shirt: 0xf3e8d4, pants: 0x4a2038, sash: 0xe0a63a, hair: 0x5d5560,
    hat: 'dutt', skirt: 0x5e2744, apron: 0xe9dfc8, belly: 1.15, scale: 0.97, buttons: false,
    pin: { if: '!gabel_weg' }
  },
  nebelbart: {
    skin: 0x9fe8d8, coat: 0x3f9d96, shirt: 0xc9fff2, pants: 0x2f6f78, sash: 0x8ff0d8, hair: 0xe6fff8,
    hat: 'dreispitz', hatColor: 0x2a6a70, feather: 0xdffff6, beard: 'lang', belly: 1.12, scale: 1.18, ghost: true, brow: -0.15
  }
};
