/* ---------- le copilote de réunion (02/12 : « fais un truc incroyable pour le bureau, qui m'aide vraiment ») ----------
   AVANT : 1 h avant chaque réunion de travail, la fiche de préparation (ce qu'il faut obtenir, où on en est, ce qu'on leur doit,
           ce qu'ils nous doivent, ce qu'il faut faire trancher, les questions, les pièges, l'ordre du jour) — « ma fiche de réunion ».
   PENDANT : seulement quand il le demande — « Atlas, prends des notes » (ou le bouton) : l'ordinateur écoute la visio et son micro,
           transcrit SUR PLACE (l'audio ne sort jamais et s'efface aussitôt) ; le souffleur affiche, toutes les ~90 s, la réponse tirée du
           dossier, l'engagement qu'il vient de prendre, la contradiction, la question à ne pas oublier. « Note ça : … » marque un moment.
   APRÈS : « fin de la réunion » (ou « fin de la visio ») → le compte rendu PDF, ses actions dans le bureau, le mail de suivi prêt
           avec le compte rendu joint (il part seulement sur son clic), et pour SOPAM ce qu'il faut reporter dans l'outil de pilotage. */
const REUNION = (() => {
  const root = () => VOIXMAISON.root();
  let etat = null, pilT = 0, pill = null;
  async function api(corps) {
    const r = await fetch(`${root()}/maison/reunion`, corps ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) } : { cache: 'no-store' });
    return r.json();
  }
  const heure = s => new Date(s * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
  const jourH = s => { const d = new Date(s * 1000), auj = new Date(), dem = new Date(Date.now() + 864e5); return `${d.toDateString() === auj.toDateString() ? "aujourd'hui" : d.toDateString() === dem.toDateString() ? 'demain' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })} à ${heure(s)}`; };
  const duree = s => { const m = Math.max(0, Math.round((Date.now() / 1000 - s) / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
  const prononce = t => String(t || '').replace(/\bSOPAM\b/g, 'Sopam').replace(/\bLRF\b/g, 'La rue du financement');

  // ---------- la pastille « notes en cours », sur tous les écrans d'Atlas ----------
  function pastille() {
    const c = etat && etat.en_cours;
    if (!c) { if (pill) pill.hidden = true; return; }
    if (!pill) {
      pill = document.createElement('button'); pill.type = 'button'; pill.className = 'reu-pill';
      pill.addEventListener('click', () => { if (typeof ESPACE !== 'undefined') ESPACE.ouvre('reunions'); });
      document.body.appendChild(pill);
    }
    const n = (c.souffle || []).length;
    pill.hidden = false;
    pill.innerHTML = c.etat === 'redaction' ? '<i class="reu-pt redac"></i> Compte rendu en cours d’écriture…' : `<i class="reu-pt"></i> Notes en cours · ${esc(duree(c.debut_at))}${n ? ` · <b>${n} souffle${n > 1 ? 's' : ''}</b>` : ''}`;
  }
  async function suit() {
    clearTimeout(pilT);
    if (document.hidden) { pilT = setTimeout(suit, 30000); return; }
    try { const r = await api({ action: 'live' }); etat = Object.assign(etat || {}, { en_cours: r.en_cours }); } catch (e) { /* la maison ne répond pas : on réessaie */ }
    pastille();
    if (typeof ESPACE !== 'undefined' && ESPACE.ouvert() && ESPACE.vueReunion && ESPACE.vueReunion()) ESPACE.majReunion(etat.en_cours);
    pilT = setTimeout(suit, etat && etat.en_cours ? 6000 : 45000);
  }
  setTimeout(suit, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) suit(); });

  // ---------- les actions ----------
  async function demarre(uid, titre) {
    let r; try { r = await api({ action: 'demarre', uid: uid || '', titre: titre || '' }); } catch (e) { return say("L'ordinateur de la maison ne répond pas."); }
    if (!r.ok) return say(`Je ne peux pas prendre les notes : ${r.raison || 'erreur'}.`);
    etat = Object.assign(etat || {}, { en_cours: r.en_cours }); pastille(); suit(); fx.ok();
    if (typeof ESPACE !== 'undefined') ESPACE.ouvre('reunions');
    return say(r.deja ? 'Je prends déjà les notes.' : `Je prends les notes de « ${prononce(r.en_cours.titre)} ». Tout reste sur l'ordinateur, et le souffleur est dans ton bureau. Pense à prévenir que tu prends des notes. Dis « fin de la réunion » quand c'est fini.`);
  }
  async function arrete(muet) {
    let r; try { r = await api({ action: 'arrete' }); } catch (e) { return muet ? '' : say("L'ordinateur de la maison ne répond pas."); }
    if (!r.ok) return muet ? '' : say("Je ne prenais pas de notes.");
    suit(); fx.ok();
    const m = "J'arrête les notes. Le compte rendu, tes actions et le mail de suivi arrivent dans ton bureau dans deux ou trois minutes.";
    return muet ? m : say(m);
  }
  async function note(t) {
    let r; try { r = await api({ action: 'note', texte: t }); } catch (e) { return say("L'ordinateur de la maison ne répond pas."); }
    if (!r.ok) return say(r.raison ? `${r.raison.charAt(0).toUpperCase()}${r.raison.slice(1)}.` : "Je n'ai pas pu le noter.");
    fx.ok(); toast(`Noté : ${t.slice(0, 60)}`); return '';  // (en réunion : pas un mot à voix haute)
  }
  async function fiche() {
    let r; try { r = await api(); } catch (e) { return say("L'ordinateur de la maison ne répond pas."); }
    const p = (r.a_venir || [])[0];
    if (!p) return say("Je ne vois pas de réunion de travail dans les prochains jours.");
    if (typeof ESPACE !== 'undefined') ESPACE.ouvre('reunions', null, null, `r:${p.uid}`);
    let f; try { f = await api({ action: 'fiche', uid: p.uid }); } catch (e) { return say("L'ordinateur de la maison ne répond pas."); }
    if (!f.ok) return say(`Ta prochaine réunion : « ${prononce(p.titre)} », ${jourH(p.debut)}. Je n'ai pas pu préparer la fiche.`);
    const x = f.fiche || {};
    return say(`« ${prononce(p.titre)} », ${jourH(p.debut)}. Le but : ${prononce(x.but || '')} ${(x.a_obtenir || []).length ? `À obtenir : ${x.a_obtenir.slice(0, 3).map(prononce).join(' ; ')}.` : ''} Tout le reste est à l'écran.`);
  }
  function route(t, n) {
    const live = etat && etat.en_cours && etat.en_cours.etat === 'ecoute';
    if (/\b(prends?|prenez|commence a prendre|lance|demarre) (des |les |mes )?notes\b|\b(enregistre|ecoute|suis) (la|ma|cette) (reunion|visio)\b|\b(copilote|mode) (de )?reunion\b|\bfais (le|mon) compte rendu de (la|cette) (reunion|visio)\b/.test(n) && !/\b(arrete|stop|fin)\b/.test(n)) return () => demarre();
    if (/\b(fin de (la |ma )?reunion|la reunion est (finie|terminee)|j ai fini (la|ma) reunion|(arrete|stoppe?|termine) (de prendre )?(les |des |mes )?notes|arrete d ecouter la reunion)\b/.test(n)) return () => arrete();
    const mn = n.match(/^(?:atlas )?(?:note (?:ca|ceci|bien|que)|retiens (?:ca|que|bien)|marque (?:que)?|a noter)\s*:?\s*(.{3,})$/);
    if (live && mn) { const brut = String(t).replace(/^\s*(atlas[ ,]*)?(note[sz]?( ça| ca| ceci| bien| que)?|retiens( ça| ca| que| bien)?|marque( que)?|à noter|a noter)\s*:?\s*/i, ''); return () => note(brut || mn[1]); }
    if (/\b(ma fiche (de|pour la|pour ma) reunion|prepare(?: moi)? (ma|la) (prochaine )?reunion|ma prochaine reunion|briefing (de|pour) (la|ma) reunion|fiche de preparation|mes reunions)\b/.test(n)) return fiche;
    return null;
  }

  // ---------- pour l'espace bureau : la fiche, le direct, le compte rendu ----------
  const li = l => (l || []).map(x => `<li>${esc(String(x))}</li>`).join('');
  const bloc = (titre, l, cls = '') => (l || []).length ? `<div class="eb-bloc ${cls}"><h4>${titre}</h4><ul class="reu-ul">${li(l)}</ul></div>` : '';
  function ficheHtml(p, f) {
    const x = (f && f.fiche) || {};
    const tete = `<div class="eb-sur">🎙️ Réunion · ${esc(jourH(p.debut))}${p.lieu ? ` · ${esc(p.lieu)}` : ''}</div><h2 class="eb-lec-titre" style="margin-top:6px">${esc(p.titre)}</h2>`;
    const bout = `<div class="eb-actions reu-go"><button type="button" class="eb-btn prim" data-eb="reu-go" data-id="${esc(p.uid)}">🎙️ Prendre les notes</button><span class="eb-espace"></span><button type="button" class="eb-btn fantome" data-eb="reu-refais" data-id="${esc(p.uid)}">↻ Refaire la fiche</button></div>`;
    if (!f) return `${tete}<div class="eb-vide">Je prépare ta fiche (le dossier, les derniers échanges, la feuille de route)… environ 30 secondes.</div>`;
    if (!f.ok) return `${tete}<div class="eb-vide">${esc(f.raison || "Je n'ai pas pu préparer la fiche.")}</div>${bout}`;
    return `${tete}${x.but ? `<div class="eb-bloc afaire reu-but"><h4>🎯 En sortant, tu dois avoir</h4><p>${esc(x.but)}</p>${(x.a_obtenir || []).length ? `<ul class="reu-ul">${li(x.a_obtenir)}</ul>` : ''}</div>` : ''}
${bout}
${bloc('🗓️ Ordre du jour conseillé', x.ordre_du_jour)}
${bloc('📍 Où on en est', x.ou_on_en_est)}
<div class="reu-2col">${bloc('📤 Ce qu’on leur doit', x.on_leur_doit, 'toi')}${bloc('📥 Ce qu’ils nous doivent', x.ils_nous_doivent)}</div>
${bloc('⚖️ À faire trancher', x.a_trancher, 'afaire')}
${bloc('❓ Les questions à poser', x.questions)}
${bloc('⚠️ Attention', x.attention, 'alerte')}
${bloc('🔎 À vérifier avant', x.a_verifier)}
<div class="eb-fr-src">Préparée ${f.at ? `le ${esc(new Date(f.at * 1000).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }))}` : ''} d'après ses échanges, ton bureau${p.projet === 'sopam' ? ', la feuille de route SOPAM' : ''} et le dernier compte rendu.</div>`;
  }
  const GENRE = { reponse: ['💡', 'Réponse', 'bleu'], engagement: ['🤝', 'Engagement', 'vert'], attention: ['⚠️', 'Attention', 'rouge'], question: ['❓', 'À demander', 'ambre'], decision: ['✅', 'Décision', 'vert'] };
  function liveHtml(c) {
    if (!c) return '<div class="eb-vide">Aucune réunion en cours.</div>';
    if (c.etat === 'redaction') return `<div class="eb-sur">🎙️ ${esc(c.titre)}</div><h2 class="eb-lec-titre">J'écris le compte rendu…</h2><div class="eb-vide">Le compte rendu, tes actions et le mail de suivi arrivent dans ton bureau dans deux ou trois minutes.</div>`;
    const cartes = (c.souffle || []).map((s, k) => { const [ic, nom, cl] = GENRE[s.genre] || GENRE.reponse; return `<div class="reu-carte ${cl}${k === 0 ? ' neuve' : ''}"><span>${ic} ${nom} · ${Math.floor(s.s / 60)} min</span><p>${esc(s.texte)}</p></div>`; }).join('');
    const texte = (c.texte || []).slice(-8).map(x => `<p><small>${String(Math.floor(x.s / 60)).padStart(2, '0')}:${String(x.s % 60).padStart(2, '0')}</small> ${esc(x.t)}</p>`).join('');
    return `<div class="reu-live-tete"><div><div class="eb-sur"><i class="reu-pt"></i> Notes en cours · ${esc(duree(c.debut_at))} · ${c.mots || 0} mots</div><h2 class="eb-lec-titre" style="margin-top:4px">${esc(c.titre)}</h2></div><button type="button" class="eb-btn prim reu-stop" data-eb="reu-stop">■ Fin de la réunion</button></div>
<div class="eb-ligne-in reu-note"><input type="text" id="reu-note" placeholder="Noter un moment : « Tristan valide la presse à vis »… (Entrée)"><button type="button" class="eb-btn" data-eb="reu-note">📌 Noter</button></div>
<div class="eb-sous-t">🪄 Le souffleur</div><div class="reu-cartes">${cartes || '<div class="eb-vide">Les premières cartes arrivent après une minute ou deux de discussion.</div>'}</div>
${(c.notes || []).length ? `<div class="eb-sous-t">📌 Tes notes</div><div class="eb-bloc"><ul class="reu-ul">${c.notes.map(x => `<li><small>${Math.floor(x.s / 60)} min</small> ${esc(x.t)}</li>`).join('')}</ul></div>` : ''}
<details class="eb-bloc reu-transc"><summary><h4>Ce que j'entends (les dernières minutes)</h4></summary>${texte || '<p>Rien encore : je transcris par morceaux de 30 secondes.</p>'}</details>
<div class="eb-fr-src">Tout est transcrit sur l'ordinateur de la maison : le son ne sort pas et s'efface aussitôt.</div>`;
  }
  function passeeHtml(p) {
    const c = p.cr || {};
    const acts = (c.actions || []).map(a => `<div class="eb-tache${a.pour_remy ? ' moi' : ''}"><span class="eb-t-q">${a.echeance ? esc(new Date(`${a.echeance}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })) : '—'}</span><div class="eb-t-c"><b>${esc(a.quoi || '')}</b><span>${esc(a.qui || '')}${a.pour_remy ? ' · dans ton bureau' : ''}</span></div></div>`).join('');
    return `<div class="eb-sur">🎙️ Réunion du ${esc(new Date(p.debut_at * 1000).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))} · ${p.duree_min || '?'} min</div>
