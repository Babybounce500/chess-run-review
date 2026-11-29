// Figuren der Geschichte (alle erfunden). home = Wunschstelle in der Stadt.
// look: Haut, Haar, Frisur (0 kurz, 1 lang, 2 Mütze, 3 Glatze), Jacke, Hose, Größe
export const CHARACTERS = {
  juno: { name: 'Juno Falk', role: 'Hafenwacht', look: { skin: '#d99a72', hair: '#3a2230', style: 0, jacket: '#ff7a3d', pants: '#3a3470', size: 1 } },
  greta: { name: 'Greta Sommer', role: 'Hafenmeisterin', home: [256, 196], look: { skin: '#e2ad8a', hair: '#c9c4cf', style: 1, jacket: '#2b5f8f', pants: '#2c2a3d', size: 0.98 } },
  malik: { name: 'Malik Aydin', role: 'Mechaniker', home: [62, 90], look: { skin: '#b9805a', hair: '#1c1418', style: 0, jacket: '#d9a02c', pants: '#34415a', size: 1.03 } },
  nia: { name: 'Nia Berger', role: 'Reporterin', home: [-232, 52], look: { skin: '#8a5a40', hair: '#22141c', style: 1, jacket: '#c43d7a', pants: '#232038', size: 0.97 } },
  yusuf: { name: 'Yusuf Demir', role: 'Stadtwache', home: [-23, 44], look: { skin: '#c28a64', hair: '#241a1c', style: 2, jacket: '#27406e', pants: '#1d2238', size: 1.04 } },
  fiete: { name: 'Opa Fiete', role: 'Fischer', home: [219, 262], look: { skin: '#dba588', hair: '#eceaf0', style: 2, jacket: '#3f7d62', pants: '#4a3f38', size: 0.95 } },
  lotte: { name: 'Lotte Kranz', role: 'Rennleiterin', home: [-62, 196], look: { skin: '#e8b795', hair: '#c9632f', style: 1, jacket: '#37c9a8', pants: '#3b3360', size: 0.96 } },
  hendrik: { name: 'Hendrik Voss', role: 'Gretas Stellvertreter', home: [168, 196], look: { skin: '#dcae92', hair: '#7a5a3a', style: 0, jacket: '#7b7f8a', pants: '#33313f', size: 1.0 } },
  rasko: { name: 'Rasko', role: 'Fahrer', home: [196, 96], look: { skin: '#c99072', hair: '#101014', style: 3, jacket: '#6b1f2f', pants: '#15131c', size: 1.06 } },
  veil: { name: 'Konstantin Veil', role: 'Bauherr', home: [-6, -178], look: { skin: '#e6c0a8', hair: '#d8cfc0', style: 0, jacket: '#e9e4ee', pants: '#c9c2d4', size: 1.05 } },
  rosi: { name: 'Rosi Pohl', role: 'Eisverkäuferin', home: [44, 197], look: { skin: '#e5b090', hair: '#5a2f2a', style: 2, jacket: '#ff9ec2', pants: '#f4ede4', size: 0.95 } },
  hilde: { name: 'Oma Hilde', role: 'Nachbarin', home: [-168, -32], look: { skin: '#e3b39a', hair: '#dcd8e4', style: 1, jacket: '#8a63c9', pants: '#4a4358', size: 0.9 } },
  jens: { name: 'Jens Wulf', role: 'Vater von Pelle', home: [-92, -28], look: { skin: '#d9a07c', hair: '#8a5f36', style: 0, jacket: '#5b8f4a', pants: '#2f3a55', size: 1.02 } },
  pelle: { name: 'Pelle', role: 'sucht seinen Hund', home: [-90, -26], look: { skin: '#e0aa86', hair: '#a8702f', style: 0, jacket: '#e8576a', pants: '#34415a', size: 0.66 } },
  bewohner: { name: 'Anwohnerin', role: 'aus dem Viertel', look: { skin: '#d49a78', hair: '#4a2f24', style: 1, jacket: '#e0b13c', pants: '#3a3d55', size: 0.97 } },
  fahrerin: { name: 'Fahrerin', role: 'hilft aus', look: { skin: '#c98f6c', hair: '#2a1a14', style: 1, jacket: '#3fb8c9', pants: '#2c2a3d', size: 0.97 } },
  helfer: { name: 'Helfer', role: 'aus dem Viertel', look: { skin: '#a8714f', hair: '#17100f', style: 2, jacket: '#d6455c', pants: '#2f2b45', size: 1.0 } }
};
// Figuren, die von Anfang an an ihrem Platz stehen
export const RESIDENTS = ['greta', 'rasko', 'malik', 'nia', 'yusuf', 'fiete', 'lotte', 'hendrik', 'rosi', 'hilde', 'jens', 'pelle'];
