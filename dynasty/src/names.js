// Frei erfundene Namen je Land: Vornamen aus Listen, Nach- und Ortsnamen aus Wortstamm und Endung mit eigenem Klang.
// Keine Vorlage aus echten Spieler- oder Vereinslisten. Zufall nur aus der Welt.
import { pick } from './rng.js';

const set = (a) => a.split(' ');
export const SOUND = {
  Aldovia: {
    first: set('Alwin Arvid Bero Birger Corvin Dankmar Eilert Eskil Falko Gero Gisbert Hanno Hauke Ilko Imre Jaron Jelte Joost Korbin Kuno Lennart Lorenz Lutz Malte Merten Nilo Norwin Onno Ortwin Raik Reimar Rickmer Ruven Severin Silvan Sönke Tammo Thilo Tjark Ulrik Veit Volkmar Wendel Wieland Wim Yorick Anselm Bastian Claas Detlef Emmerich Fiete Götz Henrik Ingmar Jannis Kilian Leopold Moritz Nepomuk'),
    stem: set('Amsel Birken Brand Dachs Dorn Eber Erlen Esch Falken Finken Ginster Grau Hasel Hohl Kalten Kiesel Korn Kranich Linden Moos Nessel Quell Raben Reif Sand Schleh Tann Weiden Wiesel Zink Rauten Sturm'),
    end: set('au bach egger er feld grund hardt hauer horn kamp mann ried stett wald weiler born'),
    town: set('Amsel Dämmer Eschen Falken Fuchsen Ginster Glimmer Kupfer Krähen Lauter Morgen Nebel Quellen Raben Schlehen Silber Wolken Zinnen'),
    townEnd: set('au eck fels furt grund hafen stadt tal wacht werder'),
    club: ['SV {t}', 'FC {t}', 'TSV {t}', 'Union {t}', 'Eintracht {t}', 'Sportfreunde {t}', 'Athletik {t}', 'VfB {t}', 'SpVgg {t}', 'Concordia {t}']
  },
  Castelmar: {
    first: set('Adriel Alvaro Amaro Aurelio Belmiro Benicio Bruno Caetano Casimiro Cosme Dario Davi Delio Dino Elio Emilio Evandro Fabio Fausto Feliciano Gaspar Gil Horacio Ilario Ivo Jacinto Joaquim Lauro Leandro Lisandro Lucio Marcio Mateu Maurino Nicanor Nilo Nuno Octavio Osvaldo Paulino Quirino Rafael Remo Renzo Rui Salvador Saulo Silvio Teodoro Tiago Tomé Valerio Vasco Vicente Vidal Zeno Anselmo Ciro Duarte Ettore'),
    stem: set('Elbran Arbel Belvar Bremont Calvar Cordal Deltr Estiv Fonsal Galdor Ilvar Lumar Marval Monsal Ondar Orsant Pereth Quintar Rovel Salvar Serval Ravin Torvel Valdor Veltr Zaverd Corvan Ostril Maseth Brisal'),
    end: set('a ado al ani ante edo elli eira eta ini ino o ona osa uela'),
    town: set('Alva Bela Brisa Cala Dorma Esca Lira Luma Mira Porta Ribe Sola Vera Olmo'),
    townEnd: set('alba ferro lunga mar monte nova rosa serena verde'),
    club: ['Atlético {t}', 'Sporting {t}', 'CD {t}', 'Calcio {t}', 'Unión {t}', 'CF {t}', 'Virtus {t}']
  },
  Nordvik: {
    first: set('Aksel Arne Asbjørn Birk Bjarte Brage Dag Eilif Eirik Einar Frode Gaute Gunnar Håkon Halvard Havard Ivar Jorund Kjell Ketil Leif Lars Magne Mats Njål Nils Odd Orm Peder Ragnvald Roar Rune Sindre Snorre Stian Stig Sverre Tarjei Terje Torben Tor Trygve Ulf Vegard Vetle Vidar Yngve Øystein Ånund Even Henning Joar Kolbein Steinar'),
    stem: set('Aas Bjerk Brå Dyr Eng Fjell Furu Grim Gran Havn Kolb Kvist Lauv Lind Lund Myr Nes Orre Rein Rygg Skar Skog Sol Strand Tveit Ulve Vard Vik Elve Hegg'),
    end: set('by dal haug heim li mo myr rud stad stein strøm vang voll ås'),
    town: set('Brim Elg Frost Grå Hav Kald Lys Rein Skarv Stor Ulv Varg Ørn Is'),
    townEnd: set('bukt dal fjord havn nes odden strand sund vik våg'),
    club: ['{t} IL', '{t} IF', '{t} BK', '{t} FK', '{t} Idrett', '{t} Turn']
  },
  Velonien: {
    first: set('Alban Amaury Armel Aurèle Aymeric Bastien Benoît Clovis Colin Corentin Cyril Damien Dorian Eliott Eloi Evan Fabien Florent Gaël Gaspard Gautier Ilan Joris Jules Lilian Loïc Lucien Maël Marius Matéo Maxence Nathan Noé Octave Pascal Quentin Rémi Romain Sacha Solal Sylvain Théo Thibault Tristan Ulysse Valentin Yvon Basile Célestin Fantin Léandre Marceau Nils Tanguy Timothée Armand Eddy Gilian'),
    stem: set('Aubrel Bellav Brissac Chantel Corbin Delorm Fauvel Givern Grisel Hautev Jonqu Ladvenn Lavern Marchev Ormess Peyrol Roquel Sauvan Serizi Valcour Verdel Clairv Montel Avrill Estour Quenn'),
    end: set('and as at eau el elle et eux ier in ois on ot oux'),
    town: set('Aubre Clair Corbe Estel Givre Haut Lune Mire Orme Pré Sauge Val Vif Brume'),
    townEnd: set('bois claire fort lac mont rive roc source val'),
    club: ['AS {t}', 'FC {t}', 'Stade {t}', 'Racing {t}', 'Étoile {t}', 'Entente {t}', 'US {t}']
  },
  Rothmark: {
    first: set('Aled Alun Alwyn Arlen Bevan Bran Bryn Cadoc Cai Carwyn Corwin Dafydd Darrel Declan Dewi Dylan Eifion Elwyn Emlyn Emrys Evander Gareth Garnet Geraint Gethin Harlan Huw Idris Ieuan Iwan Jarvis Keir Kelvin Lewin Llew Macsen Madoc Merrick Morgan Neville Niall Orrin Osric Owen Perrin Quillan Rhodri Rhys Rowan Selwyn Talbot Tavish Tristram Wade Wilf Alden Barnaby Corey Elliot Fraser'),
    stem: set('Ash Alder Black Bram Cinder Cole Crow Dray Elm Fair Fallow Fox Gale Harrow Hawk Hazel Kings Larch Marl Mill Oak Raven Rush Sedge Thorn Wick Wren Yew Frost Heron'),
    end: set('brook by combe croft den field ford ham ley more ridge shaw stow well wood worth'),
    town: set('Ald Bray Crow Dun Elder Harrow Mar Quill Red Stan Wold Ember Thistle Rook'),
    townEnd: set('bridge cliff field haven mere mouth port wick'),
    club: ['{t} United', '{t} Rovers', '{t} Town', '{t} Wanderers', '{t} Athletic', '{t} Albion', '{t} County']
  },
  Isteria: {
    first: set('Andrej Anto Berislav Bojan Boran Borna Branimir Branko Damir Davor Dino Domagoj Dragan Dražen Dušan Emil Fran Goran Gordan Hrvoje Ilko Ivor Jakov Janko Jurek Karlo Kazimir Krešo Lovro Luben Marin Matej Mislav Mladen Nenad Neven Ognjen Ostoja Petar Radan Rastko Renato Roko Siniša Slaven Srđan Stanko Stjepan Tihomir Tonći Vedran Velimir Vinko Vjeko Vuk Zdravko Zoran Zvonko Bartol Miran'),
    stem: set('Bel Bistr Breg Brez Crn Dubrav Golub Grm Hrast Jarun Jasen Jelen Kamen Klad Lip Mrak Orlov Planin Rosn Smil Sokol Tisov Trn Vihor Vodan Vrel Zelen Zor Javor Drag'),
    end: set('ac an anić ar ek ević ić inac injak ovac ović ušić evski nik'),
    town: set('Beli Crni Dugi Gornji Novi Sivi Stari Tihi Visoki Zlatni Donji Mali'),
    townEnd: [' Brod', ' Vrh', ' Dol', ' Gaj', ' Most', ' Kamen', ' Izvor', ' Hrast'],
    club: ['NK {t}', 'FK {t}', 'Sloga {t}', 'Radnik {t}', 'HNK {t}', 'Mladost {t}']
  }
};
// Zusammensetzungen, die zu nah an bekannten Personen oder Orten liegen oder schlecht klingen
const BLOCK = new Set(('Brandau Brandt Ebermann Sandmann Lindemann Kornfeld Grauer Sander Sturmann Kalter ' +
  'Salvini Marvala Valdorez Ashley Wickham Kingsley Millwood Milford Blackmore Blackwell Thornton Colby Coleman Colefield Crowley Marley Millham Foxwell ' +
  'Lindstrøm Lindstad Lundstrøm Lundby Strandli Solstad Solheim Solbakken Engstad Engstrøm Bråten Nesheim Vikstrøm Skogstad Granli ' +
  'Corbinet Montelier Delormeau Fauvelle Belić Lipić Zorić Zoran Dragan Jelenić Brezović Golubić ' +
  'Redbridge Altstadt Neustadt Dachser Aasås Dyrmyr Coleridge Oakley Oakwell Millwell Rushden Rushmore Cinderford Fairford Ormesson Chantelle Jasenovac Bregović Valmont').split(' '));
