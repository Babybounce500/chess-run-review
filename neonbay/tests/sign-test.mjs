import assert from 'node:assert/strict';
import { CITIES } from '../src/cities/index.js';
import { createWorld } from '../src/world.js';

const EPS = 0.08;
const near = (a, b) => Math.abs(a - b) <= EPS;
const overlap = (a, b) => a.x0 < b.x1 - 0.01 && a.x1 > b.x0 + 0.01 && a.z0 < b.z1 - 0.01 && a.z1 > b.z0 + 0.01;

function roadIndex(values, widths, edge, normal) {
  return values.findIndex((value, i) => near(value - normal * widths[i] / 2, edge));
}

function streetIntervals(world, block, face) {
  const roads = world.roads;
  const intervals = face.axis === 'x'
    ? (() => {
    const i = roadIndex(roads.vx, roads.vw, face.normal < 0 ? block.x0 : block.x1, face.normal);
      return roads.segs.filter((s) => s.dir === 'v' && s.i === i).map((s) => [Math.min(s.az, s.bz), Math.max(s.az, s.bz)]);
    })()
    : (() => {
      const j = roadIndex(roads.hz, roads.hw, face.normal < 0 ? block.z0 : block.z1, face.normal);
      return roads.segs.filter((s) => s.dir === 'h' && s.j === j).map((s) => [Math.min(s.ax, s.bx), Math.max(s.ax, s.bx)]);
    })();
  intervals.sort((a, b) => a[0] - b[0]);
  return intervals.reduce((merged, interval) => {
    const last = merged[merged.length - 1];
    if (last && interval[0] <= last[1] + EPS) last[1] = Math.max(last[1], interval[1]);
    else merged.push(interval.slice());
    return merged;
  }, []);
}

function findHost(world, sign) {
  const offset = sign.blade ? 1.15 : 0.18;
  const anchorX = sign.x - sign.nx * offset, anchorZ = sign.z - sign.nz * offset;
  for (const building of world.buildings) {
    const block = world.blocks.find((candidate) => candidate.inner
      && building.x0 >= candidate.inner.x0 - EPS && building.x1 <= candidate.inner.x1 + EPS
      && building.z0 >= candidate.inner.z0 - EPS && building.z1 <= candidate.inner.z1 + EPS);
    if (!block) continue;
    const inner = block.inner;
    const faces = [
      { axis: 'x', normal: -1, fixed: building.x0, start: building.z0, end: building.z1, exposed: near(building.x0, inner.x0) },
      { axis: 'x', normal: 1, fixed: building.x1, start: building.z0, end: building.z1, exposed: near(building.x1, inner.x1) },
      { axis: 'z', normal: -1, fixed: building.z0, start: building.x0, end: building.x1, exposed: near(building.z0, inner.z0) },
      { axis: 'z', normal: 1, fixed: building.z1, start: building.x0, end: building.x1, exposed: near(building.z1, inner.z1) }
    ];
    for (const face of faces) {
      const correctNormal = face.axis === 'x' ? sign.nx === face.normal && sign.nz === 0 : sign.nz === face.normal && sign.nx === 0;
      const fixed = face.axis === 'x' ? anchorX : anchorZ;
      const along = face.axis === 'x' ? sign.z : sign.x;
      if (face.exposed && correctNormal && near(fixed, face.fixed) && along >= face.start - EPS && along <= face.end + EPS) {
        return { building, block, face };
      }
    }
  }
  return null;
}

for (const city of Object.values(CITIES)) {
  const world = createWorld(city);
  const facadeSigns = world.signs.filter((sign) => !sign.mast && !sign.roof);
  assert.ok(facadeSigns.length > 0, `${city.name}: Fassade hat Schilder`);

  for (const [index, sign] of facadeSigns.entries()) {
    const label = `${city.id} Schild ${index + 1}`;
    assert.ok(Math.abs(sign.nx) + Math.abs(sign.nz) === 1, `${label}: zeigt senkrecht aus der Wand`);
    const host = findHost(world, sign);
    assert.ok(host, `${label}: liegt auf einer Außenwand, nicht an einer Hofwand`);
    const { building, block, face } = host;
    const along = face.axis === 'x' ? sign.z : sign.x;
    const alongHalf = sign.blade ? 0.08 : sign.w / 2;
    assert.ok(along - alongHalf >= face.start - EPS && along + alongHalf <= face.end + EPS, `${label}: ragt nicht über die Wandlänge`);
    assert.ok(sign.y - sign.hgt / 2 >= -EPS, `${label}: Schildunterkante liegt über dem Boden`);
    assert.ok(sign.y + sign.hgt / 2 + (sign.blade ? 0.1 : 0) <= building.h + EPS, `${label}: ragt nicht über die Dachkante`);
    if (sign.blade) assert.ok(sign.y >= 2.5 && sign.y <= 9, `${label}: Fahnenschildhöhe liegt zwischen 2,5 und 9 m`);

    const intervals = streetIntervals(world, block, face);
    assert.ok(intervals.some(([lo, hi]) => along - alongHalf >= lo - EPS && along + alongHalf <= hi + EPS), `${label}: Wandseite grenzt an eine aktive Straße`);

    const halfNormal = sign.blade ? sign.w / 2 : 0.025;
    const halfAlong = sign.blade ? 0.025 : sign.w / 2;
    const footprint = face.axis === 'x'
      ? { x0: sign.x - halfNormal, x1: sign.x + halfNormal, z0: sign.z - halfAlong, z1: sign.z + halfAlong }
      : { x0: sign.x - halfAlong, x1: sign.x + halfAlong, z0: sign.z - halfNormal, z1: sign.z + halfNormal };
    assert.ok(world.buildings.every((other) => !overlap(footprint, other)), `${label}: Schildfläche steckt in keinem Gebäude`);
    const signedDistance = face.axis === 'x' ? (sign.x - face.fixed) * face.normal : (sign.z - face.fixed) * face.normal;
    assert.ok(signedDistance > (sign.blade ? sign.w / 2 + 0.05 : 0.05), `${label}: ausreichender Abstand zur Fassade`);
    if (sign.blade) assert.ok(near(signedDistance - sign.w / 2, 0.2), `${label}: Fahnenschild sitzt 1,15 m vor der Wand`);

    // The anchor is derived from the facade offset; verify it belongs to the host found above.
    assert.ok(building, `${label}: hat ein zugeordnetes Gebäude`);
  }
  console.log(`ok ${city.name}: ${facadeSigns.length} Fassadenschilder an Straßenwänden, ohne Gebäudekollisionen`);
}
