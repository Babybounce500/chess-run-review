// Mannschaften als Daten: die zwei Klubs für das Einzelspiel und 32 Länder für das Weltturnier.
// Alle Spielernamen sind frei erfunden und sollen keinem echten Spieler gleichen oder ähneln. Ohne Grafik und DOM.

export const POSITIONS = ['TW', 'LV', 'IV', 'IV', 'RV', 'LM', 'ZM', 'ZM', 'RM', 'ST', 'ST'];
const squad = (names) => names.split(',').map((n, i) => ({ n: n.trim(), num: i + 1 }));
const kit = (shirt, shorts, trim) => ({ shirt, shorts, trim });
// str = [Angriff, Mittelfeld, Abwehr, Tor]; 75 ist Durchschnitt
const team = (code, name, home, away, str, flag, names) => ({ code, name, home, away, str: { att: str[0], mid: str[1], def: str[2], gk: str[3] }, flag, players: squad(names) });

export const CLUBS = [
  team('LIW', 'Lichtwerk', kit(0xff5a36, 0x2a1030, 0xffffff), kit(0xf5f5f5, 0xff5a36, 0x2a1030), [75, 75, 75, 75], null, 'Falkner,Orwin,Brannic,Tessmar,Jelko,Quirin,Moravec,Sandow,Ilves,Varga-Lind,Korbeck'),
  team('NOH', 'Nordhafen', kit(0x2f7dff, 0xf2f5ff, 0xffffff), kit(0xf2f5ff, 0x16235a, 0x2f7dff), [75, 75, 75, 75], null, 'Eisvogt,Norrby,Calder,Wieland-Os,Petrak,Haveloh,Zettin,Imrek,Douvan,Rastelle,Umbach')
];