// Wortfuge sauber halten: kein doppelter Buchstabe an der Fuge, keine doppelte Silbe, keine Vokalhäufung
export function join(a, b) {
  const x = a.toLowerCase(), y = b.toLowerCase(), s = a + b;
  if (x.slice(-1) === y[0] || x.slice(-2) === y.slice(0, 2) || (x.length > 2 && y.startsWith(x.slice(-3))) || y.startsWith(x)) return null;
  if (/[aeiouyäöüåø]$/.test(x) && /^[aeiouyäöüåø]/.test(y)) return null;
  return BLOCK.has(s) ? null : s;
}
const combine = (w, stems, ends) => { for (let i = 0; i < 20; i++) { const s = join(pick(w, stems), pick(w, ends)); if (s) return s; } return null; };
const taken = (w, used, n) => (used && used.has(n)) || !!(w.hall && w.hall.some((e) => e.n === n));

export function playerName(w, country, used) {
  const s = SOUND[country];
  for (let i = 0; i < 200; i++) {
    const first = pick(w, s.first); let last = combine(w, s.stem, s.end);
    // Nach vielen Fehlversuchen Doppelnamen, damit die Namen auch in sehr vollen Welten eindeutig bleiben
    if (last && i >= 60) { const more = combine(w, s.stem, s.end); last = more && more !== last ? last + '-' + more : null; }
    if (!last) continue;
    const n = first + ' ' + last;
    if (!taken(w, used, n)) { if (used) used.add(n); return n; }
  }
  throw new Error('Keine freien Namen mehr für ' + country);
}
export function clubName(w, country, used) {
  const s = SOUND[country];
  for (let i = 0; i < 400; i++) {
    const town = combine(w, s.town, s.townEnd);
    if (town && !used.has(town)) { used.add(town); return { town, name: pick(w, s.club).replace('{t}', town) }; }
  }
  throw new Error('Keine freien Ortsnamen mehr für ' + country);
}
