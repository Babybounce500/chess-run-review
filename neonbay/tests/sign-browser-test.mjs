import { harness } from './harness.mjs';

const T = await harness();
const { ok, sleep, until, shot } = T;

const cases = [
  { city: 'neonbay', blade: false, axis: 'x' },
  { city: 'neonbay', blade: false, axis: 'z' },
  { city: 'neonbay', blade: true, axis: 'x', side: 1 },
  { city: 'neonbay', blade: true, axis: 'x', side: -1 },
  { city: 'neonbay', blade: true, axis: 'z', side: 1 },
  { city: 'neonbay', blade: true, axis: 'z', side: -1 },
  { city: 'kronhafen', blade: false, axis: 'x' },
  { city: 'kronhafen', blade: false, axis: 'z' },
  { city: 'kronhafen', blade: true, axis: 'x', side: 1 },
  { city: 'kronhafen', blade: true, axis: 'x', side: -1 },
  { city: 'kronhafen', blade: true, axis: 'z', side: 1 },
  { city: 'kronhafen', blade: true, axis: 'z', side: -1 },
  { city: 'solseco', blade: false, axis: 'x' },
  { city: 'solseco', blade: false, axis: 'z' }
];

try {
  for (const city of ['neonbay', 'kronhafen', 'solseco']) {
    const page = await T.open({ width: 1280, height: 720 }, `?test&nosw&city=${city}`);
    await page.click('#btnPlay');
    await until(async () => page.evaluate(() => window.__game.sim().tick > 5), 10000, city + ' startet');

    const cityCases = cases.filter((item) => item.city === city);
    for (const item of cityCases) {
      const sign = await page.evaluate(({ blade, axis }) => {
        const world = window.__test.world();
        return world.signs.find((s) => !s.mast && !s.roof && s.blade === blade && (axis === 'x' ? Math.abs(s.nx) === 1 : Math.abs(s.nz) === 1));
      }, item);
      if (!sign) { ok(`${city}: ${item.blade ? 'Fahnen-' : ''}Schild an ${item.axis}-Wand vorhanden`, false); continue; }

      const normal = { x: sign.nx, z: sign.nz };
      const tangent = { x: sign.nz, z: -sign.nx };
      const faceSide = item.side || 1;
      const player = sign.blade
        ? { x: sign.x + normal.x * 5 + tangent.x * faceSide * 18, z: sign.z + normal.z * 5 + tangent.z * faceSide * 18 }
        : { x: sign.x + normal.x * 10, z: sign.z + normal.z * 10 };
      const yaw = Math.atan2(sign.x - player.x, sign.z - player.z);
      await page.evaluate(({ player, yaw }) => window.__test.set({
        mode: 'foot',
        player: { x: player.x, z: player.z, h: yaw, vx: 0, vz: 0 },
        yaw
      }), { player, yaw });

      if (sign.blade) {
        await page.mouse.move(640, 450);
        await page.mouse.down();
        await page.mouse.move(640, 300, { steps: 8 });
        await page.mouse.up();
      }

      const visible = await until(async () => page.evaluate((target) => {
        const canvas = document.querySelector('#stage canvas');
        const point = window.__test.screen(target.x, target.y, target.z);
        return canvas && canvas.width > 0 && canvas.height > 0 && point.front
          && point.x >= 0 && point.x <= canvas.clientWidth
          && point.y >= 0 && point.y <= canvas.clientHeight
          ? { point, canvas: [canvas.width, canvas.height] } : null;
      }, sign), 5000, `${city} Schild im Canvas`);

      const name = `sign-${city}-${item.blade ? 'blade' : 'flat'}-${item.axis}${item.side ? '-' + (item.side > 0 ? 'front' : 'back') : ''}`;
      ok(`${name}: Canvas-Projektion sichtbar`, !!visible, visible);
      if (visible) await shot(page, name);
    }

    ok(`${city}: Browser ohne Laufzeit-/Ladefehler`, page.errors.length === 0 && page.bad.length === 0, { errors: page.errors, responses: page.bad });
    await page.close();
    await sleep(80);
  }
  await T.done();
} catch (error) {
  T.abort(error);
  await T.done();
}
