/* =========================================================
   ATLAS — l'ordinateur de la maison, à la voix (une liste fermée d'actions, jamais une commande quelconque)
   - Le son : « monte le son », « baisse un peu le son », « son à 30 % », « coupe le son », « remets le son ».
   - La musique en cours (Chrome/YouTube compris) : « pause », « reprends », « chanson suivante », « qu'est-ce qui joue ? ».
   - L'écran : « verrouille l'ordi », « mets l'écran en veille », « montre-moi l'écran de l'ordi » (une capture),
     « éteins l'ordi », « redémarre l'ordi » (il demande d'abord : sans l'ordi, plus de maison).
   - Les fenêtres : « ferme cette fenêtre », « réduis tout », « agrandis la fenêtre », « passe sur Chrome »,
     « quelles fenêtres sont ouvertes ? » (par la petite extension GNOME « atlas-fenetres@maison »).
   - Ouvrir : « ouvre feedsniffer », « lance TopstepX », « ouvre YouTube », « ouvre leboncoin point fr » (les applis installées, des sites).
   - La musique : « mets du Daft Punk », « joue Bohemian Rhapsody » (YouTube, qui enchaîne) ; la radio : « mets France Info »,
     « mets les infos », « mets FIP », « arrête la radio ».
   - Gmail, en lecture seule : « j'ai des mails ? », « des mails de Topstep ? », « lis le premier » (rien n'est effacé ni envoyé),
     « qu'est-ce qu'il y a d'important dans mes mails ? » (trié par le cerveau de la maison, refait toutes les 20 minutes).
   ========================================================= */
'use strict';

