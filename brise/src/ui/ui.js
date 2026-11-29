// Oberfläche aus HTML-Elementen: Aktionsrad, Inventar, Sprechblase, Antworten, Fenster. Texte nur als textContent.
export const $ = (s) => document.querySelector(s);
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'text') e.textContent = v; else if (k === 'on') e.addEventListener('click', v); else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.filter(Boolean)); return e;
}
export const button = (text, on, attrs = {}) => el('button', { type: 'button', text, on, ...attrs });

export function createUI(game) {
  const score = $('#score'), top = $('#top'), bag = $('#bag'), slots = $('#slots'), held = $('#held'), sub = $('#sub'), box = $('#choices'), wheel = $('#wheel'), modal = $('#modal'), label = $('#label'), marks = $('#marks'), dial = $('#dial'), toast = $('#toast');
  let toastTimer = 0, onClose = null, icons = {};
  const api = {
    setIcons(i) { icons = i; },
    show(playing) { top.hidden = bag.hidden = !playing; $('#title').hidden = playing; if (!playing) { api.score(null); api.say(null); api.choices(null); api.closeWheel(); api.label(null); api.marks([]); api.needle(null); toast.hidden = true; } },
    where(name) { $('#where').textContent = name; },
    insets() { const h = (e) => (e.hidden ? 0 : e.getBoundingClientRect().height); const b = $('#slots').getBoundingClientRect(); const bottom = bag.hidden ? 0 : innerHeight - b.top + 4; document.documentElement.style.setProperty('--bag', bottom + 'px'); return { top: h(top), bottom }; },
    inventory(ids, selected, onPick, onLook) {
      slots.replaceChildren(...ids.map((id) => {
        const it = game.items[id], b = el('button', { type: 'button', 'data-item': id, title: it.name, 'aria-label': it.name, class: id === selected ? 'on' : '', 'aria-pressed': String(id === selected) }, el('img', { src: icons[id] || '', alt: '', draggable: 'false' }), el('small', { text: it.short || it.name }));
        let timer = 0, long = false, x = 0, y = 0;
        b.addEventListener('pointerdown', (e) => { long = false; x = e.clientX; y = e.clientY; clearTimeout(timer); if (e.button === 0) timer = setTimeout(() => { long = true; onLook(id); }, 520); });
        b.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 12) clearTimeout(timer); });
        for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => clearTimeout(timer));
        b.addEventListener('click', () => { if (long) { long = false; return; } onPick(id); });
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); clearTimeout(timer); if (!long) onLook(id); long = e.pointerType === 'touch'; });
        return b;
      }));
      held.hidden = !selected;
      if (selected) held.firstElementChild.textContent = game.items[selected].name + ' benutzen mit …';
    },
    revealItem(id) { const b = slots.querySelector('[data-item="' + id + '"]'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); },
    say(who, text) {
      sub.hidden = !who; if (!who) return;
      const s = game.speakers[who]; sub.querySelector('b').textContent = s.name; sub.querySelector('b').style.color = s.color; sub.querySelector('p').textContent = text;
    },
    choices(list, onChoose, head, foot) {
      box.hidden = !list; bag.style.visibility = list ? 'hidden' : '';
      box.classList.toggle('duel', !!head);
      if (list) box.replaceChildren(...[head, ...list.map((c, i) => el('button', { type: 'button', 'data-choice': c.id, on: () => onChoose(c.id) }, el('span', { text: String(i + 1) }), document.createTextNode(c.text))), foot].filter(Boolean));
    },
    choicesHeight() { return box.hidden ? 0 : innerHeight - box.getBoundingClientRect().top; },
    score(d) {
      score.hidden = !d; if (!d) return;
      const dots = (n, max) => Array.from({ length: max }, (_, i) => el('i', { class: i < n ? 'on' : '' }));
      score.setAttribute('aria-label', 'Joris ' + d.you + ', ' + d.name + ' ' + d.foe);
      score.dataset.you = d.you; score.dataset.foe = d.foe;
      score.replaceChildren(el('b', { text: 'Joris' }), el('span', {}, ...dots(d.you, d.win)), el('em', { text: ':' }), el('span', { class: 'foe' }, ...dots(d.foe, d.lose)), el('b', { text: d.name }));
    },
    openWheel(x, y, name, onVerb, focus) {
      wheel.hidden = false; label.hidden = true; wheel.querySelector('.name').textContent = name;
      const half = Math.min(innerWidth / 2 - 2, Math.max(112, name.length * 3.8 + 14)), ins = api.insets();
      wheel.style.left = Math.max(half, Math.min(innerWidth - half, x)) + 'px';
      wheel.style.top = Math.max(ins.top + 110, Math.min(innerHeight - Math.max(ins.bottom, 20) - 82, y)) + 'px';
      wheel.querySelectorAll('button').forEach((b) => { b.onclick = () => onVerb(b.dataset.verb); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; });
      if (focus) wheel.querySelector('button').focus(); else if (document.activeElement) document.activeElement.blur();
    },
    closeWheel() { wheel.hidden = true; },
    get wheelOpen() { return !wheel.hidden; },
    label(text, x, y) { label.hidden = !text; if (!text) return; label.textContent = text; const w = label.offsetWidth / 2 + 4; label.style.left = Math.max(w, Math.min(innerWidth - w, x)) + 'px'; label.style.top = Math.max(80, y) + 'px'; },
    marks(list) {
      while (marks.children.length > list.length) marks.lastChild.remove();
      const placed = [], ins = list.length ? api.insets() : null;
      list.forEach((m, i) => {
        const s = marks.children[i] || marks.appendChild(el('span'));
        if (s.textContent !== m.text) s.textContent = m.text;
        const w = s.offsetWidth || 90; const x = Math.max(w / 2 + 3, Math.min(innerWidth - w / 2 - 3, m.x));
        let y = Math.max(ins.top + 12, Math.min(innerHeight - ins.bottom - 12, m.y));
        // Schilder nicht übereinander
        for (let n = 0; n < 14 && placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < 20); n++) y += 21;
        placed.push({ x, y, w }); s.style.left = x + 'px'; s.style.top = y + 'px';
      });
    },
    needle(mode, angle) {
      dial.hidden = mode === null;
      if (mode === null) return;
      dial.classList.toggle('hot', mode === 'luege');
      dial.querySelector('.word').textContent = { luege: 'Flunkerei!', dumm: 'Dummer Einfall in Sicht', ruhig: 'Alles ehrlich', unruhig: 'Die Nadel zögert', wirr: 'Drei Meinungen' }[mode];
      dial.querySelector('.needle').style.transform = 'rotate(' + angle + 'rad)';
    },
    toast(text, seconds = 2.6) { toast.textContent = text; toast.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, seconds * 1000); },
    modal(title, body, buttons, opts = {}) {
      modal.hidden = false; modal.classList.toggle('low', !!opts.low); onClose = opts.onClose || null; modal.dataset.locked = opts.locked ? '1' : '';
      modal.querySelector('h2').textContent = title; modal.querySelector('.body').replaceChildren(...body); modal.querySelector('.body').scrollTop = 0;
      modal.querySelector('.foot').replaceChildren(...buttons);
      const f = modal.querySelector('.foot button'); if (f) f.focus({ preventScroll: true });
    },
    close(force) { if (modal.hidden || (!force && modal.dataset.locked)) return false; modal.hidden = true; const f = onClose; onClose = null; if (f) f(); return true; },
    get modalOpen() { return !modal.hidden; }
  };
  return api;
}
