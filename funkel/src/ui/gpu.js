// Wenn die 3D-Grafik ausfällt: verständlich sagen, was los ist und was hilft.
const HELP = 'Schließe andere 3D-Seiten und Videos und lade neu. Hilft das nicht, beende den Browser ganz und öffne ihn wieder.';
function sheet(title, text) {
  const box = document.createElement('div'); box.id = 'gpuTrouble'; box.setAttribute('role', 'alert');
  const add = (tag, value) => { const e = document.createElement(tag); e.textContent = value; box.appendChild(e); return e; };
  add('h2', title); add('p', text); add('p', HELP);
  const again = add('button', 'Neu laden'); again.type = 'button'; again.className = 'primary'; again.onclick = () => location.reload();
  document.body.appendChild(box); return box;
}
export function gpuFailed() {
  const boot = document.getElementById('boot'); if (boot) boot.remove();
  sheet('3D-Grafik nicht verfügbar', 'Der Browser gibt dieser Seite gerade keine 3D-Grafik. Meist hat er sie nach einem Grafikabsturz vorübergehend gesperrt.');
}
export function watchGpu(canvas, { onLost } = {}) {
  let box = null;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!box) box = sheet('Grafik unterbrochen', 'Die 3D-Grafik ist abgestürzt. Wir warten kurz, ob sie zurückkommt.'); if (onLost) onLost(); });
  canvas.addEventListener('webglcontextrestored', () => { if (box) { box.remove(); box = null; } });
}
