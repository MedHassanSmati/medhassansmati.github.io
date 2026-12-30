// Cards, list view and buttons. Works even if 3D is not available.
const $ = s => document.querySelector(s);
const body = document.body;
const UI = { stop: 0, shown: -1, drive: null, home: null };

const dl = a => `<dl class="sk2">${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const cvBtn = `<a class="btn go" href="${CV}" target="_blank" rel="noopener">${tr_('Download CV (PDF)')}</a>`;
function details(s) {
  if (s.id === 'skills') return dl(SKILLS);
  if (s.id === 'ai') return `<p>${AINOTE}</p>` + dl(AI);
  if (s.id === 'cv') return `<div class="cvj">${JOBS.map(j => `<p><b>${j[0]}</b><span>${j[1]}</span></p>`).join('')}</div>` + cvBtn;
  return `<p class="meta">${s.kind}</p>` +
    (s.proof ? `<p class="proof">${s.proof}</p>` : '') +
    (s.about ? `<p>${s.about}</p>` : '') +
    `<p><b>${s.id === 'contact' ? tr_('Email') : tr_('My role')}</b><br>${s.role}</p>` +
    (s.did.length ? `<ul class="did">${s.did.map(d => `<li>${d}</li>`).join('')}</ul>` : '') +
    (s.id === 'contact' ? `<button class="go" data-copy>${tr_('Copy email')}</button>` : '') +
    (s.link ? `<a class="btn ${s.id === 'contact' ? 'alt' : 'go'}" href="${s.link[1]}" target="_blank" rel="noopener">${s.link[0]}</a>` : '');
}
const article = s => `<article class="g">${s.video ? `<video src="${s.video}" poster="${s.img}" muted loop playsinline preload="none" aria-label="${s.name} gameplay"></video>` : `<img src="${s.img}" alt="${s.name} gameplay" loading="lazy">`}<div class="x"><h3>${s.name}</h3>${details(s)}</div></article>`;
const PC = ['rogue', 'autonomica', 'gambit', 'bananaclip', 'trenches'], MOB = ['saniboy', 'liquid', 'balance', 'fuel'], byId = id => STOPS.find(s => s.id === id);
$('#gamesList').innerHTML = `<h2 class="gh">${tr_('PC and web games')}</h2>${PC.map(id => article(byId(id))).join('')}<h2 class="gh m">${tr_('Mobile games')}</h2>${MOB.map(id => article(byId(id))).join('')}`;
$('#aiNote').textContent = AINOTE; $('#aiList').innerHTML = AI.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
$('#skillList').innerHTML = SKILLS.map(([k, v]) => `<p><b>${k}</b>${v}</p>`).join('');
document.querySelectorAll('[data-cv]').forEach(a => { a.href = CV; });
// list videos play only while they are on screen
if (window.IntersectionObserver && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }), { threshold: .4 }); document.querySelectorAll('#gamesList video').forEach(v => io.observe(v)); }
$('#jobs').innerHTML = JOBS.map(j => `<div class="job"><span>${j[0]}</span><b>${j[1]}</b><p>${j[2]}</p></div>`).join('');

UI.card = i => {
  if (i === UI.shown) return;
  UI.shown = i;
  const c = $('#card'), garage = i >= 0 && STOPS[i].id === 'garage';
  UI.tune(garage || UI.pinned, garage);
  if (garage) { c.classList.remove('on'); UI.pick((i + 1) % STOPS.length); return; }
  if (i < 0) { c.classList.remove('on'); return; }
  const s = STOPS[i];
  c.innerHTML = `${s.img && !s.video ? `<img src="${s.img}" alt="">` : ''}<div class="in"><h2>${{ contact: tr_('Let’s talk'), ai: tr_('How I work with AI'), cv: tr_('Work history') }[s.id] || s.name}</h2>${details(s)}</div>`;
  c.scrollTop = 0; c.classList.add('on');
  UI.pick((i + 1) % STOPS.length);
};
// ---------- car tuning ----------
UI.setup = { grip: .5, engine: .5, susp: .5, steer: .5 }; UI.pinned = false;
$('#sliders').innerHTML = TUNE.map(([k, n, lo, hi]) => `<div class="sl"><label for="t-${k}">${n}</label><output id="o-${k}">50</output><input type="range" id="t-${k}" min="0" max="100" value="50"><small>${lo}</small><small>${hi}</small></div>`).join('');
$('#setups').innerHTML = Object.keys(SETUPS).map(n => `<button data-setup="${n}" aria-pressed="${n === 'Standard'}">${tr_(n)}</button>`).join('');
const same = () => { const now = TUNE.map(([k]) => Math.round(UI.setup[k] * 100)).join(); document.querySelectorAll('[data-setup]').forEach(b => b.setAttribute('aria-pressed', SETUPS[b.dataset.setup].join() === now)); };
UI.set = (k, v) => { UI.setup[k] = v / 100; $('#t-' + k).value = v; $('#t-' + k).style.setProperty('--v', v + '%'); $('#o-' + k).textContent = v; };
TUNE.forEach(([k]) => { const r = $('#t-' + k); r.addEventListener('input', () => { UI.set(k, +r.value); same(); UI.kick && UI.kick(k); }); r.addEventListener('pointerup', () => r.blur()); UI.set(k, 50); });
$('#paints').onclick = e => { const b = e.target.closest('[data-paint]'); if (b) { UI.paint(b.dataset.paint); b.blur(); } };
$('#setups').onclick = e => { const b = e.target.closest('[data-setup]'); if (!b) return; SETUPS[b.dataset.setup].forEach((v, i) => UI.set(TUNE[i][0], v)); same(); b.blur(); UI.kick && UI.kick('susp'); };
UI.tune = on => { document.body.classList.toggle('pinned', on && UI.pinned); $('#tune').classList.toggle('on', on); $('#tuneB').setAttribute('aria-expanded', on); };
$('#tuneB').onclick = () => { const on = !$('#tune').classList.contains('on'); UI.pinned = on; if (on) $('#card').classList.remove('on'); UI.tune(on); $('#tuneB').blur(); };
$('#tuneX').onclick = () => { UI.pinned = false; UI.tune(false); };
$('#tryit').onclick = () => { UI.pinned = true; UI.tune(true); $('#tryit').blur(); UI.hint(tr_(touch ? 'Drag to drive. The settings stay open.' : 'Drive with the arrow keys. The settings stay open.'), 4000); };
// ---------- map ----------
UI.mapInit = M => {
  const X0 = -134, X1 = 134, Z0 = -48, Z1 = 408, col = { R: '#ffc414', L: '#d8321f', M: '#0a4c9c', E: '#0a4c9c', A: '#545b6e' }, box = $('#mapA'), px = p => [(-p[0] - X0) / (X1 - X0) * 100, (Z1 - p[1]) / (Z1 - Z0) * 100], line = p => p.map(q => `${(-q[0]).toFixed(1)},${(-q[1]).toFixed(1)}`).join(' ');
  const pin = (i, cls) => { const s = STOPS[i], [x, y] = px(s.p); return `<button class="pin ${cls}" data-go="${i}" style="left:${x}%;top:${y}%;--c:${col[M.place[s.id]?.[0] || 'E']}">${cls === 'r' ? `<span>${s.name}</span><i></i>` : `<i></i><span>${s.name}</span>`}</button>`; }, tag = (t, x, z, bg, fg) => { const [a, b] = px([x, z]); return `<b class="rd" style="left:${a}%;top:${b}%;background:${bg};color:${fg}">${t}</b>`; };
  box.innerHTML = `<svg viewBox="${X0} ${-Z1} ${X1 - X0} ${Z1 - Z0}" preserveAspectRatio="none" aria-hidden="true"><rect x="${X0}" y="${-Z1}" width="999" height="999" fill="#8fd0ec"/><polygon points="${line(M.shore)}" fill="#a9c86a" stroke="#f6dfa6" stroke-width="7" stroke-linejoin="round"/><rect x="-62" y="${-M.river - 5}" width="124" height="10" fill="#8fd0ec"/>${M.roads.map(([id, p]) => `<polyline points="${line(p)}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>`).join('')}${M.roads.map(([id, p]) => `<polyline points="${line(p)}" fill="none" stroke="${col[id]}" stroke-width="6" stroke-linecap="round"/>`).join('')}<circle cx="0" cy="-16" r="15" fill="#f6dfa6"/></svg>`
    + tag(tr_('Mobile games'), 78, 322, '#d8321f', '#fff') + tag(tr_('Steam and PC'), -78, 322, '#ffc414', '#0b2340') + tag(tr_('Start'), 0, 8, '#0b2340', '#fff')
    + STOPS.map((s, i) => pin(i, M.place[s.id]?.[0] === 'L' ? 'r' : 'l')).join('') + '<svg id="me" viewBox="-13 -13 26 26"><circle r="12" fill="#fff"/><path d="M0-9 7 7 0 3.5-7 7z" fill="#0b2340"/></svg>';
  const fitMap = () => { const k = Math.min((innerWidth - 20) / (X1 - X0), (innerHeight - 82) / (Z1 - Z0)); box.style.width = Math.min((X1 - X0) * k * 1.25, innerWidth - 20) + 'px'; box.style.height = (Z1 - Z0) * k + 'px'; };
  UI.map = on => { $('#map').hidden = !on; if (!on) return; fitMap(); const c = M.car(), [x, y] = px(c), m = $('#me'); m.style.left = x + '%'; m.style.top = y + '%'; m.style.transform = `rotate(${-c[2]}rad)`; $('#mapX').focus({ preventScroll: true }); };
  addEventListener('resize', () => { if (!$('#map').hidden) fitMap(); });
  $('#mapB').onclick = $('#mapN').onclick = () => UI.map(true); $('#mapX').onclick = () => UI.map(false); $('#map').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { UI.map(false); UI.pick(+b.dataset.go); UI.drive(+b.dataset.go); } else if (e.target === $('#map')) UI.map(false); };
  addEventListener('keydown', e => { if (e.key === 'Escape') UI.map(false); if (e.code === 'KeyM' && body.classList.contains('drive') && $('#list').hidden) UI.map($('#map').hidden); });
};
UI.pick = i => { UI.stop = (i + STOPS.length) % STOPS.length; $('#autoName').textContent = STOPS[UI.stop].name; };
UI.hint = (t, ms = 6000) => { const h = $('#hint'); h.textContent = t; h.hidden = !t; clearTimeout(UI.ht); if (t) UI.ht = setTimeout(() => { h.hidden = true; }, ms); };
UI.hint('');
UI.list = on => {
  $('#list').hidden = !on;
  if (on) { $('#list').scrollTop = 0; $('#back').focus({ preventScroll: true }); }
  try { history.replaceState(null, '', on ? '#games' : '#island'); } catch (e) {}
};
// loading screen: v is 0 to 1, and it never goes back
let loadV = 0;
UI.load = (v, t) => { if (v < loadV) return; loadV = v; $('#bar i').style.transform = `scaleX(${v})`; $('#loadN').textContent = Math.round(v * 100) + '%'; if (t) $('#loadT').textContent = tr_(t); if (v >= 1) { body.classList.remove('loading'); setTimeout(() => { $('#load').hidden = true; }, 700); } };
UI.noWorld = () => { UI.load(1); $('#start').hidden = $('#tourB').hidden = true; $('#back').hidden = true; $('#how').textContent = tr_('The 3D island needs WebGL, which is off in this browser. All the games are in the list.'); UI.list(true); };

const touch = matchMedia('(pointer:coarse)').matches;
if (touch) $('#start i').textContent = tr_('Drag anywhere to drive');
$('#tourB').onclick = () => UI.tour && UI.tour();
$('#tourX').onclick = () => UI.tourEnd && UI.tourEnd();
$('#prev').onclick = () => UI.pick(UI.stop - 1);
$('#next').onclick = () => UI.pick(UI.stop + 1);
$('#auto').onclick = () => UI.drive && UI.drive(UI.stop);
$('#contactBtn').onclick = () => { UI.pick(STOPS.length - 1); UI.drive && UI.drive(STOPS.length - 1); };
$('#home').onclick = () => UI.home && UI.home();
$('#back').onclick = () => UI.list(false);
addEventListener('hashchange', () => { const on = location.hash === '#games'; if (on === $('#list').hidden) UI.list(on); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#list').hidden && !$('#back').hidden) UI.list(false); });
document.addEventListener('click', async e => {
  if (e.target.closest('[data-list]')) UI.list(true);
  const b = e.target.closest('[data-copy]');
  if (b) { try { await navigator.clipboard.writeText('medhassansmati@gmail.com'); b.textContent = tr_('Email copied'); } catch (err) { b.textContent = 'medhassansmati@gmail.com'; } setTimeout(() => { b.textContent = tr_('Copy email'); }, 2500); }
});
if (location.hash === '#games') UI.list(true);