<h2 class="eb-lec-titre" style="margin-top:6px">${esc(c.objet || p.titre)}</h2>
${p.raison && !p.cr ? `<div class="eb-vide">${esc(p.raison)}</div>` : ''}
${p.pdf ? `<div class="eb-actions" style="position:static;padding:0;margin:0 0 14px;background:none"><button type="button" class="eb-btn ambre" data-eb="reu-pdf" data-id="${esc(p.pdf)}">📄 Le compte rendu (PDF)</button>${(p.n_actions || (c.actions || []).some(a => a.pour_remy)) ? `<button type="button" class="eb-btn" data-eb="vue" data-id="traiter">📥 Mes actions au bureau</button>` : ''}</div>` : ''}
${c.resume ? `<div class="eb-bloc"><h4>L'essentiel</h4><p>${esc(c.resume)}</p></div>` : ''}
${bloc('✅ Décisions', c.decisions, 'afaire')}
${acts ? `<div class="eb-sous-t">Les actions</div>${acts}` : ''}
${bloc('❔ Points ouverts', c.points_ouverts)}
${bloc('🧭 À reporter dans l’outil de pilotage', c.pilotage, 'toi')}
${c.prochaine_reunion ? `<div class="eb-bloc"><h4>Prochaine réunion</h4><p>${esc(c.prochaine_reunion)}</p></div>` : ''}
${(p.souffle || []).length ? `<details class="eb-bloc"><summary><h4>Ce que le souffleur t'a donné (${p.souffle.length})</h4></summary><ul class="reu-ul">${p.souffle.map(s => `<li>${(GENRE[s.genre] || GENRE.reponse)[0]} ${esc(s.texte)}</li>`).join('')}</ul></details>` : ''}
${c.mail_suivi && c.mail_suivi.corps ? `<div class="eb-fr-src">Le mail de suivi, avec le compte rendu joint, t'attend dans « Tout ce qui t'attend » : il part seulement quand tu cliques.</div>` : ''}`;
  }
  async function pdf(nom) {
    const w = window.open('', '_blank');
    return BUREAU._.ouvrePdf(`${root()}/maison/reunion/pdf?nom=${encodeURIComponent(nom)}`, nom, w);
  }
  return { route, api, demarre, arrete, note, fiche, actif: () => !!(etat && etat.en_cours && etat.en_cours.etat === 'ecoute'), _: { ficheHtml, liveHtml, passeeHtml, pdf, jourH, duree, heure, suit } };
})();
