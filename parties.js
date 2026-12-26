// Besoins client, donneur d’ordre, financeur, relances et registre ADR d’une session ; suivi qualité (recette). Aucun envoi.
(() => {
  const fr = d => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const champ = (h, libelle, x) => h('label', { class: 'note-ligne' }, h('span', {}, libelle), x);
  const liste = (h, id, choix, valeur) => { const s = h('select', { id }, choix.map(c => h('option', { value: c[0] }, c[1]))); s.value = valeur || ''; if (s.selectedIndex < 0) s.selectedIndex = 0; return s; };

  window.bsmParties = async function (sid, o) {
    const { h, appel, agir, alea, app, message, dire, puce, retour } = o;
    const action = async (nom, input) => { await appel(nom, { reqId: 'PF-' + alea(), sessionRecordId: sid, input: { sessionRecordId: sid, ...input } }); await dessiner(); };
    const identite = c => (c ? `${c.prenom} ${c.nom} — ${c.fonction}, ${c.organisme}` : '');

    function circuit(x, ferme) {
      const etat = x.couvert ? puce('', 'Couvert par le donneur d’ordre') : !x.attendu ? puce('', 'Non attendu') : x.recu ? puce('ok', `Réponse reçue le ${fr(x.dateReponse)}`)
        : x.rappelDu ? puce('err', `Rappel dû depuis le ${fr(x.echeance)}`) : x.envoye ? puce('att', `Envoyé le ${fr(x.premierEnvoi)}`) : puce('att', 'À envoyer');
      const prepare = x.envois.find(e => e.etat === 'PREPARE');
      const date = h('input', { type: 'date', id: 'date-' + x.type, max: new Date().toLocaleDateString('sv') }); date.value = new Date().toLocaleDateString('sv');
      const act = h('textarea', { id: 'action-' + x.type, rows: 2, placeholder: 'Action d’amélioration si nécessaire' }); act.value = x.action;
      return h('div', { class: 'bloc', id: 'circuit-' + x.type },
        h('div', { class: 'ligne entre' }, h('strong', {}, x.libelle), etat),
        x.contact && !x.couvert ? h('p', { class: 'note' }, identite(x.contact) + ' · ' + x.contact.email) : null,
        x.echeance && !x.rappelDu ? h('p', { class: 'note' }, 'Rappel à prévoir le ' + fr(x.echeance) + '.') : null,
        x.recu ? h('div', {}, x.sur100 === null ? null : h('p', {}, puce('', `Satisfaction ${String(x.note).replace('.', ',')}/5`)), h('ul', { class: 'note' }, x.reponses.map(r => h('li', {}, r.libelle + ' : ' + r.valeur)))) : null,
        x.envois.filter(e => e.etat === 'CONSTATE').map(e => h('p', { class: 'note' }, `${e.genre} consigné le ${fr(e.date)} — ${e.destinataire}`)),
        !ferme && x.attendu && x.contact && !(x.type === 'besoins' && x.recu) && !prepare ? h('button', { id: 'preparer-' + x.type, onclick: agir(() => action('p_preparer', { type: x.type, base: new URL('.', location.href).href.replace(/\/$/, '') })) }, x.envoye ? 'Préparer la relance' : 'Préparer le message') : null,
        !ferme && prepare ? h('div', { class: 'bloc' }, h('p', {}, puce('att', prepare.genre + ' préparé — non envoyé')), h('p', { class: 'note' }, `À : ${prepare.destinataire} <${prepare.email}>`), h('p', { class: 'note' }, 'Objet : ' + prepare.objet),
          h('pre', { class: 'message' }, prepare.message),
          x.jeton ? h('p', {}, h('a', { id: 'lien-' + x.type, href: 'questionnaire.html#q=' + x.jeton, target: '_blank', rel: 'noopener' }, 'Ouvrir le formulaire')) : null,
          h('div', { class: 'ligne' }, date, h('button', { id: 'constater-' + x.type, onclick: agir(() => action('p_constater', { envoi: prepare.id, date: date.value })) }, 'Consigner la transmission (simulée)'))) : null,
        x.type !== 'besoins' && x.attendu && !ferme ? h('div', {}, act, h('button', { class: 'sec', onclick: agir(() => action('p_action', { type: x.type, action: act.value })) }, 'Enregistrer l’action')) : x.action ? h('p', { class: 'note' }, 'Action : ' + x.action) : null);
    }

    function suivi(x, ferme) {
      const prepare = x.envois.find(e => e.etat === 'PREPARE'), faits = x.envois.filter(e => e.etat === 'CONSTATE');
      const date = h('input', { type: 'date', max: new Date().toLocaleDateString('sv'), 'aria-label': 'Date' }); date.value = new Date().toLocaleDateString('sv');
      return h('div', { class: 'bloc', id: 'suivi-' + x.type }, h('div', { class: 'ligne entre' }, h('strong', {}, x.libelle), puce(x.destinataires ? '' : 'att', `${x.destinataires} destinataire(s)${x.sansCourriel ? `, ${x.sansCourriel} sans courriel` : ''}`)),
        faits.map(e => h('p', { class: 'note' }, `${e.genre} consigné le ${fr(e.date)} — ${e.destinataire}`)),
        !ferme && !prepare && x.destinataires ? h('button', { class: 'sec', id: 'preparer-' + x.type, onclick: agir(() => action('p_preparer', { type: x.type, base: new URL('.', location.href).href.replace(/\/$/, '') })) }, faits.length ? 'Préparer la relance' : 'Préparer le message') : null,
        !ferme && prepare ? h('div', {}, h('p', {}, puce('att', prepare.genre + ' préparé — non envoyé')), h('pre', { class: 'message' }, prepare.message),
          h('div', { class: 'ligne' }, date, h('button', { id: 'constater-' + x.type, onclick: agir(() => action('p_constater', { envoi: prepare.id, date: date.value })) }, 'Consigner la transmission (simulée)'))) : null);
    }

    function parametres(e) {
      const c = e.config, contacts = [['', '— à choisir —']].concat(e.interlocuteurs.map(x => [x.id, `${x.organisme} — ${x.prenom} ${x.nom}`]));
      const coche = (id, v) => { const x = h('input', { type: 'checkbox', id }); x.checked = v; return x; };
      const besoins = liste(h, 'c-besoins', contacts, c.besoinsContact), don = liste(h, 'c-donneur', contacts, c.donneurContact), fin = liste(h, 'c-financeur', contacts, c.financeurContact);
      const aDon = coche('a-donneur', c.donneur), aFin = coche('a-financeur', c.financeur), same = coche('a-meme', c.same);
      const f = {}; for (const [k, l] of [['organisme', 'Organisme'], ['nom', 'Nom'], ['prenom', 'Prénom'], ['fonction', 'Fonction'], ['email', 'Courriel fictif (@exemple.invalid)']]) f[k] = h('input', { id: 'i-' + k, placeholder: l });
      return h('div', { class: 'card' }, h('h2', {}, 'Parties prenantes attendues'),
        champ(h, 'Contact référent (fiche besoins)', besoins), champ(h, 'Donneur d’ordre attendu', aDon), champ(h, 'Contact donneur d’ordre', don), champ(h, 'Financeur attendu', aFin), champ(h, 'Contact financeur', fin), champ(h, 'Même personne (un seul questionnaire)', same),
        h('button', { id: 'enregistrer-parties', onclick: agir(() => action('p_config', { besoinsContact: besoins.value, donneur: aDon.checked, donneurContact: don.value, financeur: aFin.checked, financeurContact: fin.value, same: same.checked })) }, 'Enregistrer'),
        h('details', {}, h('summary', {}, 'Ajouter un interlocuteur'), Object.values(f), h('button', { class: 'sec', id: 'ajouter-interlocuteur', onclick: agir(() => action('p_interlocuteur', Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x.value])))) }, 'Ajouter')));
    }

    function registre(e) {   // fiches de la session ; la saisie complète se fait dans le registre
      return h('div', { class: 'card' }, h('h2', {}, 'Aléas, difficultés, réclamations (ADR)'),
        e.adr.map(a => h('p', {}, `${a.code} · ${a.type} · ${a.objet} `, puce(a.suivi === 'Résolu' ? 'ok' : 'att', a.suivi))),
        h('button', { class: 'sec', id: 'adr-ouvrir', onclick: agir(() => window.bsmAdr({ ...o, session: sid, retour: () => window.bsmParties(sid, o) })) }, 'Ouvrir le registre ADR'));
    }

    async function dessiner() {
      const e = await appel('p_etat', { sessionRecordId: sid }), ferme = e.session.cloturee;
      app.replaceChildren(...[
        h('div', { class: 'card' }, h('div', { class: 'ligne entre' }, h('button', { class: 'sec', id: 'retour-parties', onclick: retour }, '← Dossier'), h('button', { class: 'sec', id: 'actualiser', onclick: agir(dessiner) }, 'Actualiser'), puce(ferme ? 'ok' : 'att', ferme ? 'Dossier clôturé' : 'Dossier ouvert')),
          h('h1', {}, e.session.code + ' · Parties prenantes'), h('p', { class: 'note' }, `Aucun courriel n’est envoyé depuis la recette. Rappel donneur d’ordre et financeur : ${e.delaiRappel} jours après le premier envoi.`), message),
        ferme ? null : parametres(e),
        h('div', { class: 'card' }, h('h2', {}, 'Questionnaires et relances'), e.roles.map(x => circuit(x, ferme))),
        h('div', { class: 'card', id: 'suivis' }, h('h2', {}, 'Participants et formateur'), h('p', { class: 'note' }, 'Préparation manuelle : un message à tous les inscrits avec courriel, ou au formateur.'), e.suivis.map(x => suivi(x, ferme))),
        registre(e)].filter(Boolean));
      if (e.preuvesManquantes) app.firstChild.append(h('p', {}, puce('err', `${e.preuvesManquantes} preuve(s) PDF non produite(s)`), ' ', h('button', { class: 'sec', id: 'preuves', onclick: agir(() => action('p_preuves', {})) }, 'Produire')));
    }
    dire('');
    await dessiner().catch(e => dire(e.message, true));
  };

  /* Registre ADR : création avec ou sans session, filtres année / état / texte, indicateurs, historique, archivage. */
  window.bsmAdr = async function (o) {
    const { h, appel, agir, alea, app, message, dire, puce, retour } = o, filtres = o.filtres || { annee: '', suivi: '', texte: '' };
    const d = await appel('p_adr_liste', {});
    const recharger = extra => window.bsmAdr({ ...o, filtres, ...extra });
    const envoyer = async (nom, input) => { await appel(nom, { reqId: 'PF-' + alea(), input }); await recharger(); };
    const voulu = d.adr.filter(a => (!filtres.annee || String(a.date).startsWith(filtres.annee)) && (!filtres.suivi || a.suivi === filtres.suivi) && (!o.session || a.session === o.session)
      && (!filtres.texte || [a.code, a.type, a.objet, a.clientNom, a.clientLibre, a.programmeNom, a.programmeLibre, a.lieu].join(' ').toLowerCase().includes(filtres.texte.toLowerCase())));
    const delais = voulu.filter(a => a.resolution && a.date).map(a => (Date.parse(a.resolution) - Date.parse(a.date)) / 86400000);
    const sel = (id, choix, valeur) => liste(h, id, choix, valeur);
    const formulaire = a => {
      const saisie = (type, v, l, cls) => { const x = h('input', { type, placeholder: l, 'aria-label': l, class: cls || '' }); x.value = v || ''; return x; };
      const zone = (v, l, cls) => { const x = h('textarea', { rows: 2, placeholder: l, 'aria-label': l, class: cls || '' }); x.value = v || ''; return x; };
      const opt = l => l.map(v => [v, v]), lies = (l, vide) => [['', vide]].concat(l.map(x => [x.id, x.nom || '—']));
      const c = { date: saisie('date', a.date || new Date().toLocaleDateString('sv'), 'Date'), type: sel('', opt(['Aléa', 'Difficulté', 'Réclamation']), a.type || 'Difficulté'),
        nature: sel('', opt(['Matériel', 'Organisationnel', 'Autre']), a.nature || 'Organisationnel'), objet: zone(a.objet, 'Objet (obligatoire)', 'adr-objet'),
        lieu: saisie('text', a.lieu, 'Lieu'), intervenant: saisie('text', a.intervenant, 'Intervenant'),
        sessionRecordId: sel('', lies(d.sessions, '— hors session —'), a.session || o.session || ''), clientRecordId: sel('', lies(d.clients, '— client : saisie libre —'), a.clientId), clientLibelle: saisie('text', a.clientLibre, 'Client (libre)'),
        programmeRecordId: sel('', lies(d.programmes, '— programme : saisie libre —'), a.programmeId), programmeLibelle: saisie('text', a.programmeLibre, 'Programme (libre)'),
        mesure: zone(a.mesure, 'Mesure d’amélioration'), resultat: zone(a.resultat, 'Résultat'), suivi: sel('', opt(['À surveiller', 'Résolu']), a.suivi || 'À surveiller'),
        dateResolution: saisie('date', a.resolution, 'Résolu le'), preuve: saisie('text', a.preuve, 'Preuve (lien)'), notes: zone(a.notes, 'Notes') };
      c.type.className = 'adr-type'; c.suivi.className = 'adr-suivi';
      const libelles = { date: 'Date', type: 'Type', nature: 'Nature', sessionRecordId: 'Session', suivi: 'Suivi', dateResolution: 'Résolu le' };
      return h('div', {}, Object.entries(c).map(([k, x]) => (libelles[k] ? champ(h, libelles[k], x) : x)),
        h('div', { class: 'ligne' }, h('button', { class: a.id ? 'sec' : 'adr-creer', onclick: agir(() => envoyer('p_adr_sauver', { recordId: a.id, ...Object.fromEntries(Object.entries(c).map(([k, x]) => [k, x.value])) })) }, a.id ? 'Mettre à jour' : 'Consigner'),
          a.id ? h('button', { class: 'sec', onclick: agir(async () => { if (confirm('Archiver cet ADR sans supprimer son historique ni ses preuves ?')) await envoyer('p_adr_archiver', { recordId: a.id }); }) }, 'Archiver') : null));
    };
    const annees = [...new Set(d.adr.map(a => String(a.date).slice(0, 4)).filter(Boolean))].sort().reverse();
    const fa = sel('adr-annee', [['', 'Année : toutes']].concat(annees.map(x => [x, x])), filtres.annee), fe = sel('adr-etat', [['', 'État : tous'], ['À surveiller', 'À surveiller'], ['Résolu', 'Résolu']], filtres.suivi);
    const ft = h('input', { type: 'search', id: 'adr-recherche', placeholder: 'Rechercher', 'aria-label': 'Rechercher' }); ft.value = filtres.texte;
    fa.onchange = () => recharger({ filtres: { ...filtres, annee: fa.value } }); fe.onchange = () => recharger({ filtres: { ...filtres, suivi: fe.value } }); ft.onchange = () => recharger({ filtres: { ...filtres, texte: ft.value } });
    const compte = t => voulu.filter(a => a.type === t).length;
    dire('');
    app.replaceChildren(
      h('div', { class: 'card' }, h('button', { class: 'sec', id: 'retour-adr', onclick: retour }, '← Retour'), h('h1', {}, 'Registre ADR'), message, h('div', { class: 'ligne' }, fa, fe, ft),
        h('p', {}, `${voulu.length} fiche(s) · ${voulu.filter(a => a.suivi !== 'Résolu').length} à surveiller · ${voulu.filter(a => a.suivi === 'Résolu').length} résolue(s) · délai moyen de résolution ${delais.length ? Math.round(delais.reduce((x, y) => x + y, 0) / delais.length) + ' j' : '—'}`),
        h('p', { class: 'note' }, `Aléas ${compte('Aléa')} · Difficultés ${compte('Difficulté')} · Réclamations ${compte('Réclamation')}`)),
      h('div', { class: 'card' }, h('details', { id: 'adr-nouveau' }, h('summary', {}, 'Consigner un ADR'), formulaire({})),
        voulu.map(a => h('details', { class: 'bloc' }, h('summary', {}, `${a.code} · ${a.date ? fr(a.date) : ''} · ${a.type} · ${a.objet} `, puce(a.suivi === 'Résolu' ? 'ok' : 'att', a.suivi)), formulaire(a),
          h('p', { class: 'note' }, a.historique.map(x => `${fr(x.date)} : ${x.action} — ${x.detail}`).join(' · '))))));
  };

  // CSV lisible par un tableur ; une cellule commençant par = + - @ est neutralisée.
  function exporter(nom, lignes) {
    if (!lignes.length) return;
    const cols = Object.keys(lignes[0]), cellule = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s) && typeof v !== 'number') s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const texte = '\ufeff' + [cols, ...lignes.map(l => cols.map(c => l[c]))].map(l => l.map(cellule).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type: 'text/csv' })); a.download = nom; document.body.append(a); a.click(); a.remove();
  }

  window.bsmQualite = async function (o) {
    const { h, appel, app, message, dire, puce, retour, ouvrir } = o;
    const NOM = { positionnement: 'Positionnement', evaluation: 'Évaluation à chaud', satisfaction: 'Satisfaction' };
    const filtres = o.filtres || {};
    const q = await appel('p_qualite', { filtres }), p = q.parties, pct = v => (v === null ? '—' : v + ' %'), n100 = v => (v === null ? '—' : String(v).replace('.', ',') + '/100');
    dire('');
    app.replaceChildren(
      h('div', { class: 'card' }, h('button', { class: 'sec', id: 'retour-qualite', onclick: retour }, '← Sessions'), h('h1', {}, 'Suivi qualité'), message),
      h('div', { class: 'card', id: 'qualite-filtres' }, h('div', { class: 'ligne' }, [['annee', 'Année'], ['programme', 'Programme'], ['client', 'Client']].map(([k, l]) => {
        const s = h('select', { id: 'f-' + k, 'aria-label': l }, h('option', { value: '' }, l + ' : toutes'), q.choix[k].map(v => h('option', { value: v }, v))); s.value = filtres[k] || '';
        s.onchange = () => window.bsmQualite({ ...o, filtres: { ...filtres, [k]: s.value } }).catch(e => dire(e.message, true));
        return s;
      })), h('p', { class: 'note' }, `${q.sessions.length} session(s)`), h('div', { class: 'ligne' },
        h('button', { class: 'sec', id: 'export-sessions', onclick: () => exporter('qualite_sessions.csv', q.sessions) }, 'Exporter les sessions (CSV)'),
        h('button', { class: 'sec', id: 'export-parties', onclick: () => exporter('qualite_parties.csv', p.liste) }, 'Exporter les parties prenantes (CSV)'),
        h('button', { class: 'sec', id: 'export-adr', onclick: () => exporter('qualite_adr.csv', q.adr) }, 'Exporter le registre ADR (CSV)'))),
      h('div', { class: 'card' }, h('h2', {}, 'Participants'), q.participants.map(x => h('div', { class: 'ligne entre element' }, h('span', {}, NOM[x.type]), h('span', {}, `${x.recus}/${x.attendus} · retour ${pct(x.taux)} · ${n100(x.sur100)}`)))),
      h('div', { class: 'card', id: 'qualite-parties' }, h('h2', {}, 'Donneurs d’ordre et financeurs'), h('p', {}, `${p.recus}/${p.attendus} reçu(s) · retour ${pct(p.taux)} · satisfaction ${n100(p.sur100)} `, puce(p.rappels ? 'err' : 'ok', `${p.rappels} rappel(s) dû(s)`)),
        p.liste.map(x => h('button', { class: 'sec plein', onclick: () => ouvrir(x.session) }, h('span', {}, `${x.code} · ${x.libelle} · ${x.contact || 'interlocuteur à désigner'} · `),
          h('span', {}, x.recu ? 'Reçu' : x.rappelDu ? 'Rappel dû' : x.envoye ? 'Envoyé le ' + fr(x.envoye) : 'À envoyer')))),
      h('div', { class: 'card', id: 'qualite-adr' }, h('h2', {}, 'ADR'), h('button', { id: 'registre-adr', onclick: () => window.bsmAdr({ ...o, retour: () => window.bsmQualite(o) }).catch(e => dire(e.message, true)) }, 'Ouvrir le registre ADR'), q.adr.length ? q.adr.map(a => h('button', { class: 'sec plein', onclick: () => ouvrir(a.session) }, h('span', {}, `${a.code} · ${a.sessionCode} · ${a.type} · ${a.objet} `), puce(a.suivi === 'Résolu' ? 'ok' : 'att', a.suivi))) : h('p', { class: 'note' }, 'Aucune fiche.')));
  };
})();