// Flaggen als Bauanweisung (siehe flags.js): h/v = waagrechte/senkrechte Streifen, dazu Zeichen
export const NATIONS = [
  team('GER', 'Deutschland', kit(0xf4f4f4, 0x141414, 0x141414), kit(0x141414, 0x141414, 0xd91e2a), [83, 84, 80, 82], { h: ['#141414', '#d91e2a', '#ffce1f'] }, 'Tannrieder,Mühlbrecht,Eschlinger,Dornhagel,Wiesenfurt,Krollmann,Sattelberg,Reinholm,Ferkenau,Zollweide,Brisgard'),
  team('FRA', 'Frankreich', kit(0x1f3fa8, 0xf4f4f4, 0xd8232f), kit(0xf4f4f4, 0x1f3fa8, 0x1f3fa8), [89, 86, 85, 84], { v: ['#1f3fa8', '#f4f4f4', '#d8232f'] }, 'Vaumeroy,Delasserre,Montravel,Quillandre,Beaurivet,Charvolin,Lestourneau,Perrigault,Garandeau,Valcombe,Roussignac'),
  team('ESP', 'Spanien', kit(0xd01f2e, 0x1b2a6b, 0xffd02a), kit(0x9fd6ff, 0x1b2a6b, 0xd01f2e), [83, 89, 83, 82], { h: ['#c8102e', '#ffc400', '#ffc400', '#c8102e'], mark: 'badge' }, 'Valdereño,Quintarraga,Monteluque,Zarrabeitia,Cerrovega,Peñaluz,Arrizondo,Salmerillo,Torrecampo,Vilastro,Benaluz'),
  team('ENG', 'England', kit(0xf4f4f4, 0x14245c, 0x14245c), kit(0xd01f2e, 0xf4f4f4, 0xf4f4f4), [85, 85, 82, 80], { bg: '#f4f4f4', cross: '#d01f2e' }, 'Ashcombe,Thornleigh,Brackwell,Pennistone,Oakhurst,Marlingford,Cresswold,Dunmorrow,Fernsby,Lydgate,Averill-Moss'),
  team('ITA', 'Italien', kit(0x1556c0, 0xf4f4f4, 0xf4f4f4), kit(0xf4f4f4, 0x1556c0, 0x1556c0), [78, 82, 84, 85], { v: ['#0a8f4a', '#f4f4f4', '#cd2b36'] }, 'Tavolazzi,Brunacardi,Pellaccini,Roveredo,Cantelmini,Sbarazzo,Vellutri,Gandolfero,Mirascotti,Ostellari,Quaglierin'),
  team('NED', 'Niederlande', kit(0xff7a00, 0xff7a00, 0x141414), kit(0x182a5c, 0x182a5c, 0xff7a00), [82, 82, 84, 79], { h: ['#ae1c28', '#f4f4f4', '#21468b'] }, 'Brouwhof,Wulpenrode,Kolkhuis,Veldrop,Essendam,Zandmeer,Rietkamp,Wissekerke,Molenaard,Draaisveld,Oudenhaag'),
  team('POR', 'Portugal', kit(0xb51224, 0x0c6b38, 0xffd02a), kit(0xf4f4f4, 0x0c6b38, 0xb51224), [85, 83, 81, 80], { v: ['#0c6b38', '#0c6b38', '#da291c', '#da291c', '#da291c'], mark: 'orb', at: 0.4 }, 'Cevadinho,Brunhedo,Vasconcil,Figueiral,Serrazinha,Moutelar,Quintanelho,Barreirão,Lourenval,Teixoso,Amaralves'),
  team('BEL', 'Belgien', kit(0xc8102e, 0x141414, 0xffd02a), kit(0x8fd0e8, 0xf4f4f4, 0x141414), [82, 82, 77, 82], { v: ['#141414', '#fdda24', '#ef3340'] }, 'Verholsteen,Delcroisette,Hoevenacker,Oudhaegen,Dusauchoit,Kerkvliedt,Delvigneux,Stroobandel,Peetermolen,Collardin,Wauterloos'),
  team('CRO', 'Kroatien', kit(0xe03a3a, 0xf4f4f4, 0xf4f4f4), kit(0x16245e, 0x16245e, 0x5aa9ff), [76, 85, 78, 80], { h: ['#d62828', '#f4f4f4', '#1d3a8a'], mark: 'check' }, 'Hrastovina,Grubešnik,Lovrinac,Zelenbrod,Sunčanić,Dražetić,Kupinec,Bodulić,Kremenić,Orahović,Zvonimirec'),
  team('SUI', 'Schweiz', kit(0xd52b1e, 0xd52b1e, 0xf4f4f4), kit(0xf4f4f4, 0xf4f4f4, 0xd52b1e), [72, 77, 78, 80], { bg: '#d52b1e', mark: 'plus' }, 'Fluhbacher,Ammerzin,Rüttimatt,Gasserlin,Wyssenbach,Tschudimann,Bergundthal,Imholzer,Perrinjaq,Caviezzo,Sonnhalder'),
  team('DEN', 'Dänemark', kit(0xc60c30, 0xf4f4f4, 0xf4f4f4), kit(0xf4f4f4, 0xc60c30, 0xc60c30), [73, 78, 77, 78], { bg: '#c60c30', nordic: '#f4f4f4' }, 'Vesterkilde,Bjerregrav,Mølleby,Tornsager,Lyngholt,Kragsted,Havnstrup,Ravnborg,Egelund,Sandvadt,Brinkmose'),
  team('POL', 'Polen', kit(0xf4f4f4, 0xd4213d, 0xd4213d), kit(0xd4213d, 0xd4213d, 0xf4f4f4), [76, 70, 71, 78], { h: ['#f4f4f4', '#d4213d'] }, 'Zawierucha,Wierzbiniec,Kalinowiec,Mroczkiewka,Piaseczny,Jaworzel,Sokołecki,Grzmotwicz,Chmielarek,Olszanka,Wilkoszyn'),
  team('AUT', 'Österreich', kit(0xe02434, 0xf4f4f4, 0xf4f4f4), kit(0x1d1d28, 0x1d1d28, 0xe02434), [72, 76, 73, 73], { h: ['#c8102e', '#f4f4f4', '#c8102e'] }, 'Gschwandtl,Obermoos,Zirbenhofer,Lerchenfurt,Kaltenegg,Tauernik,Almgruber,Moosbrandl,Weitlanger,Fürnschild,Hochkofler'),
  team('SWE', 'Schweden', kit(0xffd616, 0x0a4a9a, 0x0a4a9a), kit(0x14245c, 0x14245c, 0xffd616), [75, 70, 72, 72], { bg: '#005293', nordic: '#fecb00' }, 'Björkhage,Strandmyr,Ekenroth,Granskär,Fjällborg,Vintersved,Åkerdal,Rönnmyra,Skogsfeldt,Tallmark,Ulvesund'),
  team('SRB', 'Serbien', kit(0xc6363c, 0x0c3a7a, 0xf4f4f4), kit(0xf4f4f4, 0xf4f4f4, 0xc6363c), [77, 74, 70, 71], { h: ['#c6363c', '#0c4076', '#f4f4f4'], mark: 'badge' }, 'Jagodinac,Obrenčić,Kruševljanin,Tarabić,Dunavski,Jorgovanić,Srećkov,Belanović,Vlasinac,Rakitović,Pirotanac'),
  team('TUR', 'Türkei', kit(0xe30a17, 0xf4f4f4, 0xf4f4f4), kit(0xf4f4f4, 0xe30a17, 0xe30a17), [73, 75, 70, 72], { bg: '#e30a17', mark: 'crescent' }, 'Akçaören,Demirkuyu,Karasulu,Yaylagül,Özdamarlı,Taşkıranlı,Gökpınarlı,Aydoslu,Çamlıbel,Sarıkavak,Bozdağlı'),
  team('BRA', 'Brasilien', kit(0xffdc02, 0x1a4fb0, 0x0a8f4a), kit(0x1a4fb0, 0xf4f4f4, 0xffdc02), [88, 85, 83, 85], { bg: '#009b3a', mark: 'diamond' }, 'Pitangueira,Sapucaia,Jacarandir,Mourisco,Guarabyra,Tamanduá,Araripe,Quixabeira,Bonfimar,Laranjeiro,Itaperum'),
  team('ARG', 'Argentinien', kit(0x8cc8f0, 0x141420, 0xf4f4f4), kit(0x2a1d6e, 0x2a1d6e, 0x8cc8f0), [88, 85, 82, 85], { h: ['#74acdf', '#f4f4f4', '#74acdf'], mark: 'sun' }, 'Zubeldrón,Maidanetti,Olazaval,Pestarini,Llanqueo,Arrechavala,Bustingorri,Cattaneri,Vidalenco,Sosamendi,Ferrabanda'),
  team('URU', 'Uruguay', kit(0x66b6ea, 0x141420, 0x141420), kit(0xf4f4f4, 0x66b6ea, 0x66b6ea), [80, 78, 80, 76], { h: ['#f4f4f4', '#0038a8', '#f4f4f4', '#0038a8', '#f4f4f4', '#0038a8', '#f4f4f4'], mark: 'cantonsun' }, 'Echagüerre,Pintoval,Larrobla,Mazzuchel,Urrutibe,Olivarte,Guichónez,Piriápez,Ibirocay,Camacuá,Yarwitz'),
  team('COL', 'Kolumbien', kit(0xfcd116, 0x13287a, 0xd01f2e), kit(0x13287a, 0xf4f4f4, 0xfcd116), [79, 77, 76, 74], { h: ['#fcd116', '#fcd116', '#003893', '#ce1126'] }, 'Chontaduro,Totumar,Yarumal,Guaduales,Merecumbe,Quibdomar,Santacruzel,Piedemonte,Barranquel,Macondal,Monsalbo'),
  team('MEX', 'Mexiko', kit(0x0b6b46, 0xf4f4f4, 0xd01f2e), kit(0xf4f4f4, 0x7a1424, 0x0b6b46), [73, 73, 71, 74], { v: ['#006847', '#f4f4f4', '#ce1126'], mark: 'orb' }, 'Xolalpa,Tecuanhuey,Ocotlázar,Zacarruco,Itzcuintla,Mixcoyotl,Arreguinte,Cuautlán,Tlapanco,Nopaltzin,Quetzalima'),
  team('USA', 'USA', kit(0xf4f4f4, 0x14245c, 0xc8102e), kit(0x14245c, 0x14245c, 0xc8102e), [73, 73, 71, 72], { h: ['#b22234', '#f4f4f4', '#b22234', '#f4f4f4', '#b22234', '#f4f4f4', '#b22234'], mark: 'canton' }, 'Brantmeyer,Dunsworth,Hartsfield,Vandergriff,Ellerbee,Mapleton,Rourkewell,Santorelle,Quimby,Lanterman,Prescott-Day'),
  team('CAN', 'Kanada', kit(0xd80621, 0xd80621, 0xf4f4f4), kit(0xf4f4f4, 0x1d1d28, 0xd80621), [70, 68, 66, 68], { v: ['#d80621', '#f4f4f4', '#f4f4f4', '#d80621'], mark: 'leaf' }, 'Beauchemel,Frostad,Maclevin,Larocquette,Penhallow,Rivardin,Kettlewell,Norquist,Achterberg,Winterbourne,Saint-Arnel'),
  team('JPN', 'Japan', kit(0x1b2f9e, 0xf4f4f4, 0xf4f4f4), kit(0xf4f4f4, 0x1b2f9e, 0xbc002d), [75, 78, 72, 72], { bg: '#f4f4f4', mark: 'disc' }, 'Aoyagura,Kazehaya,Shimonoki,Yamabuki,Inazawara,Mizukoshi,Harukaze,Isokawa,Fuyutsuki,Okitsune,Kurobane'),
  team('KOR', 'Südkorea', kit(0xd1213a, 0x141420, 0xf4f4f4), kit(0xf4f4f4, 0xd1213a, 0x1d4ca0), [74, 72, 70, 71], { bg: '#f4f4f4', mark: 'yinyang' }, 'Ma Seo-gyun,Pyo Han-bit,Ok Tae-rang,Yeo Min-sol,Bae Ru-chan,Chu Sang-yeop,Seok Ba-ul,Do Ye-chan,Hyeon U-ram,Gil Na-rae,Tak Bo-gyeol'),
  team('AUS', 'Australien', kit(0xffcb00, 0x0a5c3b, 0x0a5c3b), kit(0x0a3d2c, 0x0a3d2c, 0xffcb00), [66, 68, 70, 72], { bg: '#012169', mark: 'southern' }, 'Wattleford,Brindabell,Dunnigan,Marribank,Yarrawood,Pettingell,Tarrant-Hale,Quillon,Bindley,Ravensdale,Coolabin'),
  team('IRN', 'Iran', kit(0xf4f4f4, 0xf4f4f4, 0xc8102e), kit(0xc8102e, 0xc8102e, 0x239f40), [69, 66, 70, 70], { h: ['#239f40', '#f4f4f4', '#da0000'], mark: 'tulip' }, 'Kuhsarani,Mehrabkhah,Darvandi,Golzarpour,Niktabar,Shahrivand,Roshanfekri,Tangestani,Bavandpour,Kavirzad,Alborzian'),
  team('KSA', 'Saudi-Arabien', kit(0x0b6a3a, 0xf4f4f4, 0xf4f4f4), kit(0xf4f4f4, 0x0b6a3a, 0x0b6a3a), [63, 64, 62, 66], { bg: '#0b6a3a', mark: 'sword' }, 'Al-Rimali,Al-Wahati,Al-Nakhili,Al-Barqawi,Al-Fayrouzi,Al-Mirbati,Al-Tuwaiqi,Al-Qasimiri,Al-Hadabi,Al-Ghadiri,Al-Sidrawi'),
  team('MAR', 'Marokko', kit(0xc1272d, 0x0b6a3a, 0x0b6a3a), kit(0xf4f4f4, 0xf4f4f4, 0xc1272d), [74, 77, 80, 80], { bg: '#c1272d', mark: 'pentagram' }, 'Amellalou,Boutaghza,Elmarjani,Ouazzine,Chefchaouni,Lakhsassi,Mouradine,Skhirati,Ouirgane,Tazarine,Aït Tafsout'),
  team('SEN', 'Senegal', kit(0xf4f4f4, 0xf4f4f4, 0x00853f), kit(0x00853f, 0x00853f, 0xfdef42), [76, 73, 76, 76], { v: ['#00853f', '#fdef42', '#e31b23'], mark: 'star', color: '#00853f' }, 'Diongalle,Thiampène,Niassolé,Diatoubane,Seckène,Ploumbaye,Sembarou,Ndourfal,Tinguiba,Lamsarou,Coundiane'),
  team('NGA', 'Nigeria', kit(0x12a05a, 0x12a05a, 0xf4f4f4), kit(0xf4f4f4, 0x0b5c36, 0x12a05a), [76, 70, 68, 68], { v: ['#008751', '#f4f4f4', '#008751'] }, 'Obiamaka,Nnamdibe,Kenechiora,Ezeobiora,Iwundara,Ikwuemesi,Tamunoye,Ugochinyere,Zikorafe,Nwafulugo,Oritsemeka'),
  team('GHA', 'Ghana', kit(0xf4f4f4, 0x141414, 0xfcd116), kit(0xfcd116, 0x141414, 0x006b3f), [70, 69, 66, 66], { h: ['#ce1126', '#fcd116', '#006b3f'], mark: 'star', color: '#141414' }, 'Akosombi,Obuasimeh,Nkwantabi,Twumkrah,Ejisukwa,Brakatsi,Gbetorgah,Suhumkofi,Nsiahwuo,Hlorvi,Dzokoto')
];