const PC = (() => {
  const root = () => VOIXMAISON.root();
  async function appel(chemin, corps, ms = 15000) {
    const r0 = root(); if (!r0) throw new Error('pas de maison');
    const ctl = window.AbortController ? new AbortController() : null;
    const tm = setTimeout(() => ctl && ctl.abort(), ms);
    try {
      const r = await fetch(`${r0}${chemin}`, { method: corps ? 'POST' : 'GET', headers: corps ? { 'Content-Type': 'application/json' } : {}, body: corps ? JSON.stringify(corps) : undefined, cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (!r.ok) throw new Error(`ordi ${r.status}`);
      return /image/.test(r.headers.get('Content-Type') || '') ? r.blob() : r.json();
    } finally { clearTimeout(tm); }
  }
  const pc = d => appel('/maison/pc', d);
  const injoignable = () => say("L'ordinateur ne répond pas.");
  const sansExtension = "Pour les fenêtres, il faut que l'extension Atlas soit chargée : ferme ta session sur l'ordi et rouvre-la, une fois.";

  /* ---------- la radio ici : sur l'appareil où Atlas tourne (la tablette et sa sono, le téléphone) ; sur l'ordinateur, le lecteur de l'ordi ---------- */
  const ici = () => typeof CONSTELLATION !== 'undefined' && CONSTELLATION.role !== 'ordinateur';
  let lecteur = null, lecteurNom = '', lecteurVol = 0.8, radioPC = false, baisseJusqua = 0, bouton = null;
  // le bouton pour l'arrêter d'un doigt (toujours visible tant qu'elle joue, même par-dessus le cockpit)
  function majBouton() {
    const montre = !!(lecteur && !lecteur.paused);
    if (!montre) { if (bouton) bouton.style.display = 'none'; return; }
    if (!bouton) {
      bouton = document.createElement('button'); bouton.type = 'button'; bouton.id = 'radio-stop';
      bouton.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:12px;padding:14px 26px;border:1px solid #38bdf8;border-radius:999px;background:rgba(4,18,31,.92);color:#e0f2fe;font:600 16px/1 system-ui;letter-spacing:.12em;text-transform:uppercase;box-shadow:0 0 24px rgba(56,189,248,.35);cursor:pointer';
      bouton.addEventListener('click', e => { e.stopPropagation(); noteRadio('le bouton Arrêter'); radioStop(); });
      document.body.appendChild(bouton);
    }
    const t = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="3" width="12" height="12" rx="2" fill="#f87171"/></svg><span>Arrêter · ${esc(lecteurNom)}</span>`;
    if (bouton.dataset.t !== lecteurNom) { bouton.innerHTML = t; bouton.dataset.t = lecteurNom; }
    bouton.style.display = 'flex';
  }
  // quand Atlas parle, ou que tu lui parles, la radio baisse (puis remonte doucement)
  setInterval(() => { majBouton(); if (!lecteur) return; const cible = voice.occupe() || Date.now() < baisseJusqua ? lecteurVol * 0.15 : lecteurVol; lecteur.volume = Math.max(0, Math.min(1, lecteur.volume + (cible - lecteur.volume) * 0.5)); }, 200);
  async function radioIci(cle, nom) { return radioJoue(`https://icecast.radiofrance.fr/${cle}-midfi.mp3`, nom); }
  // (22/11 : « il éteint tout le temps la radio quand je la lance ») — la tablette mettait le flux en pause quand le micro se rouvrait,
  // ou le flux se coupait sur un raté de réseau, et rien ne le relançait. Tant qu'il n'a pas demandé l'arrêt, la radio reprend toute seule.
  let radioVoulue = null, relances = 0;
  // chaque arrêt de la radio, avec sa raison, part dans le rapport de la maison (pour comprendre un arrêt sans voir la tablette)
  function noteRadio(raison) { try { window.__noteErreur && window.__noteErreur(`radio : ${lecteurNom || 'la radio'} arrêtée — ${raison} — ${new Date().toLocaleTimeString('fr-FR')}`, ''); } catch (e) { /* rien */ } }
  async function radioJoue(src, nom, reprise = false) {
    if (lecteur) { const l = lecteur; lecteur = null; l.pause(); }
    const a = new Audio(src + (reprise ? (src.includes('?') ? '&' : '?') + 'r=' + Date.now() : '')); a.preload = 'none'; a.volume = reprise ? lecteurVol * 0.5 : 0.15;
    lecteur = a; lecteurNom = nom; radioVoulue = { src, nom };
    if (!reprise) { relances = 0; await say(`${nom}.`); }
    try { await a.play(); } catch (e) { if (lecteur === a) { lecteur = null; if (!reprise) { radioVoulue = null; return say(`${nom} ne passe pas.`); } relance(a, 'lecture refusée'); } return; }
    const coupe = quoi => () => { if (lecteur === a) relance(a, quoi); };
    a.onerror = coupe('erreur du flux'); a.onended = coupe('fin du flux'); a.onstalled = () => setTimeout(() => { if (lecteur === a && a.readyState < 3) relance(a, 'flux bloqué'); }, 8000); // (un « stalled » passager au démarrage : on attend de voir)
    a.onplaying = () => { clearTimeout(a._bon); a._bon = setTimeout(() => { if (lecteur === a && !a.paused) relances = 0; }, 60000); }; // (24/12) une minute de son propre : les ratés passés sont oubliés (avant, 8 ratés sur la journée et elle s'arrêtait pour de bon)
    a.onpause = () => { if (lecteur !== a || !radioVoulue) return; setTimeout(() => { if (lecteur === a && a.paused && radioVoulue) { a.play().catch(() => relance(a, 'pause imposée')); } }, 1500); }; // une pause qu'il n'a pas demandée : on relance
  }
  function relance(a, quoi) {
    if (!radioVoulue || (lecteur && lecteur !== a)) return;
    if (relances++ >= 12) { try { window.__noteErreur && window.__noteErreur(`radio : ${radioVoulue.nom} coupée 12 fois de suite (${quoi}), abandon`, ''); } catch (e) { /* rien */ } radioVoulue = null; lecteur = null; majBouton(); return; }
    const v = radioVoulue; setTimeout(() => { if (radioVoulue === v) radioJoue(v.src, v.nom, true); }, Math.min(15000, 1500 * relances));
  }
  function lecteurSon(o) {
    if (o.muet === true) lecteurVol = 0; else if (o.muet === false) lecteurVol = lecteurVol || 0.6;
    else if (o.niveau != null) lecteurVol = Math.max(0, Math.min(1, o.niveau / 100));
    else if (o.delta != null) lecteurVol = Math.max(0, Math.min(1, lecteurVol + o.delta / 100));
    fx.ok(); return say(lecteurVol ? `Radio à ${Math.round(lecteurVol * 100)} %.` : 'Radio coupée.');
  }

  /* ---------- le son ---------- */
  async function son(o) {
    if (lecteur && ici()) return lecteurSon(o); // la radio d'ici : son volume à elle
    let r; try { r = await pc(Object.assign({ action: 'volume' }, o)); } catch (e) { return injoignable(); }
    if (!r.ok) return say("Je n'arrive pas à régler le son de l'ordi.");
    fx.ok();
    if (o.muet === true) return say("Son de l'ordi coupé.");
    if (r.muet) return say("Le son de l'ordi est coupé.");
    return say(`Son de l'ordi à ${r.niveau} %.`);
  }
  /* ---------- la musique ---------- */
  async function musique(quoi) {
    if (radioPC && (quoi === 'pause' || quoi === 'stop')) radioPC = false;
    if (lecteur) { // la radio d'ici
      if (quoi === 'pause' || quoi === 'stop' || (quoi === 'bascule' && !lecteur.paused)) { noteRadio(`musique ${quoi}`); radioVoulue = null; lecteur.pause(); fx.ok(); return quoi === 'stop' ? (lecteur = null, say(`${lecteurNom} : arrêtée.`)) : say('Pause.'); }
      if (quoi === 'lecture' || quoi === 'bascule') { radioVoulue = radioVoulue || { src: lecteur.src.replace(/[?&]r=\d+$/, ''), nom: lecteurNom }; try { await lecteur.play(); } catch (e) { /* rien */ } fx.ok(); return say(`${lecteurNom}.`); }
      if (quoi === 'quoi') return say(`${lecteurNom}, ici.`);
    }
    let r; try { r = await pc({ action: 'musique', quoi }); } catch (e) { return injoignable(); }
    if (!r.ok) return say(r.raison === 'aucun lecteur' ? "Rien ne joue sur l'ordi." : "Le lecteur ne répond pas.");
    const titre = r.titre ? `« ${r.titre} »${r.artiste ? `, de ${r.artiste}` : ''}` : '';
    if (quoi === 'quoi') return say(titre ? `${r.joue ? "En ce moment sur l'ordi" : "En pause sur l'ordi"} : ${titre}.` : "Je ne sais pas ce qui joue.");
    fx.ok();
    if (quoi === 'pause') return say('Pause.');
    if (quoi === 'lecture') return say(titre ? `C'est reparti : ${titre}.` : "C'est reparti.");
    return say(titre ? `${titre}.` : quoi === 'suivant' ? 'Suivant.' : 'Précédent.');
  }
  /* ---------- l'écran, la session ---------- */
  async function simple(action, dit) {
    let r; try { r = await pc({ action }); } catch (e) { return injoignable(); }
    if (!r.ok) return say("L'ordi n'a pas voulu.");
    fx.ok(); return say(dit);
  }
  async function alimentation(action) {
    const quoi = action === 'eteindre' ? "J'éteins l'ordi" : 'Je redémarre l\'ordi';
    const avert = action === 'eteindre' ? " Sans lui, plus de maison : ni lumières, ni caméras, ni sentinelle, et Shadow perd son cerveau, jusqu'à ce que tu le rallumes." : ' Pendant une ou deux minutes, plus de maison.';
    if (!(await askYesNo(`${quoi} ?${avert} Tu confirmes ?`))) return say("D'accord, je n'y touche pas.");
    let r; try { r = await pc({ action, confirme: true }); } catch (e) { return injoignable(); }
    if (!r.ok) return say("L'ordi n'a pas voulu.");
    return say(action === 'eteindre' ? "C'est noté : l'ordi s'éteint dans quelques secondes." : "L'ordi redémarre dans quelques secondes. À tout de suite.");
  }
  let urlCapture = '';
  async function capture(question) {
    face.set('think');
    let img; try { img = await appel('/maison/pc/capture', null, 15000); } catch (e) { img = null; }
    face.set('idle');
    if (!(img instanceof Blob)) return say(sansExtension.replace('Pour les fenêtres', 'Pour la capture'));
    if (urlCapture) URL.revokeObjectURL(urlCapture);
    urlCapture = URL.createObjectURL(img);
    showBoard(`<div class="graphe"><small>L'ÉCRAN DE L'ORDI · ${hhmm().replace(' h ', ':')}</small><img src="${urlCapture}" alt="" style="width:100%;border-radius:12px;display:block"></div>`, 'graphe-board');
    clearTimeout(effaceT); effaceT = setTimeout(cacheEcran, 60000);
    if (!question || !SECURITE.visionMaison()) return say("Voilà l'écran de l'ordi. La capture est aussi rangée dans Images, Captures.");
    face.set('think');
    try {
      const data = await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(img); });
      const j = await appel('/maison/vision', { image: data, question, camera: "l'écran de l'ordinateur" }, 160000);
      if (j && j.texte) return say(nettoie(j.texte));
    } catch (e) { /* plus bas */ } finally { face.set('idle'); }
    return say("Voilà l'écran de l'ordi.");
  }
  /* ---------- les fenêtres ---------- */
  async function liste() {
    let r; try { r = await pc({ action: 'fenetres' }); } catch (e) { return null; }
    return r.ok ? r.fenetres || [] : r.raison === 'extension absente' ? 'sans' : null;
  }
  const appliDe = f => (f.appli || f.classe || 'une fenêtre').replace(/^Google /, '');
  // la fenêtre dont on parle : par le nom de l'appli ou un mot du titre (« passe sur Chrome », « va sur TradingView »)
  function cherche(l, cible) {
    const mots = N(cible).split(' ').filter(w => w.length > 2 && !['fenetre', 'appli', 'application', 'page', 'onglet', 'sur', 'les', 'des'].includes(w));
    if (!mots.length) return [];
    const score = f => { const a = N(`${f.appli} ${f.classe}`), t = N(f.titre); return mots.reduce((s, w) => s + (a.split(' ').includes(w) ? 3 : a.includes(w) ? 2 : t.includes(w) ? 1 : 0), 0); };
    const best = Math.max(0, ...l.map(score));
    return best ? l.filter(f => score(f) === best) : [];
  }
  async function fenetre(quoi, cible) {
    const l = await liste();
    if (l === 'sans') return say(sansExtension);
    if (!l) return injoignable();
    if (quoi === 'liste') {
      if (!l.length) return say("Aucune fenêtre n'est ouverte sur l'ordi.");
      const apps = [...new Set(l.map(appliDe))];
      const devant = l.find(f => f.premierPlan);
      return say(`${l.length} fenêtre${l.length > 1 ? 's' : ''} : ${apps.join(', ')}.${devant ? ` Devant : ${appliDe(devant)}.` : ''}`);
    }
    if (quoi === 'reduistout') {
      let r; try { r = await pc({ action: 'fenetre', quoi: 'reduistout' }); } catch (e) { return injoignable(); }
      fx.ok(); return say(r.n ? 'Tout est réduit : le bureau est dégagé.' : 'Il n\'y avait rien à réduire.');
    }
    let f = null;
    if (cible) {
      const t = cherche(l, cible);
      if (!t.length) return say(`Je ne trouve pas de fenêtre « ${cible} ». Ouvertes : ${[...new Set(l.map(appliDe))].join(', ')}.`);
      f = t.find(x => !x.premierPlan && quoi === 'active') || t[0];
    } else f = l.find(x => x.premierPlan) || null;
    if (!f) return say("Aucune fenêtre n'est au premier plan.");
    if (quoi === 'ferme' && /^atlas\b/i.test(f.titre || '')) return say("Ça, c'est moi : je ne me ferme pas tout seul. Ferme-moi avec la croix si tu veux.");
    if (quoi === 'ferme' && cible && !(await askYesNo(`Je ferme ${appliDe(f)}${f.titre && f.titre !== f.appli ? ` (${f.titre.slice(0, 50)})` : ''} ?`))) return say("D'accord, je la laisse.");
    let r; try { r = await pc({ action: 'fenetre', quoi, id: f.id }); } catch (e) { return injoignable(); }
    if (!r.ok) return say("Cette fenêtre n'a pas voulu.");
    fx.ok();
    return say({ active: `Voilà ${appliDe(f)}.`, reduis: `${appliDe(f)} : réduite.`, agrandis: `${appliDe(f)} : en grand.`, ferme: `${appliDe(f)} : fermée.` }[quoi]);
  }

  /* ---------- ouvrir une appli ou un site ---------- */
  let applis = [];
  const charge = () => pc({ action: 'applis' }).then(r => { applis = (r && r.applis) || []; }).catch(() => {});
  setTimeout(() => { if (root()) charge(); }, 7000); setInterval(() => { if (root()) charge(); }, 10 * 60000);
  // les applis de GNOME ont souvent un nom anglais : ce qu'on dit en français
  const ALIAS = { calculatrice: 'calculator', calculette: 'calculator', fichiers: 'files', explorateur: 'files', parametres: 'settings', reglages: 'settings',
    'editeur de texte': 'text editor', 'bloc notes': 'text editor', horloge: 'clocks', horloges: 'clocks', 'visionneuse': 'image viewer', 'lecteur pdf': 'document viewer',
    'moniteur systeme': 'resources', ressources: 'resources', 'tableur': 'libreoffice 26 2 calc', calc: 'libreoffice 26 2 calc', 'traitement de texte': 'libreoffice 26 2 writer', word: 'libreoffice 26 2 writer', excel: 'libreoffice 26 2 calc', vlc: 'lecteur multimedia vlc', whatsapp: 'whatsie', drive: 'google drive', 'la rue du financement': 'la rue du financement', lrf: 'la rue du financement', topstep: 'topstepx', 'pro real time': 'prorealtime web', prorealtime: 'prorealtime web', 'feed sniffer': 'feedsniffer', fidsniffer: 'feedsniffer', 'feed sniper': 'feedsniffer', ibkr: 'trader workstation', tws: 'trader workstation', chicku: 'chicku espace de travail' };
  const SITES = { youtube: 'https://www.youtube.com', gmail: 'https://mail.google.com', 'mes mails': 'https://mail.google.com', google: 'https://www.google.fr', netflix: 'https://www.netflix.com', wikipedia: 'https://fr.wikipedia.org',
    amazon: 'https://www.amazon.fr', leboncoin: 'https://www.leboncoin.fr', 'google maps': 'https://maps.google.com', maps: 'https://maps.google.com', 'la meteo': 'https://meteofrance.com', meteo: 'https://meteofrance.com', twitter: 'https://x.com', x: 'https://x.com', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai', 'youtube music': 'https://music.youtube.com', deezer: 'https://www.deezer.com', spotify: 'https://open.spotify.com', 'google agenda': 'https://calendar.google.com', agenda: 'https://calendar.google.com', 'forex factory': 'https://www.forexfactory.com', investing: 'https://fr.investing.com' };
  function trouveAppli(cible) {
    let c = N(cible).replace(/^(l |la |le |les |mon |ma |mes |l appli |l application |le logiciel |le programme )+/, '').replace(/\b(sur l ordi|sur le pc|de l ordi|stp|s il te plait)\b/g, '').trim();
    if (!c) return null;
    c = ALIAS[c] || c;
    const nom = a => N(a.nom);
    return applis.find(a => nom(a) === c) || applis.find(a => nom(a).startsWith(c + ' ') || c.startsWith(nom(a) + ' ')) || (c.length >= 5 ? applis.find(a => nom(a).includes(c)) : null) || null;
  }
  function trouveSite(cible) {
    const c = N(cible).replace(/^(le site( de)? |la page( de)? |l |la |le |les |le site internet )+/, '').replace(/\b(sur l ordi|sur le pc|stp)\b/g, '').trim();
    if (SITES[c]) return { url: SITES[c], nom: cible.replace(/^(le site( de)? |la page( de)? )/i, '') };
    const dom = c.match(/^([a-z0-9-]+(?: [a-z0-9-]+)?) point (com|fr|org|net|io|ai|eu|be|ch|tv)$/);
    if (dom) return { url: `https://${dom[1].replace(/ /g, '')}.${dom[2]}`, nom: `${dom[1].replace(/ /g, '')}.${dom[2]}` };
    const d2 = String(cible).match(/\b([a-z0-9-]+\.(?:com|fr|org|net|io|ai|eu|be|ch|tv))\b/i);
    if (d2) return { url: `https://${d2[1].toLowerCase()}`, nom: d2[1].toLowerCase() };
    return null;
  }
  async function ouvre(a, site) {
    let r; try { r = await pc(a ? { action: 'lance', id: a.id } : { action: 'site', url: site.url }); } catch (e) { return injoignable(); }
    if (!r.ok) return say(`${a ? a.nom : site.nom} ne s'ouvre pas.`);
    fx.ok(); return say(`J'ouvre ${a ? a.nom.replace(/ /g, ' ') : site.nom}.`);
  }
  /* ---------- la musique : YouTube, et la radio ---------- */
  async function youtube(q) {
    face.set('think');
    let r; try { r = await pc({ action: 'youtube', q }); } catch (e) { r = null; } finally { face.set('idle'); }
    if (!r) return injoignable();
    if (!r.ok) return say(r.raison === 'rien trouvé' ? `Je ne trouve rien pour « ${q} » sur YouTube.` : 'YouTube ne répond pas.');
    fx.ok(); return say(r.titre ? `Je mets « ${r.titre.slice(0, 80)} », sur l'ordi.` : `Je mets ${q}, sur l'ordi.`);
  }
  // les noms des radios, et ce que l'oreille en fait parfois (« France AFO », « francs impôts », « Saint-Fo »)
  const RADIOS = [[/\b(france ?infos?|france (afo|impos|impots?|in fo|en fo|infaux|enfo|info)|francs? (impots?|infos?|afo)|saint fo|les infos|les informations|info en continu)\b/, 'franceinfo', 'France Info'], [/\b(france ?inter|france (enter|un terre|anter)|francs? inter)\b|^(mets |met |mais |allume |lance )?(la )?radio$/, 'franceinter', 'France Inter'], [/\b(fip|fipe|fib)\b/, 'fip', 'FIP'],
    [/\bfrance culture\b/, 'franceculture', 'France Culture'], [/\bfrance musique\b/, 'francemusique', 'France Musique'], [/\bmouv\b/, 'mouv', 'Mouv']];
  // toutes les autres radios : l'annuaire mondial Radio Browser (les françaises d'abord), avec les surnoms et ce que l'oreille en fait
  const SURNOMS = [[/\b(nrj|n r j|energie|enerji|haine air ji)\b/, 'NRJ'], [/\brtl ?2\b|\brtl deux\b/, 'RTL2'], [/\b(rtl|r t l|air t l)\b/, 'RTL'], [/\b(skyrock|sky rock|skai rock)\b/, 'Skyrock'],
    [/\b(fun radio|fan radio)\b/, 'Fun Radio'], [/\bnostalgie\b/, 'Nostalgie'], [/\b(rmc|r m c)\b/, 'RMC'], [/\b(europe 1|europe un|europe one)\b/, 'Europe 1'], [/\b(cherie fm|cheri fm|cherie)\b/, 'Chérie FM'],
    [/\b(rfm|r f m)\b/, 'RFM'], [/\b(virgin|virgine)( radio)?\b/, 'Virgin Radio'], [/\b(radio classique)\b/, 'Radio Classique'], [/\brire et chansons?\b/, 'Rire et Chansons'], [/\b(tsf jazz|tsf)\b/, 'TSF Jazz'],
    [/\b(radio nova|nova)\b/, 'Radio Nova'], [/\b(oui fm|ouifm|oui f m)\b/, 'OUI FM'], [/\bbfm( business)?\b/, 'BFM Business'], [/\bsud radio\b/, 'Sud Radio'], [/\b(radio fg)\b/, 'Radio FG'],
    [/\bjazz radio\b/, 'Jazz Radio'], [/\bm radio\b/, 'M Radio'], [/\b(radio latina|latina)\b/, 'Latina'], [/\bmfm\b/, 'MFM Radio'], [/\bvoltage\b/, 'Voltage'], [/\b(radio scoop)\b/, 'Radio Scoop'],
    [/\b(radio contact|contact fm)\b/, 'Radio Contact'],
    // Lille et le Nord
    [/\b(ici nord|france bleu nord|france bleu lille|ici lille)\b/, 'ICI NORD'], [/\b(mona fm|monna fm|mona f m|radio mona)\b/, 'Mona FM'], [/\b(radio campus( lille)?)\b/, 'Radio Campus Lille'],
    [/\b(rcf( nord)?|r c f)\b/, 'RCF Nord de France'], [/\b(radio pfm|pfm|p f m)\b/, 'Radio PFM'], [/\b(galaxie( radio)?)\b/, 'Galaxie Radio'], [/\b(metropole fm)\b/, 'Métropole FM'],
    [/\b(radio boomerang|boomerang)\b/, 'Radio Boomerang'], [/\b(radio uylenspiegel|uylenspiegel)\b/, 'Radio Uylenspiegel'], [/\b(planete fm)\b/, 'Planète FM'], [/\b(delta fm)\b/, 'Delta FM Dunkerque'],
    [/\b(radio club)\b/, 'Radio Club'], [/\b(chic radio)\b/, 'CHIC RADIO HITS'], [/\b(metropolys|metropolis|metro polis|metropoli|metropolice)\b/, 'Metropolys Lille'], [/\b(nrj lille)\b/, 'NRJ Lille'], [/\b(cherie fm lille)\b/, 'Chérie FM Lille'], [/\b(radio meuh)\b/, 'Radio Meuh'], [/\b(radio swiss jazz)\b/, 'Radio Swiss Jazz'], [/\b(bbc radio ?1)\b/, 'BBC Radio 1']];
  const MIROIRS = ['de1', 'fi1', 'nl1', 'at1'];
  const nomRadio = n => { const l = SURNOMS.filter(([re]) => re.test(n)); const x = l.sort((a, b) => b[1].length - a[1].length)[0]; return x ? x[1] : ''; }; // le plus précis : « NRJ Lille » plutôt que « NRJ »
  async function chercheRadio(q) {
    const cle = N(q), cache = (S.radiosTrouvees = S.radiosTrouvees || {});
    if (cache[cle] && Date.now() - cache[cle].at < 7 * 86400000) return cache[cle];
    const score = x => {
      const nx = N(x.name); let v = 0;
      if (nx === cle) v += 100; else if (new RegExp(`^${cle}( (fm|radio|france|officiel|officielle|live|direct|hd|hq|\\d+))*$`).test(nx)) v += 80; else if (nx.startsWith(`${cle} `)) v += 40; else if (nx.includes(cle)) v += 20;
      if (x.countrycode === 'FR') v += 30;
      if (/^https:/.test(x.url_resolved || '')) v += 10;
      v += Math.min(20, (x.votes || 0) / 500);
      if (/\b(hits|klassics?|80|90|2000|rap|rnb|dance|love|kids|christmas|noel|urban|electro|chill|lounge|old school|classics?)\b/.test(nx) && !/\b(hits|classique|jazz)\b/.test(cle)) v -= 25;
      return v;
    };
    for (const fr of [true, false]) {
      for (const m of MIROIRS) {
        let l; try {
          const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
          l = await (await fetch(`https://${m}.api.radio-browser.info/json/stations/search?name=${encodeURIComponent(q)}${fr ? '&countrycode=FR' : ''}&hidebroken=true&order=votes&reverse=true&limit=60`, { signal: ctl.signal })).json();
          clearTimeout(tm);
        } catch (e) { continue; } // un miroir en panne : le suivant
        const best = (l || []).filter(x => x.url_resolved).sort((a, b) => score(b) - score(a))[0];
        if (best && score(best) >= 40) { const r = { nom: best.name.trim(), url: best.url_resolved, id: best.stationuuid, at: Date.now() }; cache[cle] = r; save(); return r; }
        break; // ce miroir a répondu : on passe au monde entier (ou on abandonne)
      }
    }
    return null;
  }
  async function radioLibre(q, surPC) {
    face.set('think');
    const r = await chercheRadio(q);
    if (!r) return say(`Je ne trouve pas la radio « ${q} ». Dis-moi son nom exact, par exemple « mets Skyrock ».`);
    if (surPC || !ici()) { // sur l'ordinateur (ou demandée depuis le téléphone « sur le PC ») : ses haut-parleurs la jouent, même page fermée
      if (lecteur && surPC) { noteRadio("la musique demandée sur l’ordinateur"); radioVoulue = null; lecteur.pause(); lecteur = null; majBouton(); }
      let x; try { x = await pc({ action: 'radio', id: r.id, nom: r.nom }); } catch (e) { return injoignable(); }
      if (!x.ok) return say(`${r.nom} ne passe pas.`);
      radioPC = true; fx.ok(); return say(`${r.nom}, sur l'ordi.`);
    }
    if (/^https:/.test(r.url)) return radioJoue(r.url, r.nom);
    const r0 = typeof VOIXMAISON !== 'undefined' ? VOIXMAISON.root() : '';
    if (!r0) return say(`${r.nom} ne passe que par l'ordinateur de la maison, et il ne répond pas.`);
    return radioJoue(`${r0}/maison/radio/flux?id=${r.id}`, r.nom); // un flux « http » : relayé par l'ordinateur
  }
  const nomDans = n => n.replace(/^(et )?(mets|met|mais|allume|lance|joue|ecoute|ecouter|branche|passe|fais moi ecouter|je veux ecouter|on ecoute|tu peux mettre|peux tu mettre)( moi)?\b/, '')
    .replace(/\b(s il te plait|stp|sur (la )?tablette|sur (le )?telephone|sur (le )?pc|sur l ordi(nateur)?|dans le bureau|ici|maintenant|s il vous plait)\b/g, '').replace(/\b(la|une|de la|sur la)? ?(station de )?radio\b/g, '').replace(/\s+/g, ' ').trim();
  async function radio(cle, nom, surPC) {
    if (ici() && !surPC) return radioIci(cle, nom); // ici : la tablette (et sa sono), le téléphone — sauf « sur le PC »
    if (lecteur && surPC) { noteRadio("la musique demandée sur l’ordinateur"); radioVoulue = null; lecteur.pause(); lecteur = null; majBouton(); }
    let r; try { r = await pc({ action: 'radio', cle }); } catch (e) { return injoignable(); }
    if (!r.ok) return say(`${nom} ne passe pas.`);
    radioPC = true; // la radio de l'ordi : il ne prend pas ses voix pour des ordres
    fx.ok(); return say(`${nom}, sur l'ordi.`);
  }
  async function radioStop(surPC) {
    if (lecteur && !surPC) { radioVoulue = null; const l = lecteur; lecteur = null; l.pause(); majBouton(); fx.ok(); return say(`${lecteurNom} : arrêtée.`); }
    radioPC = false;
    let r; try { r = await pc({ action: 'radio_stop' }); } catch (e) { return injoignable(); }
    return say(r.nom ? `${r.nom} : arrêtée.` : "Il n'y avait pas de radio.");
  }
  /* ---------- Gmail (lecture seule) ---------- */
  let derniersMails = [];
  const quandMail = d => { const t = Date.parse(d); if (!t) return ''; const j = new Date(t), auj = new Date(); return j.toDateString() === auj.toDateString() ? `à ${j.getHours()} h ${String(j.getMinutes()).padStart(2, '0')}` : `le ${j.getDate()}/${j.getMonth() + 1}`; };
  async function mails(o) {
    face.set('think');
    let r; try { r = await pc(Object.assign({ action: 'mails' }, o)); } catch (e) { r = null; } finally { face.set('idle'); }
    if (!r) return injoignable();
    if (!r.ok) return say(r.raison === 'pas relié' ? "Gmail n'est pas encore relié. Sur l'ordi, lance le script de connexion à Gmail : je ne fais que lire, rien d'autre." : `${r.raison}.`);
    if (r.mail) {
      const m = r.mail;
      return say(`Mail de ${m.de}, « ${m.sujet} ». ${m.texte ? m.texte.slice(0, 450) + (m.texte.length > 450 ? '… La suite est dans Gmail.' : '') : '(sans texte)'}`);
    }
    derniersMails = r.mails || [];
    if (!r.total) return say(o.de ? `Aucun mail${o.quoi === 'nonlus' ? ' non lu' : ''} de ${o.de}.` : `Aucun nouveau mail${o.compte === 'pro' ? ' dans ta boîte pro' : o.compte === 'perso' ? ' dans ta boîte perso' : ''} depuis hier.`);
    const l = derniersMails.slice(0, 3).map((m, i) => `${i ? '' : ''}${m.de}, ${quandMail(m.date)} : « ${m.sujet.slice(0, 70)} »`).join('. ');
    return say(`${r.total} ${o.quoi === 'nonlus' ? `mail${r.total > 1 ? 's' : ''} non lu${r.total > 1 ? 's' : ''}` : `mail${r.total > 1 ? 's' : ''}`}${o.de ? ` de ${o.de}` : ' depuis hier'}. ${l}.${r.total > 1 ? ' Dis « lis le premier » ou « lis le deuxième ».' : ' Dis « lis-le » pour l\'entendre.'}`);
  }
  // le tri : « qu'est-ce qu'il y a d'important dans mes mails ? » (le cerveau de la maison, sur l'ordi ; refait toutes les 20 minutes)
  async function importants(frais) {
    face.set('think');
    let r; try { r = await appel('/maison/pc', { action: 'mails_importants', frais }, 120000); } catch (e) { r = null; } finally { face.set('idle'); }
    if (!r) return injoignable();
    if (!r.ok) return say(r.raison === 'pas relié' ? "Gmail n'est pas encore relié." : `${r.raison}.`);
    const l = r.importants || [];
    derniersMails = l.map(x => ({ id: x.id, de: x.de, sujet: x.sujet, date: x.date }));
    if (!r.tous) return say('Aucun nouveau mail depuis hier.');
    if (!l.length) return say(`${r.tous} nouveau${r.tous > 1 ? 'x' : ''} mail${r.tous > 1 ? 's' : ''}, mais rien d'important : de la pub et des notifications.`);
    if (typeof SCIFI !== 'undefined') SCIFI.hud('Mails importants', l.slice(0, 8).map(x => [x.de.slice(0, 22), x.resume.slice(0, 70), 'attente']), []);
    return say(`Sur ${r.tous} nouveaux mails, ${l.length} compte${l.length > 1 ? 'nt' : ''}. ${l.slice(0, 5).map((x, i) => `${i ? '' : ''}${x.de} : ${x.resume.replace(/\.$/, '')}`).join('. ')}. Le reste, c'est de la pub et des notifications.${l.length ? ' Dis « lis le premier » pour l\'entendre en entier.' : ''}`);
  }
  /* ---------- le secrétaire : il rédige ta réponse dans ton style, te la lit et l'affiche ----------
     Rien n'est rangé sans ton « oui » (et tu peux dire quoi changer) ; il ne range qu'un BROUILLON : c'est toi qui l'envoies depuis Gmail. */
  const tableauBrouillon = r => showBoard(`<div style="width:min(92vw,760px);text-align:left;font-family:system-ui,sans-serif"><small style="letter-spacing:.3em;color:#7dd3fc">BROUILLON · BOÎTE ${r.compte === 'pro' ? 'PRO' : 'PERSO'} · PAS ENCORE RANGÉ</small>
    <div style="margin:10px 0 8px;color:#cbd5e1;font-size:15px">À : ${esc(r.a)}${r.sans_reponse ? ' <b style="color:#fca5a5">(adresse sans réponse)</b>' : ''}<br>Objet : ${esc(r.sujet)}</div>
    <div style="white-space:pre-wrap;background:rgba(255,255,255,.06);padding:16px 18px;border-radius:12px;line-height:1.55;font-size:17px;color:#f1f5f9">${esc(r.corps)}</div></div>`);
  async function secretaire(qui, consigne, compte, o = {}) {
    face.set('think'); if (o.annonce !== false) await say(pick(['Je rédige la réponse.', 'Je prépare ta réponse.']));
    const redige = c => appel('/maison/pc', { action: 'brouillon', qui, consigne: c, compte, essai: true, sujet_nouveau: o.sujet_nouveau || '' }, 200000).catch(() => null);
    let r = await redige(consigne); face.set('idle');
    if (!r) return injoignable();
    if (!r.ok) return say(r.raison === 'mail introuvable' ? `Je ne trouve pas de mail récent de « ${qui} », ni dans ta boîte pro ni dans la perso.` : r.raison === 'pas relié' ? "Ta boîte mail n'est pas reliée." : `Je n'ai pas pu rédiger la réponse : ${r.raison}.`);
    for (let tour = 0; tour < 4; tour++) {
      tableauBrouillon(r);
      if (r.sans_reponse && tour === 0) await say("Attention : ce mail vient d'une adresse qui n'accepte pas les réponses. Il vaudra mieux écrire directement à la bonne personne.");
      await say(`Voici ${r.nouveau ? 'ton mail' : 'ta réponse'} à ${r.a.replace(/<.*>/, '').trim()} : ${r.corps}`);
      let brut = await ask('Je la range dans tes brouillons ? Dis oui, non, ou ce que je dois changer.', { wait: 15000 });
      if (!N(brut)) brut = await ask('Oui, non, ou une modification ?', { wait: 12000 });
      const a = N(brut);
      if (!a) { hideBoard(); return say('Je ne garde rien. Redemande-moi quand tu veux.'); }
      if (isYes(a) && a.split(' ').length <= 5) {
        face.set('think');
        const ok = await appel('/maison/pc', { action: 'brouillon', qui, msgid: r.msgid, corps: r.corps, compte: r.compte, sujet_nouveau: o.sujet_nouveau || '' }, 60000).catch(() => null);
        face.set('idle');
        if (!ok || !ok.ok) return say("Je n'ai pas réussi à le ranger dans tes brouillons. Le texte reste affiché.");
        fx.ok();
        return say(`C'est dans tes brouillons ${r.compte === 'pro' ? 'pro' : 'perso'}, ${r.nouveau ? `avec l'objet « ${r.sujet} »` : 'en réponse au bon mail'}. Relis-le et envoie-le depuis Gmail quand tu veux : moi, je n'envoie jamais rien.`);
      }
      if (isNo(a) && a.split(' ').length <= 4) { hideBoard(); return say("D'accord, je ne garde rien."); }
      // une modification : il réécrit à partir de la consigne et de ta correction
      face.set('think'); await say(pick(['Je corrige.', "D'accord, je reprends."]));
      consigne = `${consigne}\nVersion précédente : « ${r.corps.slice(0, 600)} »\nCorrection demandée : ${String(brut).trim()}`;
      const r2 = await redige(consigne); face.set('idle');
      if (!r2 || !r2.ok) { hideBoard(); return say("Je n'arrive pas à la réécrire. Redemande-moi dans un instant."); }
      r = r2;
    }
    hideBoard(); return say('On a fait plusieurs essais : je ne garde rien pour l\'instant. Redemande-moi avec ta consigne complète.');
  }
  // le majordome d'agenda : trois créneaux libres (le relais évite tout ce qui est dans tes agendas, le trading, la gym), puis le mail de proposition (le secrétaire)
  const sansEmoji = x => String(x || '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]/gu, '').replace(/\s*\(pro\)\s*$/, '').replace(/\s+/g, ' ').trim();
  const listeFr = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}` : l[0] || '');
  const dureeTxt = m => ({ 30: '30 minutes', 45: '45 minutes', 60: 'une heure', 90: 'une heure et demie', 120: 'deux heures' }[m] || (m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`));
  async function majordome(qui, quand, duree, sujet) {
    face.set('think');
    let r; try { r = await appel(`/maison/creneaux?quand=${encodeURIComponent(quand)}&duree=${duree}&qui=${encodeURIComponent(qui)}`, null, 15000); } catch (e) { r = null; } finally { face.set('idle'); }
    if (!r) return injoignable();
    const c = r.creneaux || [], d = dureeTxt(r.duree || duree);
    if (!c.length) return say(`Je ne trouve aucun créneau libre ${/^une /.test(d) ? `d'${d}` : `de ${d}`} ${quand || 'dans les prochains jours'}${(r.pris || []).length ? ` : c'est pris par ${listeFr(r.pris.map(sansEmoji))}` : ''}. Dis par exemple « la semaine prochaine ».`);
    const textes = c.map(x => x.texte), com = (r.communs || [])[0];
    if (typeof SCIFI !== 'undefined') SCIFI.hud(`Créneaux avec ${qui}`, textes.map(x => [x.split(' à ')[0], `à ${x.split(' à ')[1] || ''}`, 'ok']), []);
    await say(`Dans tes agendas, je vois ${c.length > 1 ? `${c.length} créneaux libres` : 'un créneau libre'} ${/^une /.test(d) ? `d'${d}` : `de ${d}`}, en dehors de tes séances de trading : ${listeFr(textes)}.${com ? ` Au passage, tu vois déjà ${qui} ${com.texte}, à la ${sansEmoji(com.titre).replace(/\s*\(.*\)\s*$/, '')}.` : ''} Je prépare le mail.`);
    const consigne = `Propose-lui un rendez-vous ${/^une /.test(d) ? `d'${d}` : `de ${d}`}${sujet ? ` pour parler de ${sujet}` : ''}. Donne-lui ces créneaux au choix : ${textes.join(' ; ')}. Demande-lui lequel lui convient, ou de proposer autre chose si aucun ne va.`;
    return secretaire(qui, consigne, '', { sujet_nouveau: `Proposition de rendez-vous${sujet ? ` : ${sujet}` : ''}`, annonce: false });
  }
  // le point de la semaine pro : le résumé et ce que tu dois faire
  async function semainePro() {
    face.set('think'); await say('Je lis ta semaine pro.');
    let r; try { r = await appel('/maison/pc', { action: 'semaine_pro' }, 240000); } catch (e) { r = null; } finally { face.set('idle'); }
    if (!r) return injoignable();
    if (!r.ok) return say(r.raison === 'pas relié' ? "Ta boîte pro n'est pas reliée." : `${r.raison}.`);
    if (!r.n) return say('Aucun mail dans ta boîte pro cette semaine, hors publicité.');
    const af = r.a_faire || [];
    showBoard(`<div style="width:min(92vw,760px);text-align:left;font-family:system-ui,sans-serif"><small style="letter-spacing:.3em;color:#7dd3fc">TA SEMAINE PRO · ${r.n} MAILS</small><p style="font-size:17px;line-height:1.55;color:#f1f5f9">${esc(r.resume)}</p>${af.length ? `<small style="letter-spacing:.3em;color:#fcd34d">À FAIRE</small><ol style="font-size:16px;line-height:1.6;color:#e2e8f0;padding-left:22px">${af.map(x => `<li>${esc(x.quoi)}${x.qui ? ` <span style="color:#94a3b8">— ${esc(x.qui)}</span>` : ''}${x.quand ? ` <b style="color:#fcd34d">${esc(x.quand)}</b>` : ''}</li>`).join('')}</ol>` : ''}</div>`);
    return say(`${r.resume} ${af.length ? `À faire : ${af.slice(0, 5).map(x => `${x.quoi.replace(/\.$/, '')}${x.quand ? `, ${x.quand}` : ''}`).join(' ; ')}.${af.length > 5 ? ` Et ${af.length - 5} autre${af.length > 6 ? 's' : ''}, à l'écran.` : ''} Dis « réponds au mail de… que… » et je te prépare la réponse.` : 'Rien de particulier à faire.'}`);
  }
  const RANG = { premier: 0, '1er': 0, un: 0, dernier: 0, deuxieme: 1, second: 1, deux: 1, troisieme: 2, trois: 2 };

  /* ---------- ce qu'on lui dit ---------- */
  const PEU = /\b(un peu|legerement|un poil|un chouia)\b/, BCP = /\b(beaucoup|a fond|fort)\b/;
  // la salle de contrôle : les 4 écrans de l'ordinateur en plein écran (le jumeau, les caméras, les marchés et l'agenda, le journal)
  async function salle(on) {
    const r0 = String(VOIXMAISON.root() || '').replace(/\/+$/, ''); // l'adresse sécurisée ; sinon (sur l'ordinateur lui-même), il la retrouve par Tailscale
    let r; try { r = await pc(on ? { action: 'salle', adresse: /^https:\/\//.test(r0) ? r0 : '', v: window.ATLAS_VERSION || '' } : { action: 'salle_fin' }); } catch (e) { return injoignable(); }
    if (!on) { fx.ok(); return say('Salle de contrôle fermée. Ton bureau est revenu.'); }
    if (!r.ok) return say(r.raison === 'écrans introuvables' ? "Je ne trouve pas les écrans de l'ordinateur." : "La salle de contrôle ne s'ouvre pas.");
    try { VISIO.sfx('demarrage'); } catch (e) { /* pas de son */ }
    fx.ok();
    return say(`Salle de contrôle activée sur ${r.ecrans} écran${r.ecrans > 1 ? 's' : ''} : le jumeau de la maison, les caméras, les marchés avec l'agenda, et le journal en direct. Dis « fin de la salle de contrôle » pour retrouver ton bureau.`);
  }
  function route(t, n) {
    const ordi = /\b(ordi|ordinateur|pc)\b/.test(n);
    if (/\bsalle de (controle|commande|commandement)\b|\bmode (salle de controle|centre de commandement|qg)\b/.test(n)) return () => salle(!/\b(fin|ferme|quitte|sors|arrete|coupe|enleve|eteins)\b/.test(n));
    // le secrétaire : « réponds au mail d'Euratechnologies que je suis d'accord pour jeudi », « réponds-lui que… » (le dernier mail lu)
    const t2 = String(t).replace(/[’]/g, "'").replace(/^\s*atlas[\s,]*/i, '');
    const pr = typeof LIEN !== 'undefined' && LIEN.prenom() ? N(LIEN.prenom()) : '';
    const rp = t2.match(/^(?:r[ée]ponds?|pr[ée]pare (?:une |la )?r[ée]ponse|r[ée]dige (?:une |la )?r[ée]ponse|[ée]cris (?:une |la )?r[ée]ponse)\s+(?:au\s+(?:dernier\s+)?(?:mail|message|e-?mail|courriel)\s+|à\s+l'(?:e-?mail|email)\s+|à\s+)(?:de\s+|d'\s*|du\s+|des\s+)?(.+?)\s*[,:]?\s+(?:que|pour (?:lui |leur )?dire que|en (?:lui |leur )?disant que|:)\s+(.+)$/i);
    if (rp && !new RegExp(`\\b(mon fils|le petit|shadow${pr ? `|${pr}` : ''})\\b`).test(N(rp[1]))) return () => secretaire(rp[1].replace(/^(l'|la |le |les )/i, '').trim(), rp[2].trim(), '');
    // le majordome : « trouve un créneau avec Tristan la semaine prochaine », « cale-moi un rendez-vous d'une demi-heure avec Paul jeudi pour le devis »
    const mj = t2.match(/\b(?:trouve|cherche|propose|organise|cale|planifie|fixe)(?:[- ]moi)?\s+(?:un |une |le |la )?(?:cr[ée]neau|rendez-vous|rdv|r[ée]union|moment|date|visio|call)\b(.*)$/i);
    if (mj && /\bavec\b/i.test(mj[1])) {
      const reste = mj[1], FIN = String.raw`(?=\s+(?:la semaine|semaine|cette semaine|demain|apr[èe]s-demain|lundi|mardi|mercredi|jeudi|vendredi|pour|sur|concernant|à propos|d'une|d'un|de \d+|en visio)\b|[,.?!]|$)`;
      const qui = (reste.match(new RegExp(String.raw`\bavec\s+(.+?)` + FIN, 'i')) || [])[1];
      const quand = (reste.match(/\b(la semaine prochaine|semaine prochaine|cette semaine|apr[èe]s-demain|demain|lundi|mardi|mercredi|jeudi|vendredi)\b/i) || [])[1] || '';
      const nr = N(reste); let duree = 60;
      if (/\bdemi heure\b/.test(nr)) duree = 30; else if (/\bheure et demie\b/.test(nr)) duree = 90; else if (/\bdeux heures\b/.test(nr)) duree = 120;
      else { const mm = nr.match(/\b(\d{2,3}) ?(?:min|minutes)\b/), hh = nr.match(/\b(\d) ?h(?:eures?)?\b/); if (mm) duree = +mm[1]; else if (hh) duree = 60 * +hh[1]; }
      const sujet = (reste.match(new RegExp(String.raw`\b(?:pour (?:parler d[eu']\s*)?|sur |concernant |à propos d[eu']\s*)(?!la semaine|cette semaine|demain)(.+?)` + FIN.replace('|pour|sur|concernant|à propos', ''), 'i')) || [])[1] || '';
      if (qui) return () => majordome(qui.replace(/^(l'|la |le |les |monsieur |madame )/i, '').trim(), quand, duree, sujet.trim());
    }
    const rl = t2.match(/^(?:r[ée]ponds?-(?:lui|leur|y)|r[ée]ponds? à ce (?:mail|message))\s+(?:que|pour (?:lui |leur )?dire que|:)\s+(.+)$/i);
    if (rl && derniersMails.length) { const d0 = derniersMails[0]; return () => secretaire(String(d0.de || '').replace(/\s*\(boîte pro\)\s*$/, ''), rl[1].trim(), /^pro:/.test(d0.id) ? 'pro' : 'perso'); }
    if (/\b(resume|resumes|recap|recapitulatif|point)\b.*\b(mails?|e mails?|courriels?|boite)\b.*\b(pro|travail|professionnel|professionnelle|boulot)\b|\b(mails?|boite) pro de la semaine\b|\bma semaine pro\b/.test(n)) return semainePro;
    // Gmail (lecture seule)
    if (/\b(mails?|e mails?|emails?|courriels?|boite mail)\b/.test(n) && /\b(important|importants|importantes|qui compte|trie|tri|urgent|urgents|a faire|ce qui compte)\b/.test(n)) return () => importants(/\b(maintenant|a jour|refais|relance)\b/.test(n));
    if (/\b(mails?|e mails?|emails?|courriels?|gmail|boite mail|boite de reception)\b/.test(n) && !/^(ouvre|lance|affiche)\b/.test(n)) {
      const de = (String(t).match(/\b(?:mails?|e-?mails?|courriels?)\s+(?:de|d['’]|du|venant de)\s+(.+?)[?.!]*\s*$/i) || [])[1];
      const rang = n.match(/\b(premier|1er|dernier|deuxieme|second|troisieme)\b/);
      if (/\b(lis|lire|relis|ouvre|c est quoi|que dit|qu est ce que dit)\b/.test(n) && (rang || /\b(le dernier|ce mail|le mail)\b/.test(n)) && !de) {
        return async () => { if (!derniersMails.length) { await mails({ quoi: /\bnon lus?\b|\bnouveaux?\b/.test(n) ? 'nonlus' : 'tous', n: 3 }); if (!derniersMails.length) return; }
          const m = derniersMails[rang ? RANG[rang[1]] : 0]; return m ? mails({ id: m.id }) : say("Je n'ai pas ce mail-là."); };
      }
      if (de && /\b(lis|lire)\b/.test(n)) return async () => { await mails({ quoi: 'tous', de: de.trim(), n: 1 }); if (derniersMails[0]) return mails({ id: derniersMails[0].id }); };
      // « mes mails pro » / « du travail » : la boîte professionnelle seulement ; « perso » : la boîte personnelle
      const compte = /\b(pro|professionnels?|professionnelle|du travail|du boulot|boulot|entreprise)\b/.test(n) ? 'pro' : /\b(perso|personnels?|personnelle|prive)\b/.test(n) ? 'perso' : '';
      return () => mails({ quoi: /\b(tous|derniers|recus aujourd hui|recents?)\b/.test(n) && !/\bnon lus?\b/.test(n) ? 'tous' : 'nonlus', de: de ? de.trim().replace(/\s+(pro|perso|professionnels?)$/i, '') : '', n: 5, compte });
    }
    if (/^(lis le|lis la|lis-le|lis le moi|lis moi le|lis moi la)\b|^(lis le|lis)\s+(premier|deuxieme|troisieme|dernier)$/.test(n) && derniersMails.length) {
      const rang = n.match(/\b(premier|1er|dernier|deuxieme|second|troisieme)\b/);
      return () => mails({ id: derniersMails[rang ? RANG[rang[1]] : 0].id });
    }
    // la radio (« … sur le PC » depuis le téléphone ou la tablette : ce sont les haut-parleurs de l'ordinateur qui la jouent)
    const surPC = /\b(sur (le )?pc|sur l ordi(nateur)?|dans le bureau|sur les enceintes de l ordi)\b/.test(n);
    if (/\b(arrete|coupe|eteins|stop) (la radio|france ?info|france inter|fip|les infos)\b/.test(n)) return () => radioStop(surPC);
    if (/^(mets|met|allume|lance|joue|fais moi ecouter|branche|ecoute|je veux ecouter|on ecoute)\b/.test(n)) {
      const ra = RADIOS.find(([re]) => re.test(n));
      if (ra) return () => radio(ra[1], ra[2], surPC);
      const sn = nomRadio(n); // NRJ, RTL, Skyrock… (même sans le mot « radio »)
      if (sn) return () => radioLibre(sn, surPC);
    }
    if (/\b(arrete|coupe|eteins|stop)\b/.test(n) && nomRadio(n) && n.split(' ').length <= 5) return () => radioStop(surPC);
    if (/\bradios? (de|a|du|sur) (lille|la region|du nord|locales?)\b|\bradios? locales?\b/.test(n) && !/^(mets|met|allume|lance|joue)\b/.test(n)) return () => say("Les radios de Lille et du Nord : Ici Nord, l'ancien France Bleu Nord, Mona FM, Radio Campus Lille, RCF Nord de France, Radio PFM, Galaxie, Radio Contact, Métropole FM et Radio Boomerang. Et aussi NRJ Lille et Chérie FM Lille. Dis par exemple « mets Mona FM ».");
    if (/^(mets|met|allume|lance|joue) (une |la )?radio (de lille|du nord|locale)$/.test(n)) return () => radioLibre('ICI NORD');
    if (/\b(quelles?|lesquelles|tu connais|liste|toutes les)\b.*\bradios\b|\bradios (tu connais|disponibles|que tu (as|connais))\b/.test(n)) return () => say("Je trouve presque toutes les radios : Radio France bien sûr, mais aussi NRJ, RTL, Skyrock, Nostalgie, RMC, Europe 1, Chérie FM, Radio Nova, TSF Jazz, Radio Classique, et les radios locales. Dis simplement « mets » et son nom.");
    // « la radio France Info », « mais la radio… » (le « mets » mal entendu) : le mot radio, ou une station, suffit
    if (/\bradio\b/.test(n) && !/\b(arrete|coupe|eteins|stop|c est quoi|quelle radio|pourquoi|comment)\b/.test(n) && n.split(' ').length <= 9) {
      const ra = RADIOS.find(([re]) => re.test(n));
      if (ra) return () => radio(ra[1], ra[2], surPC);
      const q = nomRadio(n) || nomDans(n);
      if (!q) return () => radio(RADIOS[1][1], RADIOS[1][2], surPC); // « mets la radio » tout court : France Inter
      if (/\b(quelles?|lesquelles|tu connais|liste)\b/.test(n)) return () => say("Je trouve presque toutes les radios du monde : Radio France, mais aussi NRJ, RTL, Skyrock, Nostalgie, RMC, Europe 1, Chérie FM, Radio Nova, TSF Jazz, Radio Classique… Dis simplement « mets » et son nom.");
      return () => radioLibre(q, surPC);
    }
    // la musique par YouTube : « mets du Daft Punk », « joue Bohemian Rhapsody », « mets la chanson X », « mets X sur YouTube »
    const yt = String(t).match(/^\s*(?:mets|met|joue|lance|fais[- ]moi écouter|fais moi ecouter|passe)\s+(?:moi\s+)?(?:(?:de la |la |une )?(?:musique|chanson|vidéo|video)\s+(?:de\s+|d['’]\s*)?|du\s+|de la\s+|des\s+|de\s+l['’])?(.+?)\s*(?:sur youtube|sur l['’]ordi(?:nateur)?)?[.!?]*\s*$/i);
    if (yt && (/\b(sur youtube|musique|chanson|video|joue|fais moi ecouter)\b/.test(n) || /^(mets|met) (du|des|de la|de l) /.test(n))
        && !/\b(lumiere|lampe|ambiance|salon|cuisine|chambre|escalier|lingerie|son|volume|ecran|alarme|camera|veilleuse|chauffage|minuteur|rappel|pause|lecture|fenetre)\b/.test(N(yt[1]))) {
      let q = yt[1].trim();
      // « de la musique romantique », « une musique pour dormir », « du jazz » : une ambiance ou un genre → une longue playlist variée
      const genre = /^(?:de la |une |la )?(?:musique|chanson)s?\s+(?!de\b|d['’])(.+)$/i.exec(String(t).replace(/^\s*\S+\s+(moi\s+)?/i, '').replace(/\s*(sur youtube|sur l['’]ordi(nateur)?)\s*[.!?]*$/i, '').trim());
      if (genre) q = `musique ${genre[1]} playlist`;
      else if (/^(jazz|rock|rap|reggae|classique|lofi|lo fi|lounge|blues|soul|funk|disco|techno|house|electro|pop|variete francaise|chansons francaises|piano|zen|relaxante?|romantique|annees? \d0|80s|90s)$/i.test(N(q))) q = `${q} playlist`;
      if (/^(de la )?musique$|^une chanson$/i.test(q) || !q) return async () => { const a = await ask('Quelle musique ?'); return a ? youtube(a) : say("D'accord, pas de musique."); };
      return () => youtube(q);
    }
    // ouvrir une appli ou un site
    const ov = String(t).match(/^\s*(?:ouvre|lance|démarre|demarre|affiche|ouvrir)\s+(.+?)[.!?]*\s*$/i);
    if (ov) {
      const a = trouveAppli(ov[1]); if (a) return () => ouvre(a);
      const si = trouveSite(ov[1]); if (si) return () => ouvre(null, si);
    }
    // le son
    if (/\b(son|volume)\b/.test(n) && !/\b(lumiere|lampe|camera|alarme|shadow)\b/.test(n)) {
      const pc100 = String(t).match(/(\d{1,3})\s*(?:%|pour\s?cents?)/i) || n.match(/\b(?:son|volume)\b.*\ba (\d{1,3})\b/);
      if (pc100) return () => son({ niveau: +pc100[1] });
      if (/\b(coupe|couper|enleve|mute|muet|eteins)\b/.test(n)) return () => son({ muet: true });
      if (/\b(remets|rallume|reactive|remet)\b/.test(n)) return () => son({ muet: false });
      if (/\b(monte|augmente|plus fort|hausse|plus de son)\b/.test(n)) return () => son({ delta: PEU.test(n) ? 5 : /\b(beaucoup|a fond)\b/.test(n) ? 25 : 10 });
      if (/\b(baisse|diminue|moins fort|moins de son|trop fort)\b/.test(n)) return () => son({ delta: PEU.test(n) ? -5 : /\bbeaucoup\b/.test(n) ? -25 : -10 });
      if (/\b(au max|au maximum|a fond)\b/.test(n)) return () => son({ niveau: 100 });
      if (/\b(combien|quel|niveau|a combien)\b/.test(n)) return () => son({});
    }
    if (/^(mets |met )?(le )?(muet|mode muet)$|^silence sur l ordi/.test(n)) return () => son({ muet: true });
    // la musique
    if (/^(mets |met |fais )?(pause|stop)( la musique| la video| le son| s il te plait)?$|\b(mets|met) (la musique|la video|youtube|spotify) en pause\b|\barrete la (musique|video)\b/.test(n)) return () => musique('pause');
    if (/^(reprends|relance|continue|remets)( la musique| la video| la lecture| s il te plait)?$|^(mets |met )?(lecture|play)$|\b(remets|relance) (la musique|la video)\b/.test(n)) return () => musique('lecture');
    if (/\b(chanson|musique|morceau|video|titre|piste) (suivante?|d apres)\b|^(suivant|suivante|next)$|\bpasse (a la )?(chanson|musique|video) suivante\b/.test(n)) return () => musique('suivant');
    if (/\b(chanson|musique|morceau|video|titre|piste) (precedente?|d avant)\b|^(precedent|precedente)$|\b(reviens|retourne) (a la )?(chanson|musique|video) (precedente|d avant)\b/.test(n)) return () => musique('precedent');
    if (/\b(qu est ce qui (joue|passe)|c est quoi (cette|la) (chanson|musique|video)|quelle est (cette|la) (chanson|musique)|c est qui qui chante)\b/.test(n)) return () => musique('quoi');
    // l'écran, la session
    if (/\b(verrouille|bloque)\b/.test(n) && (ordi || /\b(ecran|session)\b/.test(n))) return () => simple('verrouille', "L'ordi est verrouillé.");
    if (/\b(mets|met) (l |le )?ecran (de l ordi |du pc )?en veille\b|\beteins (l |le )?ecran\b|\bveille (de )?l ecran\b/.test(n)) return () => simple('ecran', "Écran en veille.");
    if (ordi && /^(eteins|eteint|arrete|eteindre)\b/.test(n)) return () => alimentation('eteindre');
    if (ordi && /\b(redemarre|redemarrer|relance)\b/.test(n)) return () => alimentation('redemarrer');
    if (/\b(capture d ecran|fais une capture|screenshot|montre moi l ecran|montre l ecran|l ecran de l ordi|qu est ce qu il y a sur l ecran|qu est ce qui est (affiche|ouvert) sur l ecran)\b/.test(n)) return () => capture(/\b(qu est ce|quoi|decris|explique|lis)\b/.test(n) ? t : '');
    // les fenêtres
    if (/\b(quelles? fenetres?|les fenetres (ouvertes|de l ordi)|qu est ce qui est ouvert sur l ordi)\b/.test(n)) return () => fenetre('liste');
    if (/\b(reduis|cache|minimise) (tout|toutes les fenetres)\b|\bmontre (moi )?le bureau\b/.test(n)) return () => fenetre('reduistout');
    if (/\b(reduis|minimise|cache) (cette |la )?fenetre\b/.test(n)) return () => fenetre('reduis');
    if (/\b(agrandis|maximise) (cette |la )?fenetre\b|\bmets (la fenetre |ca )?en (grand|plein ecran)\b/.test(n)) return () => fenetre('agrandis');
    if (/\bferme (cette |la )?fenetre\b$|^ferme ca$/.test(n)) return () => fenetre('ferme');
    const fe = String(t).match(/^\s*ferme\s+(?:la fen[eê]tre (?:de |d['’]|du )?|l['’]appli(?:cation)? )?(.+?)[.!?]*\s*$/i);
    if (fe && (ordi || /\b(fenetre|appli|application)\b/.test(n))) return () => fenetre('ferme', fe[1].replace(/\b(sur l['’]ordi(nateur)?|du pc)\b/i, '').trim());
    const va = String(t).match(/^\s*(?:passe|va|bascule|reviens|retourne|affiche|montre(?:-moi)?)\s+(?:sur|à|a|dans|vers)?\s*(?:la fen[eê]tre (?:de |d['’]|du )?|l['’]appli(?:cation)? )?(.+?)[.!?]*\s*$/i);
    if (va && /^(passe|va|bascule|reviens|retourne)\b/.test(n) && !/\b(chanson|musique|video|suivante?|precedente?)\b/.test(n)) return () => fenetre('active', va[1].replace(/\b(sur l['’]ordi(nateur)?|du pc)\b/i, '').trim());
    return null;
  }
  const estRadio = n => !!(RADIOS.find(([re]) => re.test(n)) || nomRadio(n) || /\bradio\b/.test(n));
  return { route, estRadio, _charge: charge, radioIci: () => !!(lecteur && !lecteur.paused) || radioPC, radioCoupe: raison => { noteRadio(raison || 'ordre'); return radioStop(); }, radioBaisse: ms => { baisseJusqua = Date.now() + ms; } };
})();
