// Zeichnet die App-Symbole in einem unsichtbaren Browser.   NODE_PATH=... node tools/make-icons.cjs
const fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--disable-gpu'] });
  const page = await browser.newPage();
  for (const size of [192, 512]) {
    const data = await page.evaluate((s) => {
      const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); g.scale(s / 512, s / 512);
      const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#1b2160'); q.addColorStop(0.6, '#b04f86'); q.addColorStop(1, '#ff9a52'); g.fillStyle = q; g.fillRect(0, 0, 512, 512);
      g.fillStyle = '#2a1636'; g.beginPath(); g.moveTo(0, 512); g.lineTo(0, 300); g.quadraticCurveTo(70, 430, 260, 436); g.lineTo(512, 436); g.lineTo(512, 512); g.fill();
      g.translate(280, 220); g.rotate(-0.5); g.fillStyle = '#ffc23c'; g.beginPath(); g.roundRect(-150, -26, 300, 52, 26); g.fill();
      g.fillStyle = '#fff4e6'; for (const x of [-90, 90]) { g.beginPath(); g.arc(x, 52, 28, 0, 7); g.fill(); }
      return c.toDataURL('image/png').split(',')[1];
    }, size);
    fs.writeFileSync(path.join(__dirname, '..', 'icons', `icon-${size}.png`), Buffer.from(data, 'base64'));
  }
  await browser.close(); console.log('Symbole erstellt');
})();
