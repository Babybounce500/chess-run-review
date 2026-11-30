// Gemeinsamer Kalender: Tag = Woche * 7 (Wochenende) oder + 3 (unter der Woche).
export const weekend = (week) => week * 7;
export const midweek = (week) => week * 7 + 3;
export const SUPERCUP = weekend(0);
export const LEAGUE_WEEKS = Array.from({ length: 34 }, (_, i) => i + 1);        // Heimatligen: 34 Spieltage
export const ABROAD_WEEKS = LEAGUE_WEEKS.filter((_, i) => i % 3 !== 2).slice(0, 22);   // Ausland: 22 Spieltage
export const CUP_DAYS = [midweek(2), midweek(6), midweek(11), midweek(17), midweek(25), weekend(35)];
export const CUP_NAMES = ['Vorrunde', 'Runde der 32', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'Finale'];
export const PHASE_DAYS = [3, 5, 8, 10, 13, 15, 18, 20].map(midweek);
export const KO_DAYS = [['Zusatzrunde', midweek(22), midweek(24)], ['Achtelfinale', midweek(26), midweek(28)], ['Viertelfinale', midweek(30), midweek(31)], ['Halbfinale', midweek(33), midweek(34)]];
export const FINAL_DAY = weekend(36);
export const RELEGATION_DAYS = [midweek(35), midweek(36)];
export const WINTER = weekend(19) + 1;
export const SEASON_DAYS = 52 * 7;