export const byCode = (code) => NATIONS.find((t) => t.code === code) || CLUBS.find((t) => t.code === code) || null;

/* ---------- Trikotwahl ---------- */
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
// wahrgenommener Farbabstand ("redmean"), 0 bis etwa 765
export function colorGap(a, b) { const x = rgb(a), y = rgb(b), m = (x[0] + y[0]) / 2, r = x[0] - y[0], g = x[1] - y[1], bl = x[2] - y[2]; return Math.sqrt((2 + m / 256) * r * r + 4 * g * g + (2 + (255 - m) / 256) * bl * bl); }
export const CLASH = 190;
const KEEPERS = [0xffd21f, 0x25e08a, 0xc04bff, 0xff7ac0, 0x2b2b36, 0x00d7e6, 0xff8a1f];
const turf = 0x2b9148;
// Der erste Verein spielt in seinen Farben, der zweite weicht bei Bedarf aus; die Torhüter heben sich von allen ab
export function pickKits(a, b) {
  const first = a.home; let second = b.home;
  if (colorGap(first.shirt, second.shirt) < CLASH) second = colorGap(first.shirt, b.away.shirt) > colorGap(first.shirt, second.shirt) ? b.away : second;
  if (colorGap(first.shirt, second.shirt) < CLASH) second = colorGap(first.shirt, 0x141428) > colorGap(first.shirt, 0xf4f4f4) ? { shirt: 0x141428, shorts: 0x141428, trim: 0xf4f4f4 } : { shirt: 0xf4f4f4, shorts: 0x30305a, trim: 0x141428 };
  const used = [first.shirt, second.shirt], keeper = () => { let best = KEEPERS[0], v = -1; for (const c of KEEPERS) { const g = Math.min(colorGap(c, turf) * 0.7, ...used.map((u) => colorGap(c, u))); if (g > v) { v = g; best = c; } } used.push(best); return best; };
  return [Object.assign({}, first, { gk: keeper() }), Object.assign({}, second, { gk: keeper() })];
}
