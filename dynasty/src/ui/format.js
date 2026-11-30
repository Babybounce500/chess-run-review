export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (t) => (Math.abs(t) >= 1000 ? (t / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Mio.' : Math.round(t) + ' Tsd.');
