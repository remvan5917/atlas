/* ---------- l'espace bureau : un vrai poste de travail, plein écran (16/11) ----------
   À gauche, où regarder : aujourd'hui (le plan du jour), à traiter, les décisions, les documents, chaque projet, le journal, la revue.
   Au milieu, la liste. À droite, la chose ouverte, en grand : le mail et la réponse préparée (modifiable sur place),
   le document lu dans la page, la décision avec ses choix. Rien ne part sans son clic. Atlas écoute toujours (« ferme le bureau »). */
const ESPACE = (() => {
  const B = () => BUREAU._;
  const root = () => VOIXMAISON.root();
  let reu = { a_venir: [], passees: [], en_cours: null }, fichesR = {}, passR = {}; // le copilote de réunion (02/12)
  let el = null, data = { a_valider: [] }, decs = [], plan = null, act = [], dos = null, revueR = null, pil = { projets: [] }, extra = {}, feuilles = {}, frQui = 'tous'; // feuilles : la feuille de route d'un projet (son outil de pilotage)
  let vue = 'jour', sel = null, cherche = '', actGenre = 'tous', pdfs = {}, majT = 0, charge = false, retouches = {}; // retouches : ses corrections du mail, gardées tant qu'il n'a pas validé
  const ouvert = () => !!el && !el.hidden;
  const tel = () => window.innerWidth <= 760; // (18/12 « mon bureau nomade ») au téléphone : une barre d'onglets en bas, sous le pouce
  const ST = () => typeof STYLET !== 'undefined';
  let lectureNote = '', dessus = false; // la note qu'Atlas est en train de lire ; dessus : ouvert par l'icône, devant l'écran de démarrage
  const filtre = () => S.bureauFiltre || 'tout';
  const isoJ = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pro = x => B().estPro_(x) || B().projetDe(x) === 'sopam';
  const okFiltre = x => filtre() === 'tout' || (filtre() === 'pro') === pro(x);
  const decG = d => B().DEC_PROJET[d.projet] || 'outils';
  const okDec = d => filtre() === 'tout' || (filtre() === 'pro') === B().GROUPES[decG(d)].pro;
  const presse = x => x.urgence === 'haute' || (x.echeance && x.echeance < isoJ());
  const ordre = a => a.slice().sort((x, y) => presse(y) - presse(x) || (y.urgence === 'haute') - (x.urgence === 'haute') || String(x.echeance || '9').localeCompare(String(y.echeance || '9')));
  const cartes = () => { const v = tousDocs().vieux; return (data.a_valider || []).filter(x => okFiltre(x) && !v.has(x.id)); }; // (l'ancienne version d'un document : remplacée par la nouvelle)
  const lesDecs = () => decs.filter(okDec);
  const quand = at => { if (!at) return ''; const s = Date.now() / 1000 - at; return s < 3600 ? `il y a ${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `il y a ${Math.round(s / 3600)} h` : new Date(at * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
  const btn = (txt, act_, id = '', cls = '', extra = '') => `<button type="button" class="eb-btn ${cls}" data-eb="${act_}" data-id="${esc(id)}" ${extra}>${txt}</button>`;

  // ---------- les données : tout d'un coup, puis le bureau toutes les 90 s tant qu'il est ouvert ----------
  async function json(u, corps) { const r = await fetch(`${root()}${u}`, corps ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) } : { cache: 'no-store' }); return r.json(); }
  async function charger(r) {
    charge = true;
    const [b, d, p, a, o, pg, fr, ru] = await Promise.allSettled([r ? Promise.resolve(r) : B().api(), B().decApi(), json('/maison/plan'), B().api({ action: 'activite' }), B().dossierCabinet(), B().api({ action: 'pilotage' }), B().api({ action: 'feuille', projet: 'sopam' }), typeof REUNION !== 'undefined' ? REUNION.api() : Promise.reject(new Error('pas de module'))]);
    if (ru.status === 'fulfilled' && ru.value && ru.value.ok) reu = ru.value;
    if (pg.status === 'fulfilled' && pg.value && pg.value.projets) pil = pg.value;
    if (fr.status === 'fulfilled' && fr.value && fr.value.ok) feuilles.sopam = fr.value;
    if (b.status === 'fulfilled' && b.value) data = b.value;
    decs = d.status === 'fulfilled' ? (d.value.a_prendre || []) : decs;
    plan = p.status === 'fulfilled' ? (p.value.plan || null) : plan;
    act = a.status === 'fulfilled' ? (a.value.activite || []).slice().sort((x, y) => y.at - x.at) : act;
    dos = o.status === 'fulfilled' ? o.value : dos;
    if (ST()) await STYLET.charge();
    if (typeof FIL !== 'undefined') await FIL.charge();
    charge = false;
  }

  // ---------- les vues ----------
  const VUES_HAUT = [['jour', '☀️', "Aujourd'hui"], ['traiter', '📥', 'Tout ce qui t’attend'], ['reunions', '🎙️', 'Réunions'], ['decisions', '🗳️', 'Décisions'], ['documents', '📄', 'Documents à jour']];
  function planDuJour() { return plan && plan.date === isoJ() ? plan : null; }
  // (20/11 : « je n'arrive pas à m'y retrouver ») — tout est rangé par PROJET : où il en est (le pilotage général), ce qu'il attend de toi, ses documents à jour, ce qu'Atlas a fait
  const PIL_G = { 1: 'lrf', 2: 'sopam', 3: 'lrf', 4: 'outils', 5: 'admin', 6: 'trading', 7: 'famille', 8: 'outils' }; // les blocs de maison/pilotage-general.md → les projets du bureau
  const blocsDe = g => (pil.projets || []).filter(b => PIL_G[b.n] === g);
  const propre = t => String(t || '').replace(/\s*\((?:[^()]*\b[0-9a-f]{8}\b[^()]*)\)/g, '').replace(/\b[0-9a-f]{8}\b,?\s*/g, '').replace(/\s{2,}/g, ' ').trim(); // sans les numéros internes des décisions
  const actProjet = e => e.genre === 'plateforme' ? 'lrf' : B().projetDe(e.de ? { de: e.de, sujet: e.sujet, resume: e.t, entite: e.entite } : { resume: e.t, entite: e.pro ? 'lrf' : 'perso' });
  const titreDoc = it => it.k === 'carte' ? (it.x.livrable_titre || it.x.resume || '') : ((String(it.x.t).match(/«\s*(.+?)\s*»/) || [])[1] || B().lisible(it.x.t, '').texte);
  const cleDoc = t => N(t).replace(/\bv ?\d+\b/g, '').replace(/\s+/g, ' ').trim();
  const projDoc = it => it.k === 'carte' ? B().projetDe(it.x) : actProjet(it.x);
  function tousDocs() { // la dernière version de chaque document de l'atelier (14 jours) ; une version plus ancienne disparaît
    const cand = [], av = new Map((data.a_valider || []).map(x => [x.id, x]));
    (data.a_valider || []).filter(x => x.livrable && okFiltre(x)).forEach(x => cand.push({ k: 'carte', id: x.id, x, doc: true, at: x.cree_at || 0, sec: 'doc' }));
    act.filter(e => e.genre === 'atelier' && e.carte && (filtre() === 'tout' || (filtre() === 'pro') === !!e.pro)).forEach(e => { const c = av.get(e.carte); cand.push(c ? { k: 'carte', id: c.id, x: c, doc: true, at: e.at, sec: 'doc' } : { k: 'act', id: `a${e.at}${e.carte}`, x: e, doc: true, at: e.at, sec: 'doc' }); });
    cand.sort((a, b) => b.at - a.at);
    const vus = new Set(), l = [], vieux = new Set();
    for (const it of cand) { const k = cleDoc(titreDoc(it)); if (vus.has('id:' + it.id)) continue; if (k && vus.has(k)) { if (it.k === 'carte') vieux.add(it.id); continue; } vus.add(k); vus.add('id:' + it.id); l.push(it); }
    return { l, vieux };
  }
  function documents(g) { const l = tousDocs().l; return g ? l.filter(it => projDoc(it) === g) : l; }
  function journal() { return act.filter(e => (filtre() === 'tout' || (filtre() === 'pro') === !!e.pro) && (actGenre === 'tous' || e.genre === actGenre)).map(e => ({ k: 'act', id: `a${e.at}${e.carte || ''}${N(e.t).slice(0, 20)}`, x: e })); }
  function items(v = vue) {
    const C = cartes(), D = lesDecs();
    const asC = a => a.map(x => ({ k: 'carte', id: x.id, x, sec: presse(x) ? 'retard' : 'carte' })), asD = a => a.map(x => ({ k: 'dec', id: `d${x.id}`, x, sec: 'dec' }));
    let l = [];
    if (v === 'jour') l = [...(planDuJour() ? (planDuJour().actions || []).map(a => ({ k: 'plan', id: `p${a.id}`, x: a })) : []), ...documents().slice(0, 5)]; // (26/11 : un document validé restait introuvable — les 5 derniers restent sous le plan)
    else if (v === 'traiter') { const o = ordre(C); l = [...asC(o.filter(presse)), ...asD(D), ...asC(o.filter(x => !presse(x)))]; }
    else if (v === 'reunions') l = [...(reu.en_cours ? [{ k: 'reu', id: 'live', x: reu.en_cours, sec: 'live' }] : []), ...(reu.a_venir || []).map(x => ({ k: 'reu', id: `r:${x.uid}`, x, sec: 'avenir' })), ...(reu.passees || []).map(x => ({ k: 'reu', id: `rp:${x.id}`, x, sec: 'passee' }))];
    else if (v === 'decisions') l = asD(D);
    else if (v === 'documents') l = documents();
    else if (v === 'journal') l = journal();
    else if (v.startsWith('p:')) { const g = v.slice(2), C_ = ordre(C.filter(x => B().projetDe(x) === g && !x.livrable)); l = [...asC(C_.filter(presse)), ...asD(D.filter(d => decG(d) === g)), ...asC(C_.filter(x => !presse(x))), ...documents(g)]; }
    if (cherche) { const q = N(cherche); l = l.filter(it => N(JSON.stringify(it.x)).includes(q)); }
    return l;
  }
  function compte(v) {
    if (v === 'jour') { const p = planDuJour(); return p ? (p.actions || []).filter(a => a.etat === 'a_faire').length : 0; }
    if (v === 'journal') return act.filter(e => new Date(e.at * 1000).toDateString() === new Date().toDateString()).length;
    if (v === 'documents') return documents().length;
    if (v === 'reunions') return (reu.en_cours ? 1 : 0) + (reu.a_venir || []).filter(x => new Date(x.debut * 1000).toDateString() === new Date().toDateString()).length;
    if (v.startsWith('p:')) return items(v).filter(it => it.sec !== 'doc' || it.k === 'carte').length;
    const l = items(v); return l.length;
  }

  // ---------- le dessin ----------
  function nav() {
    const lien = (v, ic, t, n, c = '') => `<button type="button" class="eb-nav-l${vue === v ? ' on' : ''}" data-eb="vue" data-id="${v}" ${c ? `style="--c:${c}"` : ''}><span class="eb-nav-ic">${ic}</span><span class="eb-nav-t">${t}</span>${n ? `<span class="eb-nb${v === 'urgent' ? ' rouge' : v === 'decisions' ? ' ambre' : ''}">${n}</span>` : ''}</button>`;
    const G = B().GROUPES;
    const projets = Object.keys(G).filter(g => filtre() === 'tout' || (filtre() === 'pro') === G[g].pro).map(g => [g, compte(`p:${g}`)]).filter(([g, n]) => n || blocsDe(g).length || items(`p:${g}`).length);
    return `<nav class="eb-nav">
<div class="eb-nav-bloc">${VUES_HAUT.map(([v, ic, t]) => lien(v, ic, t, compte(v))).join('')}</div>
${projets.length ? `<div class="eb-nav-titre">Projets</div><div class="eb-nav-bloc">${projets.map(([g, n]) => lien(`p:${g}`, `<i class="eb-pt" style="background:${G[g].c}"></i>`, G[g].n, n, G[g].c)).join('')}</div>` : ''}
<div class="eb-nav-titre">Suivi</div><div class="eb-nav-bloc">${typeof FIL !== 'undefined' && !tel() ? lien('fil', '🤝', 'Avec Atlas (ton collègue)', FIL.aLui()) : ''}${ST() && !tel() ? lien('notes', '✍️', 'Mes notes au stylet', STYLET.aLire()) : ''}${lien('journal', '📜', "Ce qu'a fait Atlas", compte('journal'))}${lien('revue', '📊', 'Revue de la semaine', '')}${dos && filtre() !== 'perso' ? `<button type="button" class="eb-nav-l" data-eb="dossier"><span class="eb-nav-ic">🧾</span><span class="eb-nav-t">Dossier du cabinet</span><span class="eb-nb ambre">!</span></button>` : ''}</div>
<div class="eb-nav-pied">${data.faits_semaine ? `<b>${data.faits_semaine}</b> validé${data.faits_semaine > 1 ? 's' : ''} cette semaine` : ''}${data.en_cours ? '<div class="eb-lit">● je lis tes mails…</div>' : ''}</div></nav>`;
  }
  function ligne(it) {
    const on = sel === it.id ? ' on' : '';
    if (it.k === 'carte') {
      const x = it.x, g = B().GROUPES[B().projetDe(x)], urg = presse(x);
      return `<div class="eb-row${on}${urg ? ' urg' : ''}" data-eb="sel" data-id="${esc(it.id)}" style="--c:${g.c}"><div class="eb-av" style="--c:${g.c}">${esc(B().initiales(x.de))}</div><div class="eb-row-c">
<div class="eb-row-1"><b>${esc(it.doc && x.livrable_titre ? x.livrable_titre : String(x.de || '').replace(/\s*<.*$/, ''))}</b><span>${esc(quand(x.cree_at))}</span></div>
<div class="eb-row-2">${esc(it.doc && x.livrable_titre ? `À relire · ${x.resume || ''}` : x.resume || x.sujet || '')}</div>
<div class="eb-row-3"><span class="eb-chip">${esc(B().TYPE[x.type] || x.type || '')}</span>${x.urgence === 'haute' ? '<span class="eb-chip rouge">urgent</span>' : ''}${x.echeance ? `<span class="eb-chip ${x.echeance < isoJ() ? 'rouge' : 'jaune'}">${x.echeance < isoJ() ? 'en retard · ' : ''}avant le ${esc(B().dateFr(x.echeance))}</span>` : ''}${x.livrable ? '<span class="eb-chip ambre">📄 document</span>' : ''}${B().avecTexte(x) ? '<span class="eb-chip bleu">✉ réponse prête</span>' : ''}</div></div></div>`;
    }
    if (it.k === 'dec') {
      const d = it.x, g = B().GROUPES[decG(d)];
      return `<div class="eb-row${on}" data-eb="sel" data-id="${esc(it.id)}" style="--c:#fcd34d"><div class="eb-av" style="--c:#fcd34d">?</div><div class="eb-row-c"><div class="eb-row-1"><b>Décision · ${esc(g.n)}</b><span>${esc(d.source || '')}</span></div><div class="eb-row-2">${esc(d.question)}</div><div class="eb-row-3"><span class="eb-chip jaune">★ ${esc(String((d.options || [])[0] || '').slice(0, 48))}</span></div></div></div>`;
    }
    if (it.k === 'reu') {
      const x = it.x, G = B().GROUPES[x.projet] || B().GROUPES.lrf, R = REUNION._;
      if (it.sec === 'live') return `<div class="eb-row${on} reu-row-live" data-eb="sel" data-id="live" style="--c:#f87171"><div class="eb-av eb-av-ic" style="--c:#f87171">🎙️</div><div class="eb-row-c"><div class="eb-row-1"><b>${esc(x.titre)}</b><span>${x.etat === 'redaction' ? 'compte rendu…' : esc(R.duree(x.debut_at))}</span></div><div class="eb-row-2">${x.etat === 'redaction' ? 'J’écris le compte rendu' : `● notes en cours${(x.souffle || []).length ? ` · ${x.souffle.length} souffles` : ''}`}</div></div></div>`;
      if (it.sec === 'avenir') return `<div class="eb-row${on}" data-eb="sel" data-id="${esc(it.id)}" style="--c:${G.c}"><div class="eb-av eb-av-ic" style="--c:${G.c}">${G.e}</div><div class="eb-row-c"><div class="eb-row-1"><b>${esc(x.titre)}</b><span>${esc(R.jourH(x.debut))}</span></div><div class="eb-row-3">${x.prete ? '<span class="eb-chip vert">✓ fiche prête</span>' : '<span class="eb-chip">fiche 1 h avant</span>'}${x.lieu ? `<span class="eb-chip">${esc(x.lieu.slice(0, 30))}</span>` : ''}</div></div></div>`;
      return `<div class="eb-row${on}" data-eb="sel" data-id="${esc(it.id)}" style="--c:${G.c}"><div class="eb-av eb-av-ic" style="--c:${G.c}">📝</div><div class="eb-row-c"><div class="eb-row-1"><b>${esc(x.titre_cr ? x.titre_cr.replace(/^Compte rendu - /, '') : x.titre)}</b><span>${esc(quand(x.debut_at))}</span></div><div class="eb-row-3">${x.pdf ? '<span class="eb-chip ambre">📄 compte rendu</span>' : `<span class="eb-chip">${esc(x.raison || 'sans compte rendu')}</span>`}${x.n_actions ? `<span class="eb-chip bleu">${x.n_actions} action${x.n_actions > 1 ? 's' : ''} pour toi</span>` : ''}</div></div></div>`;
    }
    if (it.k === 'plan') {
      const a = it.x, EM = { envoyer: '✉️', valider: '✅', decider: '🗳️', toi: '👤', lire: '📄' }, fini = a.etat !== 'a_faire';
      return `<div class="eb-row${on}${fini ? ' fini' : ''}" data-eb="sel" data-id="${esc(it.id)}" style="--c:#fcd34d"><div class="eb-av eb-av-ic">${EM[a.type] || '•'}</div><div class="eb-row-c"><div class="eb-row-1"><b>${esc(a.titre || '')}</b><span>${fini ? ({ fait: '✓ fait', plus_tard: '→ demain', non: '✕ non' })[a.etat] || '' : a.minutes ? `${a.minutes} min` : ''}</span></div>${a.pourquoi ? `<div class="eb-row-2">${esc(a.pourquoi)}</div>` : ''}</div></div>`;
    }
    if (it.doc && it.k === 'act') {
      const g = B().GROUPES[projDoc(it)] || { c: '#fcd34d', n: '' };
      return `<div class="eb-row${on}" data-eb="sel" data-id="${esc(it.id)}" style="--c:${g.c}"><div class="eb-av eb-av-ic" style="--c:${g.c}">📄</div><div class="eb-row-c"><div class="eb-row-1"><b>${esc(titreDoc(it))}</b><span>${esc(quand(it.at))}</span></div><div class="eb-row-3">${g.n ? `<span class="eb-chip" style="background:${g.c}22;color:${g.c}">${esc(g.n)}</span>` : ''}<span class="eb-chip vert">✓ relu</span></div></div></div>`;
    }
    const e = it.x, [ic, nomG] = B().GENRES_ACT[e.genre] || ['•', ''], { texte } = B().lisible(e.t, nomG);
    const COUL = { mails: '#a5b4fc', atelier: '#fcd34d', compta: '#fdba74', agenda: '#67e8f9', toi: '#86efac', plateforme: '#c4b5fd', bureau: '#94a3b8' };
    const ouvrable = e.carte || e.rapport || e.fichiers || e.dossier;
    return `<div class="eb-row${on}${ouvrable ? '' : ' plat'}" ${ouvrable ? `data-eb="sel" data-id="${esc(it.id)}"` : ''} style="--c:${COUL[e.genre] || '#94a3b8'}"><div class="eb-av eb-av-ic" style="--c:${COUL[e.genre] || '#94a3b8'}">${ic}</div><div class="eb-row-c"><div class="eb-row-1"><b>${esc(nomG)}</b><span>${new Date(e.at * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></div><div class="eb-row-2">${esc(texte)}</div></div></div>`;
  }
  function titreVue() {
    const h = VUES_HAUT.find(([v]) => v === vue);
    if (h) return [h[1], h[2]];
    if (vue === 'journal') return ['📜', "Ce qu'a fait Atlas · 14 jours"];
    if (vue === 'notes') return ['✍️', 'Mes notes'];
    if (vue === 'fil') return ['🤝', 'Avec Atlas'];
    if (vue === 'plus') return ['☰', 'Tout le bureau'];
    if (vue === 'revue') return ['📊', 'La revue de la semaine'];
    const g = B().GROUPES[vue.slice(2)]; return g ? [g.e, g.n] : ['', ''];
  }
  function liste() {
    if (vue === 'notes' && ST()) return STYLET.liste(sel);
    if (vue === 'fil' && typeof FIL !== 'undefined') return FIL.liste();
    if (vue === 'plus') return plus();
    const l = items(), [ic, t] = titreVue();
    let corps = '', jour = '', sec = '';
    const SEC = { retard: '⏰ En retard ou urgent', dec: '🗳️ Décisions à prendre', carte: '📥 À valider', doc: vue === 'jour' ? '📄 Tes derniers documents' : '📄 Documents à jour', live: '● En ce moment', avenir: '🗓️ Tes prochaines réunions', passee: '📝 Les comptes rendus' };
    const avecSec = vue === 'traiter' || vue === 'jour' || vue === 'reunions' || vue.startsWith('p:');
    l.forEach(it => {
      if (avecSec && it.sec && it.sec !== sec) { sec = it.sec; corps += `<div class="eb-jour${sec === 'retard' ? ' rouge' : ''}">${SEC[sec]}${vue === 'jour' ? '' : ` · ${l.filter(y => y.sec === sec).length}`}</div>`; }
      if (it.k === 'act' && vue === 'journal') { const d = new Date(it.x.at * 1000), j = d.toDateString() === new Date().toDateString() ? "Aujourd'hui" : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); if (j !== jour) { corps += `<div class="eb-jour">${esc(j)}</div>`; jour = j; } }
      corps += ligne(it);
    });
    const puces = vue === 'journal' ? `<div class="eb-puces">${[['tous', 'Tous'], ...Object.entries(B().GENRES_ACT).map(([k, [i_, t_]]) => [k, `${i_} ${t_}`])].filter(([k]) => k === 'tous' || act.some(e => e.genre === k)).map(([k, t_]) => `<button type="button" class="eb-puce${actGenre === k ? ' on' : ''}" data-eb="genre" data-id="${k}">${t_}</button>`).join('')}</div>` : '';
    const vide = vue === 'reunions' ? 'Aucune réunion de travail dans les 7 prochains jours. Pour une réunion imprévue : « Atlas, prends des notes ».' : vue === 'jour' ? (plan && plan.date !== isoJ() ? "Le plan d'aujourd'hui n'est pas encore prêt : il arrive vers 7 h 30." : "Pas de plan du jour pour l'instant.") : cherche ? 'Rien ne correspond à ta recherche.' : vue === 'traiter' ? '✓ Ton bureau est à jour : rien à traiter.' : 'Rien ici pour le moment.';
    return `<section class="eb-liste"><div class="eb-liste-t"><span>${ic}</span><b>${esc(t)}</b><small>${l.length}</small></div>${vue === 'jour' && planDuJour() && planDuJour().mot ? `<div class="eb-mot">${esc(planDuJour().mot)}</div>` : ''}${puces}<div class="eb-liste-c">${corps || `<div class="eb-vide">${vide}</div>`}</div></section>`;
  }
  // l'accueil : la journée, puis UNE carte par projet (où il en est, ce qui t'attend, ce qu'Atlas a fait cette semaine)
  const semaine = g => act.filter(e => Date.now() / 1000 - e.at < 7 * 86400 && e.genre !== 'toi' && actProjet(e) === g); // (ce que TU as fait n'est pas « ce qu'Atlas a fait »)
  const court = (t, n = 150) => { t = propre(t); const i = t.search(/[.;](\s|$)/); t = i > 30 && i < n ? t.slice(0, i) : t; return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
  const champ = (bl, ...cles) => bl.map(b => Object.entries(b.champs || {}).find(([c]) => cles.some(k => N(c).startsWith(N(k))))).filter(Boolean).map(([, v]) => v);
  function accueil() {
    const p = planDuJour(), reste = p ? (p.actions || []).filter(a => a.etat === 'a_faire') : [], G = B().GROUPES;
    const gs = Object.keys(G).filter(g => filtre() === 'tout' || (filtre() === 'pro') === G[g].pro).filter(g => blocsDe(g).length || items(`p:${g}`).length || semaine(g).length);
    const carteP = g => {
      const bl = blocsDe(g), n = compte(`p:${g}`), f = semaine(g).length, etat = champ(bl, 'État')[0] || champ(bl, 'Prochaine étape')[0] || '';
      return `<button type="button" class="eb-pcarte" data-eb="vue" data-id="p:${g}" style="--c:${G[g].c}"><div class="eb-pcarte-t"><span>${G[g].e}</span><b>${esc(G[g].n)}</b>${n ? `<em>${n} pour toi</em>` : '<em class="ok">rien pour toi</em>'}</div>${feuilles[g] && feuilles[g].etapes[feuilles[g].en_cours] ? `<p class="eb-pc-etape"><b>Étape ${feuilles[g].en_cours + 1}/${feuilles[g].etapes.length}</b> · ${esc(feuilles[g].etapes[feuilles[g].en_cours].titre)}${feuilles[g].compteurs.retard ? ` · <em>${feuilles[g].compteurs.retard} tâches en retard</em>` : ''}</p>` : etat ? `<p>${esc(court(etat))}</p>` : ''}${f ? `<small>Atlas : ${f} chose${f > 1 ? 's' : ''} faite${f > 1 ? 's' : ''} cette semaine</small>` : ''}</button>`;
    };
    const prio = pil.priorites && !/^\(/.test(pil.priorites) ? `<div class="eb-bloc afaire"><h4>Les priorités de la semaine</h4><p class="pre">${esc(propre(pil.priorites))}</p></div>` : '';
    const pr = (reu.a_venir || []).find(x => x.debut * 1000 - Date.now() < 20 * 3600000);
    const bandeau = reu.en_cours ? `<button type="button" class="eb-reu-bandeau live" data-eb="reu-ouvre" data-id="live"><span>🎙️</span><div><b>${esc(reu.en_cours.titre)}</b><small>● ${reu.en_cours.etat === 'redaction' ? 'j’écris le compte rendu' : `notes en cours · ${esc(REUNION._.duree(reu.en_cours.debut_at))} · le souffleur est là`}</small></div><em>›</em></button>`
      : pr ? `<button type="button" class="eb-reu-bandeau" data-eb="reu-ouvre" data-id="r:${esc(pr.uid)}"><span>🎙️</span><div><b>${esc(pr.titre)}</b><small>${esc(REUNION._.jourH(pr.debut))} · ${pr.prete ? 'ta fiche de préparation est prête' : 'ta fiche sera prête 1 h avant'}</small></div><em>›</em></button>` : '';
    return `<div class="eb-accueil large"><div class="eb-sur">${esc(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>${bandeau}
<h2>${reste.length ? `Ton plan du jour : ${reste.length} action${reste.length > 1 ? 's' : ''}, environ ${reste.reduce((s_, a) => s_ + (+a.minutes || 0), 0)} min.` : cartes().length || lesDecs().length ? 'Tout est préparé : choisis un projet, ou commence par « Tout ce qui t’attend ».' : 'Ton bureau est à jour. Va trader tranquille.'}</h2>
${reste.length && vue !== 'jour' ? `<div class="eb-actions" style="position:static;margin:0 0 18px;padding:0;background:none">${btn('☀️ Ouvrir mon plan du jour', 'vue', 'jour', 'vert')}</div>` : ''}${prio}
<div class="eb-sous-t">Tes projets</div><div class="eb-pcartes">${gs.map(carteP).join('')}</div>
<p class="eb-aide">Touche un projet : tu vois où il en est, ce qu'il attend de toi, ses documents à jour et ce qu'Atlas a fait. Flèches ↑ ↓ pour passer d'une ligne à l'autre, Échap pour fermer.</p></div>`;
  }
  // la fiche d'un projet (rien d'ouvert dans la liste)
  // (26/11 : « dans SOPAM il n'y a pas du tout de structuration : l'étape où on est, ce qu'il reste à faire ») — la feuille de route, lue dans l'outil de pilotage
  const moi = q => /r[ée]my|la rue du financement|toute l.?[ée]quipe/i.test(q || '');
  const jj = d => d ? new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
  function feuilleHtml(f) {
    const E = f.etapes || [], k = f.en_cours, cur = E[k], faites = E.slice(0, k), apres = E.slice(k + 1);
    const pas = (e, c) => `<li class="eb-pas ${c}"><i>${c === 'fait' ? '✓' : esc(e.n.replace('E', ''))}</i><div><b>${esc(e.titre)}</b><span>${esc(e.quand)}</span></div></li>`;
    const route = `<div class="eb-fr"><div class="eb-fr-t"><b>🧭 La route jusqu'à l'argent</b><small>${E.length - k} étape${E.length - k > 1 ? 's' : ''} sur ${E.length} restent</small></div>
<ol class="eb-route">${faites.length ? `<li class="eb-pas fait resume"><i>✓</i><div><b>${faites.length} étape${faites.length > 1 ? 's' : ''} faite${faites.length > 1 ? 's' : ''}</b><span>${faites.map(e => esc(e.titre.replace(/\s*:.*$/, ''))).join(' · ')}</span></div></li>` : ''}
${cur ? `<li class="eb-pas encours"><i>${esc(cur.n.replace('E', ''))}</i><div><em>On en est là</em><b>${esc(cur.titre)}</b><span>Pour le ${esc(cur.quand)}</span>${cur.avant ? `<p>Il faut avant : ${esc(cur.avant)}</p>` : ''}</div></li>` : ''}
${apres.slice(0, 3).map(e => pas(e, 'avenir')).join('')}${apres.length > 3 ? `<details class="eb-suite-route"><summary>Voir la suite de la route (${apres.length - 3} étapes)</summary><ol class="eb-route">${apres.slice(3).map(e => pas(e, 'avenir')).join('')}</ol></details>` : ''}</ol></div>`;
    const c = f.compteurs || {};
    const puce = (n, t, cl) => n ? `<span class="eb-chip ${cl}">${n} ${t}</span>` : '';
    const compte = `<div class="eb-fr-chips">${puce(c.retard, 'en retard', 'rouge')}${puce(c.semaine, 'cette semaine', 'jaune')}${puce(c.bloquees, 'bloquée' + (c.bloquees > 1 ? 's' : ''), 'rouge')}<span class="eb-chip vert">✓ ${c.faites}/${c.total} tâches faites</span>${puce(c.decisions, 'décision' + (c.decisions > 1 ? 's' : '') + ' à prendre', 'ambre')}</div>`;
    // ce qu'il reste à faire : en retard, cette semaine, bloqué, ensuite
    const T = (f.taches || []).filter(t => frQui === 'tous' || moi(t.qui)), auj = isoJ(), d7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    const grp = [['🔴 En retard', T.filter(t => t.retard)], ['🟡 Cette semaine', T.filter(t => !t.retard && t.statut !== 'Bloqué' && t.pour && t.pour <= d7)], ['⛔ Bloqué', T.filter(t => !t.retard && t.statut === 'Bloqué')], ['Ensuite', T.filter(t => !t.retard && t.statut !== 'Bloqué' && !(t.pour && t.pour <= d7))]];
    const tache = t => `<div class="eb-tache${t.retard ? ' retard' : ''}"><span class="eb-t-q">${esc(t.pour ? jj(t.pour) : (t.pour_txt || '—').slice(0, 14))}</span><div class="eb-t-c"><b>${esc(t.quoi)}</b><span>${esc(t.qui)}${t.statut === 'En cours' ? ' · en cours' : ''}${t.apres ? ` · attend ${esc(t.apres)}` : ''}</span>${t.note ? `<small>${esc(court(t.note, 160))}</small>` : ''}</div></div>`;
    const reste = `<div class="eb-sous-t eb-fr-st">📌 Ce qu'il reste à faire <span class="eb-fr-qui"><button type="button" class="${frQui === 'tous' ? 'on' : ''}" data-eb="frqui" data-id="tous">Toute l'équipe · ${(f.taches || []).length}</button><button type="button" class="${frQui === 'moi' ? 'on' : ''}" data-eb="frqui" data-id="moi">Pour moi · ${(f.taches || []).filter(t => moi(t.qui)).length}</button></span></div>
${grp.filter(([, l]) => l.length).map(([t, l]) => `<div class="eb-fr-g"><h5>${t} · ${l.length}</h5>${l.slice(0, 6).map(tache).join('')}${l.length > 6 ? `<details class="eb-suite"><summary>Voir les ${l.length - 6} autres</summary>${l.slice(6).map(tache).join('')}</details>` : ''}</div>`).join('') || `<div class="eb-bloc"><p>✓ Rien ne reste à faire${frQui === 'moi' ? ' pour toi' : ''}.</p></div>`}`;
    const ETAT = { 'En bonne voie': 'vert', 'À surveiller': 'jaune', 'Bloqué': 'rouge' };
    const chantiers = (f.chantiers || []).length ? `<div class="eb-sous-t">🏗️ Les chantiers</div>${f.chantiers.map(h => `<div class="eb-chantier"><div class="eb-ch-1"><b>${esc(h.nom)}</b><span class="eb-chip ${ETAT[h.etat] || ''}">${esc(h.etat || '—')}</span></div><div class="eb-ch-barre"><i style="width:${h.pct}%"></i></div><div class="eb-ch-2"><span>${esc(h.resp)} · ${h.faites}/${h.total} faites${h.retard ? ` · <em>${h.retard} en retard</em>` : ''}</span></div>${h.prochaine ? `<p>➜ ${esc(court(h.prochaine, 170))}</p>` : ''}</div>`).join('')}` : '';
    const chemin = (f.file || []).length ? `<div class="eb-bloc afaire"><h4>Ce qui décide de la date de l'argent</h4><ol class="eb-fr-file">${f.file.map(x => `<li>${esc(x.replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol></div>` : '';
    const dec = (f.decisions || []).length ? `<div class="eb-bloc"><h4>Décisions de l'équipe sans réponse</h4>${f.decisions.map(d => `<p><b>${esc(d.question)}</b><br><small>${esc(d.qui)}${d.pour ? ` · pour le ${esc(d.pour)}` : ''}${d.recommande ? ` · recommandé : ${esc(court(d.recommande, 120))}` : ''}</small></p>`).join('')}</div>` : '';
    const ris = (f.risques || []).length ? `<details class="eb-bloc alerte eb-fr-ris"><summary><h4>⚠️ ${f.risques.length} risques très graves suivis</h4></summary>${f.risques.map(x => `<p><b>${esc(x.risque)}</b><br><small>${esc(x.action)} · ${esc(x.qui)}</small></p>`).join('')}</details>` : '';
    return `${route}${compte}${chemin}${reste}${chantiers}${dec}${ris}<div class="eb-fr-src">D'après l'outil de pilotage, mis à jour le ${esc(new Date(f.maj * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }))}.</div><div class="eb-sous-t">Le point d'Atlas</div>`;
  }
  function tableauProjet(g) {
    const G = B().GROUPES[g], bl = blocsDe(g), l = items(`p:${g}`); extra = {};
    const lignesBloc = (titre, vals, cls = '') => vals.length ? `<div class="eb-bloc ${cls}"><h4>${titre}</h4>${vals.map(v => { const t = propre(v); return t.length > 260 ? `<p>${esc(court(t, 260))}</p><details class="eb-suite"><summary>Lire la suite</summary><p>${esc(t)}</p></details>` : `<p>${esc(t)}</p>`; }).join('')}</div>` : ''; // (long : deux phrases, la suite à déplier)
    const nb = k => l.filter(i => i.sec === k || (k === 'carte' && i.sec === 'retard')).length;
    const premier = k => (l.find(i => i.sec === k || (k === 'carte' && i.sec === 'retard')) || {}).id || '';
    const tuile = (n, t, k, c) => n ? `<button type="button" class="eb-tuile" data-eb="sel" data-id="${esc(premier(k))}" style="--c:${c}"><b>${n}</b><span>${t}</span></button>` : '';
    const fait = semaine(g).slice(0, 12).map((e, k) => { const id = `f${e.at}${k}`; extra[id] = { k: 'act', id, x: e }; return { id, e }; });
    const docs = l.filter(i => i.sec === 'doc').slice(0, 8);
    return `<div class="eb-lec"><div class="eb-sur">Le projet</div><h2 class="eb-lec-titre" style="margin-top:6px">${G.e} ${esc(G.n)}</h2>
${feuilles[g] ? feuilleHtml(feuilles[g]) : ''}
${bl.length > 1 ? bl.map(b => `<div class="eb-sous-t">${esc(b.titre)}</div>${lignesBloc('Où on en est', champ([b], 'État'))}${lignesBloc('Prochaine étape', champ([b], 'Prochaine étape'), 'afaire')}`).join('') : lignesBloc('Où on en est', champ(bl, 'État')) + lignesBloc('Prochaine étape', champ(bl, 'Prochaine étape'), 'afaire')}
${lignesBloc('Ce qui bloque', champ(bl, 'Blocages'), 'alerte')}${lignesBloc('Ce qui attend de toi', champ(bl, 'Attend de Rémy'), 'toi')}${lignesBloc('Ce qu’on attend des autres', bl.map(b_ => Object.entries(b_.champs || {}).filter(([c]) => /^attend de/.test(N(c)) && !/^attend de remy/.test(N(c))).map(([, v]) => v)).flat())}
${nb('dec') + nb('carte') + nb('doc') ? `<div class="eb-sous-t">Pour toi maintenant</div><div class="eb-tuiles">${tuile(nb('dec'), 'décisions', 'dec', '#fcd34d')}${tuile(nb('carte'), 'à valider', 'carte', '#60a5fa')}${tuile(l.filter(i => i.sec === 'doc' && i.k === 'carte').length, 'documents à relire', 'doc', '#ffb547')}</div>` : `<div class="eb-bloc"><p>✓ Rien n'attend ta main sur ce projet.</p></div>`}
${l.filter(i => i.sec !== 'doc').length ? `<div class="eb-mobile-liste"><div class="eb-sous-t">Tout pour toi dans ce projet</div>${l.filter(i => i.sec !== 'doc').map(ligne).join('')}</div>` : ''}
${docs.length ? `<div class="eb-sous-t">Documents à jour</div>${docs.map(d => `<button type="button" class="eb-fic" data-eb="sel" data-id="${esc(d.id)}">📄 ${esc(titreDoc(d))}${d.k === 'carte' ? ' <em class="eb-chip ambre">à relire</em>' : ''} <span>›</span></button>`).join('')}` : ''}
${fait.length ? `<div class="eb-sous-t">Ce qu'Atlas a fait cette semaine</div>${fait.map(({ id, e }) => { const ouv = e.carte || e.rapport || e.fichiers || e.dossier; return `<button type="button" class="eb-fic${ouv ? '' : ' off'}" ${ouv ? `data-eb="sel" data-id="${esc(id)}"` : ''}><span class="eb-quand">${esc(new Date(e.at * 1000).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }))}</span> ${esc(B().lisible(e.t, '').texte)}${ouv ? ' <span>›</span>' : ''}</button>`; }).join('')}` : ''}</div>`;
  }
  // un document de l'atelier : lu ICI (le PDF demandé par Atlas à l'ordinateur de la maison, puis affiché dans la page)
  function cadreDoc(idCarte, titre) {
    return `<div class="eb-doc" data-doc="${esc(idCarte)}"><div class="eb-doc-barre"><span>📄 ${esc(titre || 'Le document')}</span>${btn('⤢ En grand', 'grand', idCarte, 'fantome')}</div><div class="eb-doc-zone"><div class="eb-vide">J'ouvre le document…</div></div></div>`;
  }
  // les pages du PDF dessinées dans la page (pdf.js) : pareil sur l'ordi, la tablette et l'iPhone ; sinon le lecteur de l'appareil
  let pdfjs = null;
  function chargePdfjs() {
    if (pdfjs) return pdfjs;
    pdfjs = new Promise((ok, ko) => {
      if (window.pdfjsLib) return ok(window.pdfjsLib);
      const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok(window.pdfjsLib); };
      sc.onerror = () => { pdfjs = null; ko(new Error('pdfjs')); }; document.head.appendChild(sc);
    });
    return pdfjs;
  }
  async function pages(zone, id) {
    const lib = await chargePdfjs();
    const doc = await lib.getDocument({ data: new Uint8Array(await pdfs[id].blob.arrayBuffer()) }).promise;
    zone.innerHTML = `<div class="eb-pages"></div>`; const box = zone.firstChild;
    const bar = zone.closest('.eb-doc').querySelector('.eb-doc-barre span'); if (bar && !/pages/.test(bar.textContent)) bar.textContent += ` · ${doc.numPages} page${doc.numPages > 1 ? 's' : ''}`;
    for (let n = 1; n <= doc.numPages; n++) {
      if (!zone.isConnected) return;
      const pg = await doc.getPage(n), l = Math.max(320, box.clientWidth - 24), v1 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: l / v1.width * (window.devicePixelRatio || 1) });
      const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; c.style.width = `${l}px`; box.appendChild(c);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    }
  }
  async function remplitDoc() {
    const z = el && el.querySelector('[data-doc]'); if (!z) return;
    const id = z.dataset.doc;
    try {
      if (!pdfs[id]) {
        const r = await fetch(`${root()}/maison/bureau/livrable?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
        const ty = r.headers.get('Content-Type') || '';
        if (!r.ok || !/pdf|word/.test(ty)) throw new Error('livrable');
        const bl = await r.blob(); pdfs[id] = { url: URL.createObjectURL(bl), blob: bl, pdf: /pdf/.test(ty) };
      }
      const zone = el.querySelector(`[data-doc="${CSS.escape(id)}"] .eb-doc-zone`); if (!zone) return;
      if (!pdfs[id].pdf) { zone.innerHTML = `<div class="eb-vide">C'est un document Word : ${btn('Le télécharger', 'grand', id, 'ambre')}</div>`; return; }
      try { await pages(zone, id); } catch (e) { zone.innerHTML = `<iframe src="${pdfs[id].url}#view=FitH" title="document"></iframe>`; }
    } catch (e) { const zone = z.querySelector('.eb-doc-zone'); if (zone) zone.innerHTML = '<div class="eb-vide">Je n\'arrive pas à ouvrir ce document (l\'ordinateur de la maison ne répond pas, ou le fichier a bougé).</div>'; }
  }
  function lectureCarte(x, lecture = false) {
    const g = B().GROUPES[B().projetDe(x)], adr = x.adresse || '', boite = x.entite === 'lrf' ? 'pro' : 'perso';
    const ST = { a_valider: 'à valider', brouillon: 'en brouillon dans Gmail', envoye: 'envoyé', fait: 'fait', tache: 'dans tes tâches', ignore: 'ignoré' };
    const actif = !lecture && (x.statut || 'a_valider') === 'a_valider';
    let h = `<div class="eb-lec-tete"><div class="eb-av gros" style="--c:${g.c}">${esc(B().initiales(x.de))}</div><div class="eb-lec-qui"><b>${esc(String(x.de || '').replace(/\s*<.*$/, ''))}</b><span>${esc(adr)}</span></div>
<div class="eb-lec-chips"><span class="eb-chip" style="background:${g.c}22;color:${g.c}">${g.e} ${esc(g.n)}</span><span class="eb-chip">${esc(B().TYPE[x.type] || x.type || '')}</span>${x.urgence === 'haute' ? '<span class="eb-chip rouge">urgent</span>' : ''}${x.echeance ? `<span class="eb-chip jaune">avant le ${esc(B().dateFr(x.echeance))}</span>` : ''}${!actif && x.statut ? `<span class="eb-chip vert">${esc(ST[x.statut] || x.statut)}${x.fait_par ? ` · ${esc(x.fait_par)}` : ''}</span>` : ''}</div></div>
<h2 class="eb-lec-titre">${esc(x.resume || x.sujet || '')}</h2>${x.sujet ? `<div class="eb-lec-objet">Objet : ${esc(x.sujet)}</div>` : ''}`;
    if (x.a_faire) h += `<div class="eb-bloc afaire"><h4>Ce qu'il faut faire</h4><p>${esc(x.a_faire)}</p></div>`;
    if (x.note) h += `<div class="eb-bloc alerte"><h4>Attention</h4><p>${esc(x.note)}</p></div>`;
    if (x.seul_toi) h += `<div class="eb-bloc toi"><h4>👤 Seulement toi</h4><p>${esc(x.seul_toi)}</p></div>`;
    if (x.document) h += `<div class="eb-bloc"><h4>Pièce demandée</h4><p>${esc(x.document)} — à joindre au brouillon dans Gmail.</p></div>`;
    if (x.pj && x.pj.length) h += `<div class="eb-bloc"><h4>Pièces jointes du mail</h4><p>${esc(x.pj.join(' · '))}</p></div>`;
    if (x.livrable && !B().avecTexte(x)) h += cadreDoc(x.id, x.livrable_titre);
    if (x.type === 'relancer' && !x.adresse && actif) h += `<div class="eb-bloc"><h4>L'adresse du client</h4><div class="eb-ligne-in"><input type="email" id="eb-adr" placeholder="adresse mail du client">${btn('Rédiger la relance', 'adresse', x.id, 'prim')}</div></div>`;
    if (B().avecTexte(x)) h += `<div class="eb-bloc mail"><h4>${actif ? 'La réponse préparée — modifiable ici' : 'La réponse'}${adr ? ` · à ${esc(adr)}` : ''}</h4><textarea id="eb-texte" data-carte="${esc(x.id)}" ${actif ? '' : 'readonly'} spellcheck="true">${esc(actif && retouches[x.id] != null ? retouches[x.id] : x.brouillon_texte)}</textarea>
${actif ? `<div class="eb-ligne-in"><input type="text" id="eb-consigne" placeholder="Ou dis à Atlas quoi changer : « plus court », « propose jeudi 14 h »…">${btn('↻ Réécrire', 'modifie', x.id)}</div>` : ''}</div>`;
    if (x.livrable && B().avecTexte(x)) h += cadreDoc(x.id, x.livrable_titre); // le mail d'abord, le document dessous
    if (actif) {
      const doc = x.livrable && !B().avecTexte(x);
      const princ = B().avecTexte(x) ? (adr ? btn(`✉ Envoyer à ${esc(adr.split('@')[0])}`, 'envoie', x.id, 'prim') : '') + btn(`📝 Brouillon (boîte ${boite})`, 'valide', x.id, 'vert')
        : doc ? btn("✓ Relu, c'est bon", 'fait', x.id, 'vert') + btn('📌 À relire plus tard (tâches)', 'valide', x.id) : btn('✓ Dans mes tâches', 'valide', x.id, 'vert');
      h += `<div class="eb-actions">${princ}<span class="eb-espace"></span>${doc ? '' : btn('✓ Déjà fait', 'fait', x.id, 'fantome')}${btn('✗ Ignorer', 'ignore', x.id, 'fantome')}</div>`;
    }
    return h;
  }
  function lectureDec(d) {
    const g = B().GROUPES[decG(d)];
    return `<div class="eb-lec-tete"><div class="eb-av gros" style="--c:#fcd34d">?</div><div class="eb-lec-qui"><b>Une décision à prendre</b><span>${esc(g.n)}${d.source ? ` · ${esc(d.source)}` : ''}</span></div></div>
<h2 class="eb-lec-titre">${esc(d.question)}</h2>
${d.contexte ? `<div class="eb-bloc"><h4>Le contexte</h4><p class="pre">${esc(d.contexte)}</p></div>` : ''}
<div class="eb-bloc"><h4>Ton choix</h4><div class="eb-choix">${(d.options || []).map((o, i) => `<button type="button" class="eb-opt${i === 0 ? ' reco' : ''}" data-eb="decide" data-id="${esc(d.id)}" data-opt="${i}">${i === 0 ? '<small>★ recommandé</small>' : ''}${esc(o)}</button>`).join('')}</div>
<div class="eb-ligne-in"><input type="text" id="eb-libre" placeholder="Ou ta propre réponse…">${btn('Répondre', 'decide-libre', d.id)}</div></div>`;
  }
  function lecturePlan(a) {
    const fini = a.etat !== 'a_faire';
    let h = `<div class="eb-lec-tete"><div class="eb-av gros eb-av-ic">${({ envoyer: '✉️', valider: '✅', decider: '🗳️', toi: '👤', lire: '📄' })[a.type] || '•'}</div><div class="eb-lec-qui"><b>Plan du jour</b><span>${a.minutes ? `${a.minutes} min` : ''}${fini ? ` · ${({ fait: 'fait', plus_tard: 'reporté à demain', non: 'non' })[a.etat] || ''}` : ''}</span></div></div><h2 class="eb-lec-titre">${esc(a.titre || '')}</h2>`;
    if (a.pourquoi) h += `<div class="eb-bloc"><h4>Pourquoi</h4><p>${esc(a.pourquoi)}</p></div>`;
    if (a.etapes && a.etapes.length) h += `<div class="eb-bloc"><h4>Les étapes</h4><ol>${a.etapes.map(e => `<li>${esc(e)}</li>`).join('')}</ol></div>`;
    if (a.type === 'envoyer' && a.apercu) h += `<div class="eb-bloc mail"><h4>Le mail · à ${esc(a.apercu.a)}</h4><p class="pre">${esc(a.apercu.texte)}</p></div>`;
    const carte = a.carte && (data.a_valider || []).find(x => x.id === a.carte);
    if (carte && carte.livrable) h += cadreDoc(carte.id, carte.livrable_titre);
    if (!fini) {
      const b = a.type === 'decider' ? (a.options || []).map((o, k) => btn(`${k === 0 ? '★ ' : ''}${esc(String(o).slice(0, 70))}`, 'plan', a.id, k === 0 ? 'vert' : '', `data-rep="choix:${k}"`)).join('')
        : btn(a.type === 'envoyer' ? '✉ Oui, envoie' : a.type === 'toi' ? "✓ C'est fait" : '✓ Oui', 'plan', a.id, a.type === 'envoyer' ? 'prim' : 'vert', 'data-rep="oui"');
      h += `<div class="eb-actions">${b}<span class="eb-espace"></span>${btn('→ Plus tard', 'plan', a.id, 'fantome', 'data-rep="plus_tard"')}${btn('✕ Non', 'plan', a.id, 'fantome', 'data-rep="non"')}</div>`;
    }
    return h;
  }
  async function lectureAct(e) {
    const [ic, nomG] = B().GENRES_ACT[e.genre] || ['•', ''];
    const tete = `<div class="eb-sur">${ic} ${esc(nomG)} · ${esc(new Date(e.at * 1000).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))}</div>`;
    if (e.dossier) return `${tete}<h2 class="eb-lec-titre">${esc(B().lisible(e.t, '').texte)}</h2><div class="eb-actions">${btn('🧾 Ouvrir le dossier du cabinet', 'dossier', '', 'ambre')}</div>`;
    let r; try { r = await B().api(Object.assign({ action: 'detail' }, e.carte ? { carte: e.carte } : e.rapport ? { rapport: e.rapport } : { fichiers: e.fichiers })); } catch (err) { return `${tete}<div class="eb-vide">L'ordinateur de la maison ne répond pas.</div>`; }
    if (!r.ok) return `${tete}<h2 class="eb-lec-titre">${esc(B().lisible(e.t, '').texte)}</h2><div class="eb-vide">${esc(r.raison || 'rien à montrer')}</div>`;
    if (r.carte) { const vivante = (data.a_valider || []).find(x => x.id === r.carte.id); return tete + lectureCarte(vivante || r.carte, !vivante); }
    if (r.texte) return `${tete}<h2 class="eb-lec-titre">${esc(B().lisible(e.t, '').texte)}</h2><div class="eb-bloc">${B().mdLisible(r.texte)}</div>`;
    if (r.fichiers) return `${tete}<h2 class="eb-lec-titre">${esc(B().lisible(e.t, '').texte)}</h2><div class="eb-bloc"><h4>Les factures déposées</h4>${r.fichiers.map(f => f.ok ? `<button type="button" class="eb-fic" data-eb="piece" data-id="${esc(f.nom)}">🧾 ${esc(f.nom)} <span>›</span></button>` : `<div class="eb-fic off">🧾 ${esc(f.nom)} (plus sur l'ordinateur)</div>`).join('')}</div>`;
    return tete;
  }
  // le copilote de réunion : la fiche avant, le direct pendant, le compte rendu après
  async function lectureReu(it) {
    const R = REUNION._;
    if (it.sec === 'live') return R.liveHtml(reu.en_cours);
    if (it.sec === 'avenir') {
      const u = it.x.uid;
      if (!fichesR[u]) { const z = el.querySelector('.eb-lecture'); if (z) z.innerHTML = `<div class="eb-lec">${R.ficheHtml(it.x, null)}</div>`; try { fichesR[u] = await REUNION.api({ action: 'fiche', uid: u }); } catch (e) { return `<div class="eb-vide">L'ordinateur de la maison ne répond pas.</div>`; } if (fichesR[u].ok) it.x.prete = true; }
      return R.ficheHtml(it.x, fichesR[u]);
    }
    const k = it.x.id;
    if (!passR[k]) { try { passR[k] = await REUNION.api({ action: 'passee', id: k }); } catch (e) { return `<div class="eb-vide">L'ordinateur de la maison ne répond pas.</div>`; } }
    return passR[k].ok ? R.passeeHtml(passR[k]) : `<div class="eb-vide">${esc(passR[k].raison || 'introuvable')}</div>`;
  }
  function majReunion(c) { // toutes les 6 s pendant la réunion : seulement ce qui bouge (jamais la note qu'il est en train d'écrire)
    const avant = reu.en_cours; reu.en_cours = c;
    if (!c && avant) { charger().then(() => { if (sel === 'live') sel = reu.passees && reu.passees[0] ? `rp:${reu.passees[0].id}` : null; dessine(); }); return; }
    if (!c || vue !== 'reunions') return;
    if (!avant || avant.etat !== c.etat) return dessine();
    if (sel !== 'live') return;
    const z = el.querySelector('.eb-lecture'); if (!z || !z.querySelector('.reu-live-tete')) return;
    const tmp = document.createElement('div'); tmp.innerHTML = REUNION._.liveHtml(c);
    ['.reu-live-tete .eb-sur', '.reu-cartes'].forEach(q => { const a = z.querySelector(q), b = tmp.querySelector(q); if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML; });
    const tr = z.querySelector('.reu-transc'), tr2 = tmp.querySelector('.reu-transc'); if (tr && tr2) { const o = tr.open; tr.innerHTML = tr2.innerHTML; tr.open = o; }
    const nl = z.querySelectorAll('.eb-sous-t').length !== tmp.querySelectorAll('.eb-sous-t').length; if (nl && !(document.activeElement && document.activeElement.id === 'reu-note')) lecture();
  }
  async function lecture() {
    const z = el.querySelector('.eb-lecture'); if (!z) return;
    if (vue === 'revue') {
      z.innerHTML = '<div class="eb-vide">Je prépare la revue…</div>';
      try { revueR = await (await fetch(`${root()}/maison/revue`, { cache: 'no-store' })).json(); z.innerHTML = `<div class="eb-revue">${B().revueHtml(revueR, false)}</div>`; } catch (e) { z.innerHTML = '<div class="eb-vide">L\'ordinateur de la maison ne répond pas.</div>'; }
      return;
    }
    if (sel && sel.startsWith('st:') && ST()) {
      const id = sel.slice(3), y = sel === z.dataset.st ? z.scrollTop : 0;
      z.innerHTML = `<button type="button" class="eb-retour" data-eb="retour">← Mes notes</button>${STYLET.lecture(id, lectureNote === id)}`; z.dataset.st = sel; z.scrollTop = y; return;
    }
    if (vue === 'fil') { z.innerHTML = `<div class="eb-accueil"><div class="eb-sur">Avec Atlas</div><h2>Ton collègue : tu l'appelles, il te rappelle, et tes consignes pilotent son travail.</h2></div>`; return; }
    if (vue === 'notes' || vue === 'plus') { z.innerHTML = `<div class="eb-accueil"><div class="eb-sur">Bureau nomade</div><h2>Écris au stylet : Atlas recopie ta page et en fait tes tâches.</h2><div class="eb-actions" style="position:static;margin:0;padding:0;background:none"><button type="button" class="eb-btn vert" data-eb="st-nouv">✍️ Nouvelle note</button></div></div>`; return; }
    const it = items().find(i => i.id === sel) || extra[sel];
    if (!it) { z.innerHTML = vue.startsWith('p:') ? tableauProjet(vue.slice(2)) : accueil(); z.scrollTop = 0; return; }
    const retour = `<button type="button" class="eb-retour" data-eb="retour">← ${esc(titreVue()[1])}</button>` + (vue.startsWith('p:') ? `<button type="button" class="eb-fil" data-eb="retour">← ${esc(titreVue()[0])} ${esc(titreVue()[1])} : la fiche du projet</button>` : '');
    let h = '';
    if (it.k === 'reu') { z.innerHTML = `${retour}<div class="eb-lec">${await lectureReu(it)}</div>`; if (sel === it.id) { const i_ = z.querySelector('#reu-note'); if (i_ && window.innerWidth >= 900) i_.focus(); } return; }
    if (it.k === 'carte') h = lectureCarte(it.x);
    else if (it.k === 'dec') h = lectureDec(it.x);
    else if (it.k === 'plan') h = lecturePlan(it.x);
    else { z.innerHTML = `${retour}<div class="eb-vide">J'ouvre…</div>`; h = await lectureAct(it.x); if (sel !== it.id) return; }
    z.innerHTML = `${retour}<div class="eb-lec">${h}</div>`; z.scrollTop = 0;
    remplitDoc();
  }
  function dessine() {
    if (!el) return;
    const f = filtre(), C = data.a_valider || [], nPro = C.filter(pro).length;
    const seg = (k, t) => `<button type="button" class="${f === k ? 'on ' + k : ''}" data-eb="filtre" data-id="${k}">${t}</button>`;
    const garde = document.activeElement && el.contains(document.activeElement) && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName) ? document.activeElement.id : '';
    const valeurs = {}; el.querySelectorAll('textarea[id],input[id]').forEach(i => { valeurs[i.id] = i.value; });
    el.className = `eb${dessus ? ' dessus' : ''}${vue === 'revue' ? ' large' : ''}${sel ? ' lit' : ''}${vue.startsWith('p:') && !sel ? ' fiche' : ''}`; // (fiche : sur le téléphone, un projet s'ouvre sur sa fiche)
    if (tel()) { dessineTel(); return; }
    el.innerHTML = `<header class="eb-haut"><div class="eb-marque"><span>ATLAS</span><b>Mon bureau</b></div>
<div class="eb-seg">${seg('tout', `Tout · ${C.length}`)}${seg('pro', `Pro · ${nPro}`)}${seg('perso', `Perso · ${C.length - nPro}`)}</div>
<label class="eb-cherche"><span>⌕</span><input type="search" id="eb-q" placeholder="Chercher un nom, un sujet…" value="${esc(cherche)}"></label>
<div class="eb-haut-d">${btn('🎙 Valider à la voix', 'voix', '', 'fantome')}${btn('↻', 'maj', '', 'fantome', 'title="Relire mes mails maintenant"')}<button type="button" class="eb-fermer" data-eb="ferme" title="Fermer (Échap)">✕</button></div></header>
<div class="eb-corps">${nav()}${vue === 'revue' ? '' : liste()}<main class="eb-lecture"></main></div>`;
    Object.entries(valeurs).forEach(([k, v]) => { const i = el.querySelector(`#${k}`); if (i && k !== 'eb-texte') i.value = v; });
    if (garde) { const i = el.querySelector(`#${garde}`); if (i) { i.focus(); if (i.setSelectionRange && i.type !== 'email') try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { /* rien */ } } }
    const r = el.querySelector('.eb-row.on'); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' });
    lecture();
  }

  // ---------- au téléphone : le bureau nomade (18/12) — une chose à la fois, tout sous le pouce, la plume au milieu ----------
  const VUES_TAB = ['fil', 'traiter', 'jour'];
  function barre() {
    const t = (v, ic, txt, n, rouge) => `<button type="button" class="eb-tab${vue === v || (v === 'plus' && !VUES_TAB.includes(vue)) ? ' on' : ''}" data-eb="vue" data-id="${v}"><span>${ic}</span><small>${txt}</small>${n ? `<i${rouge ? ' class="rouge"' : ''}>${n}</i>` : ''}</button>`;
    const urg = cartes().filter(presse).length;
    const q = typeof FIL !== 'undefined' ? FIL.aLui() : 0;
    return `<nav class="eb-tabs">${t('fil', '🤝', 'Atlas', q, q)}${t('traiter', '📥', 'À traiter', compte('traiter'), urg)}<button type="button" class="eb-tab eb-plume" data-eb="st-nouv" aria-label="Nouvelle note"><span>✍️</span></button>${t('jour', '☀️', 'Jour', compte('jour'))}${t('plus', '☰', 'Plus', ST() && STYLET.aLire() ? STYLET.aLire() : '')}</nav>`;
  }
  function plus() { // tout le reste du bureau, rangé en liste : pro / perso, les notes, les réunions, les décisions, les projets, le suivi
    const f = filtre(), C = data.a_valider || [], nPro = C.filter(pro).length;
    const seg = (k, t) => `<button type="button" class="${f === k ? 'on ' + k : ''}" data-eb="filtre" data-id="${k}">${t}</button>`;
    return `<section class="eb-liste eb-plus"><div class="eb-liste-c"><div class="eb-plus-z"><div class="eb-seg">${seg('tout', `Tout · ${C.length}`)}${seg('pro', `Pro · ${nPro}`)}${seg('perso', `Perso · ${C.length - nPro}`)}</div>
${ST() ? `<button type="button" class="eb-nav-l eb-notes-l" data-eb="vue" data-id="notes"><span class="eb-nav-ic">✍️</span><span class="eb-nav-t">Mes notes au stylet</span>${STYLET.nombre() ? `<span class="eb-nb">${STYLET.nombre()}</span>` : ''}</button>` : ''}
${nav()}<div class="eb-plus-act">${btn('🎙 Valider à la voix', 'voix', '', 'fantome')}${btn('↻ Relire mes mails', 'maj', '', 'fantome')}</div></div></div></section>`;
  }
  function dessineTel() {
    const [ic, t] = titreVue(), cherchable = !['plus', 'notes', 'revue', 'fil'].includes(vue) && !sel;
    const garde = document.activeElement && el.contains(document.activeElement) && document.activeElement.id === 'eb-q';
    el.className = `eb nomade${dessus ? ' dessus' : ''}${vue === 'revue' ? ' large' : ''}${sel ? ' lit' : ''}${vue.startsWith('p:') && !sel ? ' fiche' : ''}`;
    el.innerHTML = `<header class="eb-haut"><div class="eb-marque"><span>BUREAU NOMADE</span><b>${ic} ${esc(t)}</b></div><div class="eb-haut-d"><button type="button" class="eb-fermer" data-eb="ferme" title="Fermer">✕</button></div>
${cherchable ? `<label class="eb-cherche"><span>⌕</span><input type="search" id="eb-q" placeholder="Chercher un nom, un sujet…" value="${esc(cherche)}"></label>` : ''}</header>
<div class="eb-corps">${vue === 'revue' ? '' : liste()}<main class="eb-lecture"></main></div>${barre()}`;
    if (garde) { const i = el.querySelector('#eb-q'); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { /* rien */ } } }
    lecture();
  }
  let largeurAvant = window.innerWidth;
  addEventListener('resize', () => { const t = window.innerWidth <= 760; if (ouvert() && t !== (largeurAvant <= 760)) dessine(); largeurAvant = window.innerWidth; });
  async function lisNote(id) { // « Lire ma note » : l'attente à l'écran, puis le texte et les choses à faire
    lectureNote = id; sel = `st:${id}`; dessine();
    const p = await STYLET.lit(id); lectureNote = '';
    if (!p) toast("Je n'ai pas pu lire la note (pas de réseau ?) : réessaie avec « Lire ma note »"); else { fx.ok(); toast(p.actions.length ? `Lue : ${p.actions.length} chose${p.actions.length > 1 ? 's' : ''} à faire` : 'Lue'); }
    if (ouvert() && sel === `st:${id}`) dessine();
  }

  // ---------- ouvrir, fermer ----------
  function trouveDoc(q) { // le document dont le titre colle le mieux à ce qu'il a dit (« aujourd'hui » = le document du jour ou d'une réunion d'aujourd'hui)
    const auj = new Date(), jourTxt = N(`${auj.getDate()} ${auj.toLocaleDateString('fr-FR', { month: 'long' })}`);
    const mots = N(q).split(' ').filter(m => m.length >= 4 && !/^(document|documents|aujourd|celui|celle|dernier|derniere|ouvre|montre)$/.test(m));
    let best = null, top = 0;
    documents().forEach((it, k) => {
      const t = N(titreDoc(it) + ' ' + (it.x.resume || '')); let s = mots.filter(m => t.includes(m)).length * 10 - k * 0.1;
      if (/aujourd|ce matin|cet apres/.test(N(q)) && t.includes(jourTxt)) s += 15;
      if (!mots.length) s += 1;
      if (s > top) { top = s; best = it; }
    });
    return best;
  }
  async function ouvre(v, r, q, pre, opts) {
    if (!el) { el = document.createElement('div'); el.id = 'espace-bureau'; document.body.appendChild(el); el.addEventListener('click', clic); el.addEventListener('input', saisie); }
    if (v) { vue = v; sel = null; } else if (!ouvert()) { vue = S.espaceVue || (tel() ? 'fil' : 'jour'); sel = null; }
    if (vue === 'urgent') vue = 'traiter'; // (l'ancienne vue « urgent » : c'est maintenant la première partie de « Tout ce qui t'attend »)
    S.espaceVue = vue; save();
    el.hidden = false; document.body.classList.add('eb-ouvert');
    if (typeof hideBoard === 'function' && !$('#board').hidden) hideBoard();
    if (!el.innerHTML) el.innerHTML = '<div class="eb-vide" style="padding-top:40vh">J\'ouvre ton bureau…</div>';
    await charger(r);
    if (q) { const d = trouveDoc(q); if (d) sel = d.id; }
    if (pre) sel = pre; else if (vue === 'reunions' && !sel && reu.en_cours) sel = 'live';
    if (!sel && window.innerWidth >= 900 && ['traiter', 'decisions', 'documents'].includes(vue)) { const l = items(); if (l.length) sel = l[0].id; }
    dessine();
    clearInterval(majT); majT = setInterval(rafraichit, 90000);
    if (opts && opts.lire && ST()) lisNote(opts.lire);
  }
  function ferme() {
    if (!el) return; el.hidden = true; dessus = false; el.classList.remove('dessus'); document.body.classList.remove('eb-ouvert'); clearInterval(majT);
    Object.values(pdfs).forEach(p => URL.revokeObjectURL(p.url)); pdfs = {};
  }
  async function rafraichit() {
    if (!ouvert() || charge || (ST() && STYLET.ouvert()) || lectureNote) return;
    const a = document.activeElement; if (a && el.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.value) return; // il écrit : on ne touche à rien
    await charger(); dessine();
  }
  function suivant(apres) { // après une action : la ligne d'après (comme une boîte de réception)
    const l = items(), i = apres >= 0 ? Math.min(apres, l.length - 1) : -1;
    sel = i >= 0 && l[i] ? l[i].id : null;
  }
  const saisie = ev => { if (ev.target.id === 'eb-texte' && ev.target.dataset.carte) retouches[ev.target.dataset.carte] = ev.target.value; if (ev.target.id === 'eb-q') { cherche = ev.target.value; const z = el.querySelector('.eb-liste'); if (z) { z.outerHTML = liste(); } } };

  // ---------- les clics ----------
  async function clic(ev) {
    const b = ev.target.closest('[data-eb]'); if (!b) return;
    const a = b.dataset.eb, id = b.dataset.id || '';
    if (a === 'ferme') return ferme();
    if (/^fil-/.test(a) && typeof FIL !== 'undefined') { if (await FIL.clic(a, id, el, b.dataset.opt)) dessine(); return; }
    if (/^st-/.test(a) && ST()) {
      if (a === 'st-lire') { await STYLET.clic('st-sync', id, el); return lisNote(id); }
      const p = sel && sel.startsWith('st:') ? sel.slice(3) : id;
      if (await STYLET.clic(a, id || p, el)) { if (a === 'st-suppr') sel = null; if (vue !== 'notes') vue = 'notes'; dessine(); }
      return;
    }
    if (a === 'vue') { vue = id; sel = null; S.espaceVue = vue; save(); if (window.innerWidth >= 900 && ['traiter', 'decisions', 'documents'].includes(vue)) { const l = items(); if (l.length) sel = l[0].id; } return dessine(); }
    if (a === 'sel') { sel = id; el.querySelectorAll('.eb-row.on').forEach(r => r.classList.remove('on')); b.classList.add('on'); el.classList.add('lit'); return lecture(); }
    if (a === 'retour') { sel = null; el.classList.remove('lit'); return dessine(); }
    if (a === 'vue' && tel()) { vue = id; sel = null; S.espaceVue = VUES_TAB.includes(id) ? id : S.espaceVue; save(); dessine(); return; }
    if (a === 'filtre') { S.bureauFiltre = id; save(); sel = null; return dessine(); }
    if (a === 'genre') { actGenre = id; sel = null; return dessine(); }
    if (a === 'reu-ouvre') { vue = 'reunions'; sel = id; S.espaceVue = vue; save(); return dessine(); }
    if (a === 'reu-go') { b.disabled = true; await REUNION.demarre(id); await charger(); sel = 'live'; return dessine(); }
    if (a === 'reu-refais') { b.disabled = true; b.textContent = 'Je refais…'; try { fichesR[id] = await REUNION.api({ action: 'fiche', uid: id, refais: true }); } catch (e) { toast("L'ordinateur de la maison ne répond pas"); } return lecture(); }
    if (a === 'reu-stop') { b.disabled = true; b.textContent = 'J’arrête…'; await REUNION.arrete(true); toast('Notes arrêtées : le compte rendu arrive dans 2 ou 3 minutes'); REUNION._.suit(); return; }
    if (a === 'reu-note') { const i_ = el.querySelector('#reu-note'), t_ = (i_ && i_.value || '').trim(); if (!t_) return toast('Écris ce qu’il faut noter'); i_.value = ''; await REUNION.note(t_); i_.focus(); return; }
    if (a === 'reu-pdf') return REUNION._.pdf(id);
    if (a === 'frqui') { frQui = id; const z = el.querySelector('.eb-lecture'), y = z ? z.scrollTop : 0; dessine(); const z2 = el.querySelector('.eb-lecture'); if (z2) z2.scrollTop = y; return; }
    if (a === 'maj') { try { await B().api({ action: 'tour' }); } catch (e) { return toast("L'ordinateur de la maison ne répond pas"); } toast('Je relis tes mails : les nouveautés arrivent dans quelques minutes'); return; }
    if (a === 'voix') { await BUREAU.valideVoix(); if (ouvert()) { await charger(); dessine(); } return; }
    if (a === 'dossier') return typeof COMPTA !== 'undefined' && COMPTA.dossier ? COMPTA.dossier() : null;
    if (a === 'piece') { const w = window.open('', '_blank'); return B().ouvreDoc({ nom: id }, w); }
    if (a === 'grand') { const w = window.open('', '_blank'); return B().ouvreDoc({ id }, w); } // (26/11) sous son vrai nom, plus un code
    const pos = items().findIndex(i => i.id === sel);
    if (a === 'decide' || a === 'decide-libre') {
      const d = decs.find(y => y.id === id); if (!d) return;
      const rep = a === 'decide' ? (d.options || [])[+b.dataset.opt] : (el.querySelector('#eb-libre') || {}).value;
      if (!rep || !rep.trim()) return toast('Écris ta réponse d’abord');
      b.disabled = true;
      try { await B().decApi({ action: 'repond', id, reponse: rep.trim() }); } catch (e) { b.disabled = false; return toast("L'ordinateur de la maison ne répond pas"); }
      fx.ok(); toast(`Noté : ${rep.trim().slice(0, 60)}`);
      decs = decs.filter(y => y.id !== id); suivant(pos); return dessine();
    }
    if (a === 'plan') {
      const ac = (plan.actions || []).find(x => x.id === id); if (!ac) return;
      const rep = b.dataset.rep, corps = { action: 'repond', id };
      if (rep.startsWith('choix:')) { corps.reponse = 'oui'; corps.choix = (ac.options || [])[+rep.split(':')[1]]; } else corps.reponse = rep;
      b.disabled = true;
      let r; try { r = await json('/maison/plan', corps); } catch (e) { b.disabled = false; return toast("L'ordinateur de la maison ne répond pas"); }
      if (!r.ok) { b.disabled = false; return toast(r.raison ? `Ça n'a pas marché : ${r.raison}` : "Ça n'a pas marché"); }
      plan = r.plan; fx.ok(); toast(r.fait === 'envoyé' ? 'Envoyé' : rep === 'plus_tard' ? 'Reporté à demain' : 'Noté');
      await charger(); const l = items(), k = l.findIndex((x, j) => j > pos && x.x.etat === 'a_faire'); sel = k >= 0 ? l[k].id : sel; return dessine();
    }
    // une carte du bureau : envoyer, ranger en brouillon, dans mes tâches, réécrire, déjà fait, ignorer
    const x = (data.a_valider || []).find(y => y.id === id); if (!x) return;
    const corps = { action: a, id }, ta = el.querySelector('#eb-texte');
    const texte = ta && ta.value.trim() && ta.value.trim() !== String(x.brouillon_texte || '').trim() ? ta.value.trim() : '';
    if (texte && (a === 'envoie' || a === 'valide')) corps.texte = texte;
    if (a === 'envoie') { if (!x.adresse) return toast("Je n'ai pas l'adresse du destinataire"); corps.a = x.adresse; }
    if (a === 'adresse') { corps.adresse = ((el.querySelector('#eb-adr') || {}).value || '').trim(); if (!corps.adresse) return toast("Tape d'abord l'adresse mail du client"); }
    if (a === 'modifie') { corps.consigne = ((el.querySelector('#eb-consigne') || {}).value || '').trim(); if (!corps.consigne) return toast('Écris ce qu’il faut changer'); }
    const lent = a === 'modifie' || a === 'adresse';
    b.disabled = true; const avant = b.innerHTML; b.innerHTML = lent ? 'J’écris…' : '…';
    let r; try { r = await B().api(corps); } catch (e) { b.disabled = false; b.innerHTML = avant; return toast("L'ordinateur de la maison ne répond pas"); }
    if (r.ok === false) { b.disabled = false; b.innerHTML = avant; return toast(`Je n'ai pas pu : ${r.raison || 'erreur'}`); }
    data = r; fx.ok(); if (a === 'modifie') delete retouches[id];
    if (lent) { toast(a === 'modifie' ? 'Nouvelle version, à relire' : 'Relance rédigée, à relire'); return dessine(); }
    toast(a === 'envoie' ? `Parti, à ${x.adresse}` : a === 'valide' ? (r.fait === 'brouillon' ? `Dans les brouillons de ta boîte ${x.entite === 'lrf' ? 'pro' : 'perso'}` : 'Dans tes tâches, avec la date') : a === 'fait' ? (x.livrable && !B().avecTexte(x) ? 'Relu : rangé' : 'Marqué comme fait') : 'Ignoré');
    delete retouches[id]; suivant(pos); dessine();
  }
  // le clavier : ↑ ↓ pour passer d'une ligne à l'autre, Échap pour fermer (pas pendant qu'il écrit)
  document.addEventListener('keydown', ev => {
    if (!ouvert()) return;
    if (ev.key === 'Enter' && ev.target && ev.target.id === 'reu-note') { ev.preventDefault(); const bt = el.querySelector('[data-eb="reu-note"]'); if (bt) bt.click(); return; }
    const t = ev.target, ecrit = t && /^(TEXTAREA|INPUT|SELECT)$/.test(t.tagName);
    if (ev.key === 'Escape') { if (ecrit) { t.blur(); return; } if (!$('#board').hidden) return; ev.preventDefault(); return ferme(); }
    if (ecrit || !/^(ArrowDown|ArrowUp|j|k)$/.test(ev.key)) return;
    const l = items(); if (!l.length) return;
    let i = l.findIndex(x => x.id === sel); i = /ArrowDown|j/.test(ev.key) ? Math.min(l.length - 1, i + 1) : Math.max(0, i - 1);
    ev.preventDefault(); sel = l[i].id; dessine();
  });
  document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#btn-bureau')) ouvre(); }); // le 💼 en bas de l'écran d'Atlas
  // l'icône « Bureau nomade » sur l'écran d'accueil : …/#bureau ouvre le bureau, …/#note ouvre une page blanche
  addEventListener('load', () => setTimeout(() => {
    const h = location.hash;
    if (h === '#bureau' || h === '#note') { dessus = true; ouvre(h === '#note' ? 'notes' : null).then(() => { if (h === '#note' && ST()) STYLET.ouvreTexte(); }); }
  }, 600));
  return { ouvre, ferme, ouvert, vueReunion: () => vue === 'reunions', majReunion, trouveDoc: q => { const d = trouveDoc(q); return d ? titreDoc(d) : ''; } };
})();
