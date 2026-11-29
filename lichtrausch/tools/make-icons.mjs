// Erzeugt die App-Symbole auf einer Zeichenfläche in Chrome (headless). Aufruf: node tools/make-icons.mjs
// Vorher die gemeinsame Browser-Sperre holen.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
for (const size of [192, 512]) {
  const data = await page.evaluate((size) => {
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / 512, size / 512);
    g.fillStyle = '#020812'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#0e4a76'; g.lineWidth = 3;
    for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(256 + i * 14, 250); g.lineTo(256 + i * 110, 512); g.stroke(); }
    for (let i = 0; i < 8; i++) { const y = 250 + i * i * 5 + i * 6; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.lineCap = 'round'; g.shadowBlur = 28;
    const trail = (color, pts) => { g.strokeStyle = g.shadowColor = color; g.lineWidth = 18; g.beginPath(); g.moveTo(...pts[0]); g.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); g.stroke(); };
    trail('#ff3fd2', [[60, 500], [90, 340], [400, 380], [330, 250]]);
    trail('#22e6ff', [[430, 500], [440, 360], [130, 340], [230, 236]]);
    g.shadowColor = '#22e6ff'; g.fillStyle = '#e8feff'; g.beginPath(); g.arc(230, 232, 24, 0, 7); g.fill();
    g.textAlign = 'center'; g.font = 'italic 900 88px "Segoe UI", Arial';
    g.shadowColor = '#22e6ff'; g.fillStyle = '#e4fdff'; g.fillText('LICHT', 256, 112); g.shadowColor = '#ff3fd2'; g.fillStyle = '#ffe3f7'; g.fillText('RAUSCH', 256, 196);
    return c.toDataURL('image/png').split(',')[1];
  }, size);
  fs.writeFileSync(new URL('../icons/icon-' + size + '.png', import.meta.url), Buffer.from(data, 'base64'));
}
await browser.close();
console.log('Symbole erzeugt');
