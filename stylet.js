/* ---------- les notes au stylet (18/12 : « mon bureau nomade : le téléphone, le stylet et les câbles — que je sois ultra performant ») ----------
   Une page lignée plein écran : il écrit au stylet (ou au doigt), la paume posée ne trace rien. La page reste sur le téléphone (dans le stockage de l’appli),
   et il peut la reprendre plus tard. « Lire ma note » : Atlas recopie l'écriture (Mistral avec la clé du téléphone, sinon Groq, sinon la maison)
   et repère ce qu'il y a à faire. Rien ne part sans son clic : dans ses tâches datées, copié, ou partagé par lui. */
const STYLET = (() => {
  const BOITE = 'atlas-stylet', CLE = id => `./__stylet/${encodeURIComponent(id)}.json`;
  let cache = [], pad = null, ecrit = Promise.resolve(); // ecrit : le dernier enregistrement en cours (la liste attend qu'il soit fini)
  const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const quandNote = t => { const d = new Date(t), auj = new Date(); const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); if (d.toDateString() === auj.toDateString()) return `aujourd'hui, ${h}`; const hier = new Date(Date.now() - 86400000); if (d.toDateString() === hier.toDateString()) return `hier, ${h}`; return `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}, ${h}`; };

  // ---------- la mémoire du téléphone : une boîte à part dans le stockage de l'appli (Cache Storage, gardée hors ligne ; sw.js ne vide que « atlas-app… ») ----------
  const boite = () => caches.open(BOITE);
  async function charge() {
    try { await ecrit; } catch (e) { /* rien */ }
    try {
      const b = await boite(), cles = await b.keys();
      cache = (await Promise.all(cles.map(async k => { try { return await (await b.match(k)).json(); } catch (e) { return null; } }))).filter(Boolean).sort((a, b) => b.maj - a.maj);
    } catch (e) { cache = []; }
    return cache;
  }
  async function garde(p) {
    p.maj = Date.now();
    const avant = ecrit, corps = JSON.stringify(p);
    ecrit = (async () => { try { await avant; } catch (e) { /* rien */ } await (await boite()).put(CLE(p.id), new Response(corps, { headers: { 'Content-Type': 'application/json' } })); })();
    await ecrit;
    const i = cache.findIndex(x => x.id === p.id); if (i >= 0) cache.splice(i, 1); cache.unshift(p);
  }
  async function supprime(id) { await (await boite()).delete(CLE(id)); cache = cache.filter(x => x.id !== id); }
  const une = id => cache.find(x => x.id === id);

  // ---------- la page : écrire ----------
  // les traits sont gardés en coordonnées relatives à la largeur de la page (x/L, y/L) : la page se redessine à toutes les tailles
  const ENCRES = [['#1e2a4a', 'Bleu nuit'], ['#111111', 'Noir'], ['#b91c1c', 'Rouge']], EPAIS = [2.2, 3.2, 4.8];
  function ouvrePad(id) {
    const p = id && une(id) ? JSON.parse(JSON.stringify(une(id))) : { id: `n${Date.now()}`, cree: Date.now(), traits: [], texte: '', actions: [] };
    let encre = +(localStorage.getItem('stylet-encre') || 0) || 0, ep = +(localStorage.getItem('stylet-ep') || 1), gomme = false, refaire = [], stylo = false, actif = null, L = 1, modif = false;
    if (!ENCRES[encre]) encre = 0; if (!EPAIS[ep]) ep = 1;
    pad = document.createElement('div'); pad.id = 'stylet-pad';
    pad.innerHTML = `<header class="sp-haut">
<button type="button" class="sp-b" data-sp="fini" title="Garder et fermer">←</button><b class="sp-t">${esc(p.titre || 'Nouvelle note')}</b>
<button type="button" class="sp-b" data-sp="encre" title="Couleur"><i class="sp-pastille"></i></button>
<button type="button" class="sp-b" data-sp="ep" title="Épaisseur"><i class="sp-trait"></i></button>
<button type="button" class="sp-b" data-sp="gomme" title="Gomme : touche un trait pour l'effacer">⌫</button>
<button type="button" class="sp-b" data-sp="annule" title="Annuler">↶</button><button type="button" class="sp-b" data-sp="refait" title="Refaire">↷</button>
<button type="button" class="sp-b" data-sp="vide" title="Tout effacer">🗑</button></header>
<div class="sp-feuille"><canvas></canvas></div>
<footer class="sp-pied"><button type="button" class="sp-lire" data-sp="lire">✨ Lire ma note</button><button type="button" class="sp-garder" data-sp="fini">Garder</button></footer>`;
    document.body.appendChild(pad); document.body.classList.add('stylet-ouvert');
    const cv = pad.querySelector('canvas'), cx = cv.getContext('2d'), feuille = pad.querySelector('.sp-feuille');
    const majOutils = () => {
      pad.querySelector('.sp-pastille').style.background = ENCRES[encre][0];
      pad.querySelector('.sp-trait').style.height = `${EPAIS[ep] + 1}px`; pad.querySelector('.sp-trait').style.background = ENCRES[encre][0];
      pad.querySelector('[data-sp="gomme"]').classList.toggle('on', gomme);
      pad.querySelector('[data-sp="annule"]').disabled = !p.traits.length; pad.querySelector('[data-sp="refait"]').disabled = !refaire.length;
    };
    function taille() {
      const r = feuille.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); cv.style.width = `${r.width}px`; cv.style.height = `${r.height}px`;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); L = r.width; redessine();
    }
    // (18/12, 1er essai de Rémy : « pas précis, ça n'écrit pas bien ») — le trait entier en un seul chemin lissé, jusqu'au dernier point ;
    // pendant l'écriture, seulement le petit bout nouveau (du dernier milieu au nouveau milieu), et le trait complet redessiné au lever du stylet
    const larg = (t, q, l) => t.w * (0.6 + 0.8 * q[2]) * Math.max(0.85, Math.min(1, l / 400));
    const mil = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    function trace(t, c = cx, l = L) {
      const pts = t.p; if (!pts.length) return;
      c.strokeStyle = t.c; c.fillStyle = t.c; c.lineCap = 'round'; c.lineJoin = 'round';
      if (pts.length === 1) { c.beginPath(); c.arc(pts[0][0] * l, pts[0][1] * l, larg(t, pts[0], l) / 2, 0, 7); c.fill(); return; }
      c.lineWidth = larg(t, pts[Math.floor(pts.length / 2)], l);
      c.beginPath(); c.moveTo(pts[0][0] * l, pts[0][1] * l);
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], m = mil(a, pts[i]); c.quadraticCurveTo(a[0] * l, a[1] * l, m[0] * l, m[1] * l); }
      const z = pts[pts.length - 1]; c.lineTo(z[0] * l, z[1] * l); c.stroke();
    }
    function bout(t) { // le petit bout nouveau, pendant qu'il écrit
      const pts = t.p, n = pts.length; if (n < 2) return;
      const a = pts[n - 2], m = mil(a, pts[n - 1]), de = t.m || pts[0];
      cx.strokeStyle = t.c; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.lineWidth = larg(t, pts[n - 1], L);
      cx.beginPath(); cx.moveTo(de[0] * L, de[1] * L); cx.quadraticCurveTo(a[0] * L, a[1] * L, m[0] * L, m[1] * L); cx.stroke();
      t.m = m;
    }
    function redessine() { cx.clearRect(0, 0, cv.width, cv.height); p.traits.forEach(t => trace(t)); }
    const pos = ev => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / L, (ev.clientY - r.top) / L, ev.pointerType === 'pen' ? (ev.pressure || 0.5) : 0.5]; };
    // la paume (18/12, 2e essai : des lettres entières manquaient) : la main posée sur l'écran touchait AVANT le stylet, devenait le contact « principal »,
    // et le stylet était ignoré tant que la main restait posée. Maintenant : une grande surface de contact = la paume, jamais un trait ;
    // et si un contact plus fin arrive pendant un trait qui commence à peine (ou plus large que lui), c'est lui le stylet : on lui donne la main.
    const surf = ev => Math.max(ev.width || 0, ev.height || 0);
    const paume = ev => ev.pointerType === 'touch' && (stylo || surf(ev) > 44);
    function gommeA(pt) {
      const d = 14 / L, avant = p.traits.length;
      p.traits = p.traits.filter(t => !t.p.some(q => Math.abs(q[0] - pt[0]) < d && Math.abs(q[1] - pt[1]) < d));
      if (p.traits.length !== avant) { modif = true; refaire = []; redessine(); majOutils(); }
    }
    cv.addEventListener('pointerdown', ev => {
      if (ev.pointerType === 'pen') stylo = true;
      if (paume(ev)) return;
      if (actif) {
        const fin_ = !actif.gomme && actif.touch && (surf(ev) && actif.surf ? surf(ev) < actif.surf - 6 : false) || (!actif.gomme && actif.touch && actif.t.p.length < 4);
        if (!fin_) return;
        actif = null; redessine(); // le trait précédent était la main : effacé
      }
      ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* rien */ }
      const pt = pos(ev);
      if (gomme) { actif = { id: ev.pointerId, gomme: true }; gommeA(pt); return; }
      actif = { id: ev.pointerId, touch: ev.pointerType === 'touch', surf: surf(ev), t: { c: ENCRES[encre][0], w: EPAIS[ep], p: [pt] } };
      trace(actif.t);
    });
    cv.addEventListener('pointermove', ev => {
      if (!actif || ev.pointerId !== actif.id) return;
      ev.preventDefault();
      const evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev];
      for (const e of (evs.length ? evs : [ev])) {
        const pt = pos(e);
        if (actif.gomme) { gommeA(pt); continue; }
        const pts = actif.t.p, der = pts[pts.length - 1];
        const lis = [der[0] + 0.75 * (pt[0] - der[0]), der[1] + 0.75 * (pt[1] - der[1]), pt[2]]; // un léger lissage : l'embout d'un stylet passif tremble de quelques pixels
        if (Math.hypot(lis[0] - der[0], lis[1] - der[1]) * L < 0.6) continue;
        pts.push(lis); bout(actif.t);
      }
    });
    const fin = ev => {
      if (!actif || ev.pointerId !== actif.id) return;
      if (!actif.gomme) { const pt = pos(ev), t = actif.t, z = t.p[t.p.length - 1]; if (t.p.length > 1 && Math.hypot(pt[0] - z[0], pt[1] - z[1]) * L > 0.6) t.p.push(pt); delete t.m; p.traits.push(t); refaire = []; modif = true; }
      actif = null; redessine(); majOutils();
    };
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
    feuille.addEventListener('touchmove', ev => ev.preventDefault(), { passive: false }); // la page ne défile ni ne zoome pendant qu'il écrit
    async function ferme(lire) {
      removeEventListener('resize', taille);
      if (p.traits.length && (modif || !p.png)) { p.png = image(p, 900, 'image/png'); if (modif) { p.lue = false; } await garde(p); }
      pad.remove(); pad = null; document.body.classList.remove('stylet-ouvert');
      if (!p.traits.length) { if (une(p.id)) await supprime(p.id); return ESPACE.ouvert() ? ESPACE.ouvre('notes') : null; }
      if (lire) return ESPACE.ouvre('notes', null, null, `st:${p.id}`, { lire: p.id });
      return ESPACE.ouvre('notes', null, null, `st:${p.id}`);
    }
    pad.addEventListener('click', ev => {
      const b = ev.target.closest('[data-sp]'); if (!b) return;
      const a = b.dataset.sp;
      if (a === 'fini') return ferme(false);
      if (a === 'lire') { if (!p.traits.length) return toast('Écris d’abord ta note'); return ferme(true); }
      if (a === 'encre') { encre = (encre + 1) % ENCRES.length; gomme = false; localStorage.setItem('stylet-encre', encre); toast(ENCRES[encre][1]); }
      if (a === 'ep') { ep = (ep + 1) % EPAIS.length; gomme = false; localStorage.setItem('stylet-ep', ep); toast(['Fin', 'Moyen', 'Épais'][ep]); }
      if (a === 'gomme') gomme = !gomme;
      if (a === 'annule' && p.traits.length) { refaire.push(p.traits.pop()); modif = true; redessine(); }
      if (a === 'refait' && refaire.length) { p.traits.push(refaire.pop()); modif = true; redessine(); }
      if (a === 'vide' && p.traits.length && confirm('Effacer toute la page ?')) { refaire = p.traits.slice().reverse(); p.traits = []; modif = true; redessine(); }
      majOutils();
    });
    addEventListener('resize', taille);
    requestAnimationFrame(() => { taille(); majOutils(); });
  }
  // ---------- la note en texte (18/12, 3e essai : « ça ne va pas avec le stylet, il faut faire autrement ») ----------
  // il écrit au stylet DANS LE CLAVIER « écriture manuscrite » du téléphone (Gboard, Samsung…) : la reconnaissance du téléphone est faite pour ça,
  // le texte arrive au fur et à mesure dans la note. Atlas n'a plus qu'à en tirer les choses à faire.
  function ouvreTexte(id) {
    const p = id && une(id) ? une(id) : { id: `n${Date.now()}`, cree: Date.now(), mode: 'texte', traits: [], texte: '', actions: [] };
    let modif = false, t0 = 0, aideVue = false; try { aideVue = localStorage.getItem('stylet-aide-clavier') === '1'; } catch (e) { /* rien */ }
    pad = document.createElement('div'); pad.id = 'stylet-pad'; pad.className = 'st-ecrit';
    pad.innerHTML = `<header class="sp-haut"><button type="button" class="sp-b" data-sp="fini" title="Garder et fermer">←</button><b class="sp-t">${esc(p.titre || 'Nouvelle note')}</b><button type="button" class="sp-b" data-sp="aide" title="Écrire au stylet">?</button></header>
<div class="st-aide"${aideVue ? ' hidden' : ''}><b>Écrire au stylet :</b> sur le clavier, passe en <b>écriture manuscrite</b> (Gboard : touche ⚙ ou l'icône 🌐 / ✍️ ; à activer une fois dans Gboard → Paramètres → Langues → Français → coche « Écriture manuscrite »). Écris sur le clavier, le texte arrive ici.<button type="button" data-sp="compris">Compris</button></div>
<textarea id="st-saisie" class="st-saisie" placeholder="Ta note…" autocapitalize="sentences" spellcheck="true" enterkeyhint="enter">${esc(p.texte || '')}</textarea>
<footer class="sp-pied"><button type="button" class="sp-lire" data-sp="lire">✨ Mes tâches</button><button type="button" class="sp-garder" data-sp="fini">Garder</button></footer>`;
    document.body.appendChild(pad); document.body.classList.add('stylet-ouvert');
    const ta = pad.querySelector('#st-saisie');
    const enregistre = async () => { const v = ta.value.trim(); if (v === (p.texte || '')) return; p.texte = v; p.lue = false; modif = true; if (v) await garde(p); };
    ta.addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(enregistre, 800); });
    async function ferme(lire) {
      clearTimeout(t0); await enregistre();
      pad.remove(); pad = null; document.body.classList.remove('stylet-ouvert');
      if (!p.texte) { if (une(p.id)) await supprime(p.id); return ESPACE.ouvert() ? ESPACE.ouvre('notes') : null; }
      return ESPACE.ouvre('notes', null, null, `st:${p.id}`, lire ? { lire: p.id } : undefined);
    }
    pad.addEventListener('click', ev => {
      const b = ev.target.closest('[data-sp]'); if (!b) return;
      const a = b.dataset.sp;
      if (a === 'fini') return ferme(false);
      if (a === 'lire') { if (!ta.value.trim()) return toast('Écris d’abord ta note'); return ferme(true); }
      if (a === 'aide') { const z = pad.querySelector('.st-aide'); z.hidden = !z.hidden; }
      if (a === 'compris') { pad.querySelector('.st-aide').hidden = true; try { localStorage.setItem('stylet-aide-clavier', '1'); } catch (e) { /* rien */ } ta.focus(); }
    });
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
  }
  const enTexte = p => p.mode === 'texte' || !(p.traits || []).length;

  // la page en image (fond blanc, sans les lignes) : pour l'aperçu et pour la lecture
  function image(p, largeur = 1400, type = 'image/jpeg') {
    const h = Math.max(0.3, ...p.traits.flatMap(t => t.p.map(q => q[1]))) + 0.06;
    const c = document.createElement('canvas'); c.width = largeur; c.height = Math.round(largeur * Math.min(h, 2.2));
    const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
    const tr = t => { const pts = t.p; x.strokeStyle = t.c; x.fillStyle = t.c; x.lineCap = 'round'; x.lineJoin = 'round';
      if (pts.length === 1) { x.beginPath(); x.arc(pts[0][0] * largeur, pts[0][1] * largeur, t.w * largeur / 400, 0, 7); x.fill(); return; }
      x.lineWidth = t.w * 1.15 * largeur / 400; x.beginPath(); x.moveTo(pts[0][0] * largeur, pts[0][1] * largeur);
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; x.quadraticCurveTo(a[0] * largeur, a[1] * largeur, (a[0] + b[0]) / 2 * largeur, (a[1] + b[1]) / 2 * largeur); }
      x.lineTo(pts[pts.length - 1][0] * largeur, pts[pts.length - 1][1] * largeur); x.stroke(); };
    p.traits.forEach(tr);
    return c.toDataURL(type, 0.9);
  }

  // ---------- lire la note : recopier l'écriture (l'OCR de Mistral : il recopie, il n'invente pas), puis repérer ce qu'il y a à faire DANS ce texte ----------
  // (18/12, essai : une lecture « à la question » sur une page illisible inventait des lignes entières ; l'OCR rend la page telle qu'elle est)
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const calendrier = () => Array.from({ length: 14 }, (_, k) => { const d = new Date(Date.now() + k * 86400000); return `${k === 0 ? "aujourd'hui " : k === 1 ? 'demain ' : ''}${JOURS[d.getDay()]} ${d.getDate()} = ${iso(d)}`; }).join(' ; ');
  const propre = t => String(t || '').replace(/[□�]/g, '').replace(/^\s*[*_]+|[*_]+\s*$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  async function mistral(chemin, corps) {
    const r = await fetch(`${AI.MISTRAL}${chemin}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${S.settings.mistralKey}` }, body: JSON.stringify(corps) });
    if (!r.ok) throw new Error(`mistral ${r.status}`); return r.json();
  }
  async function recopie(img) { // → le texte écrit, ou '' si rien de lisible ; null si personne n'a pu lire
    if (S.settings.mistralKey) {
      try { const j = await mistral('/ocr', { model: 'mistral-ocr-latest', document: { type: 'image_url', image_url: img } }); return propre(((j.pages || [])[0] || {}).markdown); } catch (e) { /* le secours */ }
    }
    const q = "Recopie mot à mot le texte écrit à la main sur cette page, en gardant les retours à la ligne. Rien d'autre : pas de commentaire, pas de description. Si tu ne lis rien, réponds exactement : RIEN.";
    let t = null;
    if (S.settings.key) { try { t = await AI.see(img, q); } catch (e) { t = null; } }
    if (t === null) return null;
    return /^\W*RIEN\W*$/i.test(t) ? '' : propre(t);
  }
  async function analyse(texte) { // le titre et les choses à faire, tirés du texte seulement
    const q = `Voici le texte d'une page de notes qu'il vient d'écrire à la main (recopié tel quel) :
"""
${texte}
"""
Calendrier : ${calendrier()}.
Donne un titre court (3 à 6 mots pris dans la page) et la liste des choses à faire qui sont écrites dans ce texte, une par action. N'ajoute aucune action qui n'y est pas. Une date seulement si elle est écrite (« lundi », « le 22 », « avant vendredi » → la date du calendrier), sinon null.
Réponds UNIQUEMENT en JSON : {"titre": "…", "actions": [{"texte": "verbe à l'infinitif + quoi, court", "date": "AAAA-MM-JJ ou null"}]}`;
    let t = '';
    try {
      if (S.settings.mistralKey) {
        const j = await mistral('/chat/completions', { model: 'mistral-medium-latest', temperature: 0, max_tokens: 700, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: q }] });
        t = j.choices[0].message.content; if (j.usage && typeof compteMois === 'function') compteMois('mistral', 'mistral-medium-latest', j.usage.prompt_tokens, j.usage.completion_tokens);
      } else if (typeof AI !== 'undefined' && AI.chat) t = await AI.chat([{ role: 'user', content: q }], { maxTokens: 700, temperature: 0 });
    } catch (e) { t = ''; }
    try { return JSON.parse(String(t).slice(String(t).indexOf('{'), String(t).lastIndexOf('}') + 1)); } catch (e) { return { titre: '', actions: [] }; }
  }
  async function lit(id) {
    const p = une(id); if (!p) return null;
    if (enTexte(p) && !(p.texte || '').trim()) return null;
    const texte = enTexte(p) ? p.texte.trim() : await recopie(image(p, 1400, 'image/jpeg'));
    if (texte === null) return null;
    const d = texte ? await analyse(texte) : { titre: '', actions: [] };
    p.texte = texte;
    p.titre = String(d.titre || '').trim().slice(0, 60) || (texte ? texte.split('\n')[0].slice(0, 40) : 'Page illisible');
    p.actions = (Array.isArray(d.actions) ? d.actions : []).filter(a => a && a.texte).slice(0, 12).map((a, k) => ({ k, texte: String(a.texte).trim().slice(0, 140), date: /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') ? a.date : '', choisie: true, faite: false }));
    p.lue = true; p.illisible = !texte; await garde(p);
    return p;
  }

  // ---------- dans le bureau : la liste des notes, et la note ouverte ----------
  function liste(sel) {
    const ligne = p => `<div class="eb-row${sel === `st:${p.id}` ? ' on' : ''}" data-eb="sel" data-id="st:${esc(p.id)}" style="--c:#93c5fd">${p.png ? `<img class="st-mini" src="${p.png}" alt="">` : '<div class="st-mini st-mini-t">📝</div>'}<div class="eb-row-c">
<div class="eb-row-1"><b>${esc(p.titre || (enTexte(p) ? (p.texte || '').split('\n')[0].slice(0, 40) : 'Note pas encore lue'))}</b><span>${esc(quandNote(p.cree))}</span></div>
<div class="eb-row-2">${esc((p.texte || '').replace(/\s+/g, ' ').slice(0, 90) || 'Touche « Lire ma note » pour la recopier')}</div>
<div class="eb-row-3">${p.lue ? '<span class="eb-chip vert">✓ tâches repérées</span>' : '<span class="eb-chip">à trier</span>'}${(p.actions || []).filter(a => !a.faite).length ? `<span class="eb-chip bleu">${(p.actions || []).filter(a => !a.faite).length} à faire</span>` : ''}${(p.actions || []).some(a => a.faite) ? '<span class="eb-chip vert">dans tes tâches</span>' : ''}</div></div></div>`;
    return `<section class="eb-liste"><div class="eb-liste-t"><span>✍️</span><b>Mes notes</b><small>${cache.length}</small></div>
<div class="st-nouv-z"><button type="button" class="st-nouv" data-eb="st-nouv">✍️ Nouvelle note</button></div>
<div class="eb-liste-c">${cache.map(ligne).join('') || '<div class="eb-vide">Pas encore de note. Touche « Nouvelle note » et écris au stylet avec le clavier « écriture manuscrite » : Atlas en tire tes tâches.</div>'}</div></section>`;
  }
  function lecture(id, enCours) {
    const p = une(id); if (!p) return '<div class="eb-vide">Cette note n’existe plus.</div>';
    const acts = (p.actions || []).map(a => `<label class="st-act${a.faite ? ' faite' : ''}"><input type="checkbox" data-st-act="${a.k}" ${a.choisie && !a.faite ? 'checked' : ''} ${a.faite ? 'disabled' : ''}><span>${esc(a.texte)}</span><input type="date" data-st-date="${a.k}" value="${esc(a.date || '')}" ${a.faite ? 'disabled' : ''}>${a.faite ? '<em>✓ dans tes tâches</em>' : ''}</label>`).join('');
    return `<div class="eb-lec st-lec"><div class="eb-lec-t"><b>${esc(p.titre || (enTexte(p) ? (p.texte || '').split('\n')[0].slice(0, 40) : 'Note') || 'Note')}</b><small>${esc(quandNote(p.cree))}</small></div>
${p.png ? `<img class="st-page" src="${p.png}" alt="La page écrite">` : ''}
${enCours ? `<div class="eb-vide st-attente">✨ ${enTexte(p) ? 'Je repère ce qu’il y a à faire…' : 'Je lis ton écriture…'}</div>` : p.lue && p.illisible ? '<p class="eb-aide">Je n’arrive pas à lire cette page. Écris un peu plus gros (une ligne sur deux aide), puis touche « Relire ».</p>' : p.lue || enTexte(p) ? `<div class="eb-sous-t">${enTexte(p) ? 'Ta note' : 'Ce que j’ai lu'} <small>(tu peux corriger)</small></div><textarea id="st-texte" class="st-texte" rows="${Math.min(14, Math.max(4, (p.texte || '').split('\n').length + 1))}">${esc(p.texte || '')}</textarea>
${!p.lue ? '' : acts ? `<div class="eb-sous-t">À faire</div><div class="st-acts">${acts}</div>` : '<p class="eb-aide">Je n’ai pas vu de chose à faire dans cette note.</p>'}` : '<p class="eb-aide">Pas encore lue. Touche « Lire ma note » : je recopie ton écriture et je repère ce qu’il y a à faire.</p>'}
<div class="st-petits"><button type="button" class="eb-btn" data-eb="st-ecrire" data-id="${esc(p.id)}">✍️ Continuer</button>
${p.lue ? `<button type="button" class="eb-btn fantome" data-eb="st-copie" data-id="${esc(p.id)}">Copier</button>${navigator.share ? `<button type="button" class="eb-btn fantome" data-eb="st-partage" data-id="${esc(p.id)}">Partager</button>` : ''}<button type="button" class="eb-btn fantome" data-eb="st-lire" data-id="${esc(p.id)}">Relire</button>` : ''}
<button type="button" class="eb-btn fantome" data-eb="st-suppr" data-id="${esc(p.id)}">Supprimer</button></div>
${p.lue && (p.actions || []).some(a => !a.faite) ? `<div class="eb-actions st-principal"><button type="button" class="eb-btn vert" data-eb="st-taches" data-id="${esc(p.id)}">✓ Mettre dans mes tâches</button></div>` : !p.lue && !enCours ? `<div class="eb-actions st-principal"><button type="button" class="eb-btn vert" data-eb="st-lire" data-id="${esc(p.id)}">✨ ${enTexte(p) ? 'Tirer mes tâches' : 'Lire ma note'}</button></div>` : ''}</div></div>`;
  }
  // les boutons de la note (appelés par le bureau) → vrai s'il faut redessiner
  async function clic(a, id, el) {
    const p = une(id);
    if (a === 'st-nouv') { ouvreTexte(); return false; }
    if (!p) return true;
    const texte = el.querySelector('#st-texte'); if (texte && texte.value.trim() !== (p.texte || '')) { p.texte = texte.value.trim(); await garde(p); }
    if (a === 'st-sync') { if (texte && enTexte(p)) p.lue = false; return false; }
    if (a === 'st-ecrire') { if (enTexte(p)) ouvreTexte(id); else ouvrePad(id); return false; }
    if (a === 'st-copie') { try { await navigator.clipboard.writeText(p.texte || ''); toast('Texte copié'); } catch (e) { toast('Je n’ai pas pu copier'); } return false; }
    if (a === 'st-partage') { try { await navigator.share({ title: p.titre || 'Note', text: p.texte || '' }); } catch (e) { /* il a annulé */ } return false; }
    if (a === 'st-suppr') { if (!confirm('Supprimer cette note ?')) return false; await supprime(id); toast('Note supprimée'); return true; }
    if (a === 'st-taches') {
      el.querySelectorAll('[data-st-act]').forEach(c => { const x = p.actions.find(y => String(y.k) === c.dataset.stAct); if (x) x.choisie = c.checked; });
      el.querySelectorAll('[data-st-date]').forEach(c => { const x = p.actions.find(y => String(y.k) === c.dataset.stDate); if (x) x.date = c.value || ''; });
      const choix = p.actions.filter(x => x.choisie && !x.faite); if (!choix.length) { toast('Coche au moins une chose à faire'); return false; }
      let n = 0;
      for (const x of choix) {
        try {
          const r = await (await fetch(`${VOIXMAISON.root()}/maison/carnet/taches`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'ajoute', item: { id: `st${p.id.slice(-8)}${x.k}`, texte: x.texte, date: x.date || null, fait: false, source: 'note du bureau nomade' } }) })).json();
          if (r && r.ok !== false) { x.faite = true; n++; }
        } catch (e) { break; }
      }
      await garde(p);
      if (!n) { toast("L'ordinateur de la maison ne répond pas : rien n'est parti"); return true; }
      fx.ok(); toast(`${n} tâche${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''}${choix.length > n ? ` (${choix.length - n} pas passée${choix.length - n > 1 ? 's' : ''})` : ''}`); return true;
    }
    return false;
  }

  // ---------- à la voix : « nouvelle note », « prends une note au stylet », « mes notes » ----------
  function route(t, n) {
    if (/\b(nouvelle note|note au stylet|note manuscrite|ecrire a la main|j ai une note a ecrire|ouvre (une |la )?page (blanche|pour ecrire)|bloc notes?|carnet de notes)\b/.test(n) && !/\b(lis|montre|mes notes)\b/.test(n)) return async () => { await ESPACE.ouvre('notes'); ouvreTexte(); return say('Écris ta note, puis touche « Mes tâches ».'); };
    if (/\b(mes notes( manuscrites| au stylet)?|montre (moi )?mes notes|ouvre mes notes)\b/.test(n)) return async () => { await ESPACE.ouvre('notes'); return say(cache.length ? `Tes notes : ${cache.length}.` : "Tu n'as pas encore de note. Dis « nouvelle note » pour écrire."); };
    return null;
  }
  return { charge, liste, lecture, lit, clic, ouvrePad, ouvreTexte, route, ouvert: () => !!pad, nombre: () => cache.length, aLire: () => cache.filter(p => !p.lue).length };
})();
