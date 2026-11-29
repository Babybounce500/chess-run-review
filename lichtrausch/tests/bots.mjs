// Testfahrer: guter Fahrer (KI-Steuerung für den Spielerplatz) und fauler Dauer-Gas-Fahrer.
import { stepRace } from '../src/race.js';
import { createBrain, aiDrive } from '../src/ai.js';
import { DT, yawLimit } from '../src/physics.js';
import { clamp, wrapAngle } from '../src/util.js';
import { pointAt } from '../src/track.js';

export const proBot = (persona = 'ace', skill = 1) => { let brain = null; return (race) => { if (!brain) brain = createBrain(persona, 99, skill); return aiDrive(race.player, race, brain, DT); }; };

// nur Gas und grob der Mitte nach lenken: kein Bremsen, kein Drift, kein Nitro
export const lazyBot = () => (race) => {
  const c = race.player;
  let tx, tz;
  if (race.track.arena) { tx = 0; tz = 0; }
  else if (c.path >= 0 && c.bidx < race.track.branches[c.path].path.n - 10) { const Q = race.track.branches[c.path].path, i = Math.min(Q.n - 1, c.bidx + 8); tx = Q.x[i]; tz = Q.z[i]; }
  else { const p = pointAt(race.track, c.s + 18); tx = p.x; tz = p.z; }
  const a = wrapAngle(Math.atan2(tx - c.x, tz - c.z) - c.h);
  return { steer: clamp(-a * 3, -1, 1), gas: 1, brake: 0, drift: false, boost: false, trail: false };
};
// nur Gas, gar nichts sonst
export const gasBot = () => () => ({ steer: 0, gas: 1, brake: 0, drift: false, boost: false, trail: false });

export function runRace(race, bot, maxT = 600, each) {
  let stepsMax = Math.ceil((maxT + 4) / DT);
  while (race.state !== 'done' && stepsMax-- > 0) { const ev = stepRace(race, bot(race), DT); if (each) each(race, ev); }
  return race.result;
}
export { yawLimit };
