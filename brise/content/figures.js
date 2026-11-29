// Aussehen der Figuren (Daten für den Figurenbaukasten in src/view/figure.js) und Sprechernamen.

export const speakers = {
  joris: { name: 'Joris „Knopfauge“ Windt', color: '#8fd3ff', pitch: 1.0 },
  brodel: { name: 'Hafenmeister Brodel', color: '#ffc067', pitch: 0.62 },
  fipsi: { name: 'Fipsi', color: '#b6f27a', pitch: 1.6 },
  marenna: { name: 'Tante Marenna', color: '#ff9fb2', pitch: 1.22 },
  kiekser: { name: 'Kiekser', color: '#ff7a5c', pitch: 1.95 },
  barnaby: { name: 'Barnaby', color: '#ff9a86', pitch: 0.82 },
  nebelbart: { name: 'Käpt’n Nebelbart', color: '#a8fff0', pitch: 0.5 }
};

export const figures = {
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
