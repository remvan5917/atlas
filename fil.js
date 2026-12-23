/* ---------- le fil avec Atlas (19/12 : « il me rappelle, on s'appelle comme si c'était un collègue ; là il faisait tout seul et j'étais bloqué ») ----------
   Dans le bureau nomade : ce que tu lui as dit (tes consignes, qui pilotent son travail), ses questions, ce qu'il a fait après tes appels,
   ses appels à lui. Et deux gestes : l'appeler (sa ligne, avec ton code) ou « rappelle-moi » (il t'appelle, du lundi au vendredi, 9 h – 19 h).
   Côté maison : bureau_tel.py écrit le fil dans le carnet (clé bureau_fil) et lit tes demandes (clé bureau_demandes). */
const FIL = (() => {
  let doc = {}, charge_ = 0;
  const root = () => VOIXMAISON.root();
  const heure = at => { const d = new Date(at * 1000), auj = new Date(); const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === auj.toDateString() ? h : `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })} ${h}`; };
  const telLien = n => String(n || '').replace(/[^\d+]/g, '');
  async function charge() {
    try { doc = ((await (await fetch(`${root()}/maison/carnet/taches`, { cache: 'no-store' })).json()).doc) || {}; charge_ = Date.now(); } catch (e) { /* la maison ne répond pas : on garde le dernier */ }
    return doc;
  }
  const fil = () => doc.bureau_fil || {};
  async function demande(x) { // une demande à Atlas : ajoutée à la liste que bureau_tel.py lit toutes les 30 s
    await charge();
    const l = (doc.bureau_demandes || []).slice(-40); l.push(Object.assign({ id: `d${Date.now()}`, at: Math.round(Date.now() / 1000) }, x));
    const r = await (await fetch(`${root()}/maison/carnet/taches`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cle', cle: 'bureau_demandes', valeur: l }) })).json();
    if (r && r.ok === false) throw new Error('refus'); doc.bureau_demandes = l; return true;
  }
  const aLui = () => (fil().consignes || []).filter(x => x.type === 'question' || x.type === 'proposition').length;
  let menageOuvert = false;
  function liste() {
    const f = fil(), cons = (f.consignes || []).filter(x => x.type === 'consigne'), qs = (f.consignes || []).filter(x => x.type === 'question'), props = (f.consignes || []).filter(x => x.type === 'proposition');
    const QUI = q => { const t = String(q || ''); return /^(toi|rémy|remy)$/i.test(t.trim()) ? '<em class="fl-qui toi">à toi</em>' : /^atlas$/i.test(t) ? '<em class="fl-qui atlas">Atlas</em>' : `<em class="fl-qui att">${esc(t.replace(/^attente\s*:\s*/i, 'attend '))}</em>`; };
    const mt = f.maintenant || [], dos = f.dossiers || [], mn = f.menage || [], sem = f.semaine || [];
    const j = (f.journal || []).filter(x => (x.faits || []).length || (x.rates || []).length || (x.retenu || []).length);
    const app = f.appels || [];
    const M = { point: 'le point de 9 h', reponse: 'une réponse que tu attendais', demande: 'tu lui avais demandé de te rappeler' };
    const ligneJ = x => `<div class="fl-j"><span>${esc(heure(x.at))}</span><div>${(x.faits || []).map(t => `<p class="ok">✓ ${esc(t)}</p>`).join('')}${(x.retenu || []).map(t => `<p>• ${esc(t)}</p>`).join('')}${(x.rates || []).map(t => `<p class="ko">✗ ${esc(t)}</p>`).join('')}</div></div>`;
    return `<section class="eb-liste fl"><div class="eb-liste-c fl-c">
<div class="fl-appel">${f.numero ? `<a class="fl-gros vert" href="tel:${esc(telLien(f.numero))}">📞 Appeler mon bureau</a>` : ''}<button type="button" class="fl-gros" data-eb="fil-rappelle">🔁 Rappelle-moi</button>
<p class="fl-mini">Il t'appelle de lui-même ${esc(f.heures || 'du lundi au vendredi, de 9 h à 19 h')} : le point de ${esc(f.point || '9 h')}, et dès qu'une réponse que tu attends arrive.</p></div>
<div class="fl-dis"><textarea id="fl-texte" rows="2" placeholder="Dis-lui quelque chose : une priorité, « mets X de côté », la réponse à sa question…"></textarea><button type="button" class="eb-btn vert" data-eb="fil-dis">Envoyer</button></div>
<div class="eb-sous-t">⭐ Ce qui compte maintenant</div>
${mt.length ? `<ol class="fl-mt">${mt.map(x => `<li><p>${esc(x.texte)}</p><div>${QUI(x.qui)}<small>${esc(x.pourquoi || '')}</small></div></li>`).join('')}</ol>` : '<p class="eb-aide">Atlas prépare ta liste…</p>'}
${sem.length ? `<div class="fl-sem"><b>Tes 3 priorités de la semaine</b>${sem.map((t, i) => `<p>${i + 1}. ${esc(t)}</p>`).join('')}</div>` : '<p class="fl-mini">Les 3 priorités de la semaine se fixent avec Atlas au point du lundi 9 h.</p>'}
${dos.length ? `<div class="eb-sous-t">📁 Tes dossiers</div>${dos.map(x => `<div class="fl-dos${x.etat === 'fait' ? ' fait' : x.etat === 'bloqué' ? ' bloque' : ''}"><div class="fl-dos-t"><b>${esc(x.titre)}</b>${x.etat === 'fait' ? '<em class="fl-qui atlas">✓ fait</em>' : `<button type="button" class="fl-fini" data-eb="fil-dosfini" data-id="${esc(x.id)}" title="Ce dossier est réglé">✓</button>`}</div>${x.etat !== 'fait' ? `<p>➜ ${esc(x.prochaine_etape || '')}</p><div>${QUI(x.qui)}${x.attend ? `<small>On attend : ${esc(x.attend)}</small>` : ''}</div>${x.nouvelle ? `<p class="fl-nv">Nouveau : ${esc(x.nouvelle)}</p>` : ''}` : ''}</div>`).join('')}` : ''}
${(f.travaux || []).length ? `<div class="eb-sous-t">🛠️ Le travail que tu lui as confié</div>${f.travaux.map(x => `<div class="fl-dos${x.etat === 'fait' ? ' fait' : ''}"><div class="fl-dos-t"><b>${esc(x.texte)}</b>${x.etat === 'fait' ? '<em class="fl-qui atlas">✓ fait</em>' : `<em class="fl-qui att">${esc(x.etat || 'à faire')}</em>`}</div>${x.resultat ? `<p class="fl-nv">${esc(x.resultat)}</p>` : ''}</div>`).join('')}` : ''}
${props.length ? `<div class="eb-sous-t">💡 Atlas te propose</div>${props.map(x => `<div class="fl-q"><p>${esc(x.texte)}</p><div class="fl-q-r"><button type="button" class="eb-btn vert" data-eb="fil-prop" data-id="${esc(x.cle)}" data-opt="oui">Oui, fais-le</button><button type="button" class="eb-btn fantome" data-eb="fil-prop" data-id="${esc(x.cle)}" data-opt="non">Non</button></div></div>`).join('')}` : ''}
${qs.length ? `<div class="eb-sous-t">❓ Atlas te demande</div>${qs.map(q => `<div class="fl-q"><p>${esc(q.texte)}</p><div class="fl-q-r"><input type="text" id="flq-${esc(q.cle)}" placeholder="Ta réponse…"><button type="button" class="eb-btn" data-eb="fil-repond" data-id="${esc(q.cle)}">Répondre</button></div></div>`).join('')}` : ''}
${mn.length ? `<div class="eb-sous-t">🧹 Le grand ménage <small>(${mn.length} choses qui paraissent dépassées)</small></div>${menageOuvert ? `${mn.map(x => `<div class="fl-mn"><p>${esc(x.texte)}</p><div><button type="button" class="eb-btn fantome" data-eb="fil-menage" data-id="${esc(x.ref)}" data-opt="garder">Garder</button><button type="button" class="eb-btn" data-eb="fil-menage" data-id="${esc(x.ref)}" data-opt="jeter">Jeter</button></div></div>`).join('')}<button type="button" class="fl-gros" style="width:100%;margin-top:6px" data-eb="fil-menage-tout">🧹 Jeter tout ce qui reste (${mn.length})</button><p class="fl-mini">Jeter = ranger (la carte est ignorée, la décision close, la tâche abandonnée) ; rien n'est effacé.</p>` : `<button type="button" class="fl-gros" style="width:100%" data-eb="fil-menage-voir">Voir et trier (${mn.length})</button>`}` : ''}
<div class="eb-sous-t">🧭 Ce que tu lui as dit <small>(il en tient compte partout)</small></div>
${cons.length ? cons.map(c => `<div class="fl-cons"><p>${esc(c.texte.replace(/^Rémy\s*:\s*/, ''))}</p><small>${esc(heure(c.at))}</small><button type="button" class="fl-fini" data-eb="fil-fini" data-id="${esc(c.cle)}" title="C'est réglé">✓</button></div>`).join('') : '<p class="eb-aide">Rien pour l’instant. Appelle-le ou écris-lui ce qui compte en ce moment.</p>'}
${app.length ? `<div class="eb-sous-t">📞 Ses appels</div>${app.map(a => `<div class="fl-j"><span>${esc(heure(a.at))}</span><div><p>${esc(M[a.motif] || a.motif || '')}${a.parle === 0 ? ' — pas de réponse' : ''}</p></div></div>`).join('')}` : ''}
<div class="eb-sous-t">✅ Ce qu'il a fait après tes appels</div>${j.length ? j.map(ligneJ).join('') : '<p class="eb-aide">Pas encore d’action.</p>'}
${f.maj ? `<p class="fl-mini">Mis à jour ${esc(heure(f.maj))}</p>` : ''}</div></section>`;
  }
  async function clic(a, id, el, opt) { // → vrai s'il faut redessiner (opt : le choix du bouton, data-opt)
    try {
      if (a === 'fil-rappelle') { await demande({ type: 'rappelle' }); fx.ok(); const h = new Date(), ok = h.getDay() >= 1 && h.getDay() <= 5 && h.getHours() >= 9 && h.getHours() < 19; toast(ok ? 'Atlas t’appelle dans la minute' : 'Hors des heures : il t’appelle au prochain créneau (semaine, 9 h)'); return false; }
      if (a === 'fil-dis') { const t = (el.querySelector('#fl-texte') || {}).value || ''; if (!t.trim()) { toast('Écris d’abord ce que tu veux lui dire'); return false; } await demande({ type: 'consigne', texte: t.trim() }); fx.ok(); toast('C’est retenu : il en tient compte'); el.querySelector('#fl-texte').value = ''; return false; }
      if (a === 'fil-repond') { const i = el.querySelector(`#flq-${CSS.escape(id)}`), t = (i && i.value || '').trim(); if (!t) { toast('Écris ta réponse'); return false; } const q = (fil().consignes || []).find(x => x.cle === id); await demande({ type: 'consigne', texte: `Réponse à « ${q ? q.texte : 'sa question'} » : ${t}` }); await demande({ type: 'fini', cle: id }); fx.ok(); toast('Réponse donnée à Atlas'); i.value = ''; return false; }
      if (a === 'fil-menage-voir') { menageOuvert = true; return true; }
      if (a === 'fil-menage') { const choix = opt === 'jeter' ? 'jeter' : 'garder'; await demande({ type: 'menage', ref: id, choix }); doc.bureau_fil.menage = (doc.bureau_fil.menage || []).filter(x => x.ref !== id); fx.ok(); toast(choix === 'jeter' ? 'Rangé' : 'Gardé (reproposé dans 10 jours)'); return true; }
      if (a === 'fil-menage-tout') { const refs = (fil().menage || []).map(x => x.ref); if (!refs.length || !confirm(`Ranger ces ${refs.length} choses ? (cartes ignorées, décisions closes, tâches abandonnées ; rien n'est effacé)`)) return false; await demande({ type: 'menage', refs, choix: 'jeter' }); doc.bureau_fil.menage = []; fx.ok(); toast(`${refs.length} choses rangées`); return true; }
      if (a === 'fil-dosfini') { await demande({ type: 'dossier_fini', cle: id }); doc.bureau_fil.dossiers = (doc.bureau_fil.dossiers || []).map(x => x.id === id ? Object.assign({}, x, { etat: 'fait' }) : x); fx.ok(); toast('Dossier fermé'); return true; }
      if (a === 'fil-prop') { const choix = opt === 'oui' ? 'oui' : 'non'; await demande({ type: 'proposition', cle: id, choix }); doc.bureau_fil.consignes = (doc.bureau_fil.consignes || []).filter(x => x.cle !== id); fx.ok(); toast(choix === 'oui' ? 'D’accord : Atlas s’en occupe' : 'Proposition écartée'); return true; }
      if (a === 'fil-fini') { await demande({ type: 'fini', cle: id }); fx.ok(); toast('Réglé : il ne s’en occupe plus'); doc.bureau_fil.consignes = (doc.bureau_fil.consignes || []).filter(x => x.cle !== id); return true; }
    } catch (e) { toast("L'ordinateur de la maison ne répond pas"); }
    return false;
  }
  return { charge, liste, clic, aLui, age: () => Date.now() - charge_ };
})();
