// Messlauf (kein Test): wie schlägt sich der Bot in jedem Rennen? node tests/race-probe.mjs [Rennen ...]
import { createWorld } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState } from '../src/sim.js';
import { createLife } from '../src/life.js';
import { RACES, QUESTS, stepsOf, testJump, questById, startQuest, abortQuest, freshStory } from '../src/story/engine.js';
import { createBot, tickBot } from './bot.mjs';
import { DT } from '../src/config.js';
import { raceCourse } from '../src/story/race.js';

const only = process.argv.slice(2), tops = (process.env.TOPS || '25').split(',').map(Number);
const worlds = {};
for (const r of RACES) {
  if (only.length && !only.includes(r.id)) continue;
  const city = r.city || 'neonbay'; worlds[city] = worlds[city] || createWorld(CITIES[city]);
  const world = worlds[city];
  for (const top of tops) {
    const st = createState(world); st.story = freshStory(); createLife(world, st, { cars: 10, peds: 10 }, 5);
    const q = questById(r.id) || { id: r.id };
    const host = r.hidden ? QUESTS.find((q) => q.steps.some((x) => x.type === 'race' && x.race === r.id)) : null;
    startQuest(world, st, host ? host.id : r.id); if (!st.quest) { console.log(r.id, 'versteckt'); continue; }
    if (host) { const idx = stepsOf(st).findIndex((x) => x.type === 'race'); testJump(world, st, idx); }
    const bot = createBot(world, st); bot.raceTop = top; if (process.env.GRIP) bot.raceGrip = Number(process.env.GRIP); bot.pick = () => 0;
    let t = 0, ev = null, margin = null;
    while (st.quest && t < 900) { const V = st.quest && st.quest.vars; if (V && V.course && V.count <= 0) { const rv = st.actors.filter((c) => c.actor.role === 'rival'); margin = Math.min(...rv.map((c) => c.actor.finish ? -1 : (V.course.path.len - c.actor.s) / Math.max(c.actor.v, 9))); }
    const es = tickBot(bot); for (const e of es) if (e.type === 'raceDone') ev = e; t += DT; if (st.quest && st.quest.failed) break; }
    console.log(r.id.padEnd(4), 'top', top, ev ? 'Platz ' + ev.place + ' Zeit ' + ev.time.toFixed(1) + (ev.rivals ? ' Vorsprung ca. ' + (margin === null ? '?' : margin.toFixed(1)) + ' s, Gegner im Ziel vorher: ' + ev.rivals.map((x) => x.toFixed(1)).join('/') : '') : 'kein Ziel: ' + (st.quest && st.quest.failed ? st.quest.failed.reason : 'Zeitlimit'), 'rivals', r.rivals.length, 'Länge', Math.round(raceCourse(world, r).path.len), 'Ø', ev ? (raceCourse(world, r).path.len / ev.time).toFixed(1) + ' m/s' : '');
  }
}
