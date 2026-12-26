// Cockpit du formateur (recette). Accès par lien opérateur à durée limitée ; le jeton reste dans ce navigateur.
(() => {
  const API = window.BSM_API, app = document.getElementById('app'), voile = document.getElementById('voile');
  const m = location.hash.match(/op=([A-Za-z0-9]{32,128})/);
  if (m) { localStorage.setItem('bsm-recette-op', m[1]); history.replaceState(null, '', location.pathname); }
  const jetonOp = () => localStorage.getItem('bsm-recette-op') || '';
  const h = (tag, attrs = {}, ...enfants) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== undefined) e.setAttribute(k, v === true ? '' : v); } e.append(...enfants.flat().filter(x => x !== null && x !== undefined)); return e; };
  const alea = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
  async function appel(nom, corps) {
    const r = await fetch(API + '/app/_j/' + nom, { method: 'POST', headers: { 'content-type': 'application/json', 'x-recette-op': jetonOp() }, body: JSON.stringify(corps || {}), cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (r.status !== 200) throw Object.assign(new Error((j.error && j.error.message) || 'Erreur ' + r.status), { code: r.status, type: j.error && j.error.type });
    return j;
  }
  const ecrire = (nom, input) => appel(nom, { reqId: 'PF-' + alea(), input });
  const message = h('p', { class: 'note', role: 'status', id: 'message' });
  const dire = (t, erreur) => { message.textContent = t || ''; message.className = erreur ? 'puce err' : 'note'; };
  const agir = f => async ev => { const b = ev.currentTarget; b.disabled = true; dire('…'); try { await f(); dire(''); } catch (e) { dire(e.message.split('|').pop(), true); } finally { b.disabled = false; } };

  const PREUVE = { archivee: ['ok', 'Archivée Drive'], en_attente: ['att', 'Archivage en attente'], en_cours: ['att', 'Archivage en attente'], echec: ['err', 'Archivage en échec'], inconnue: ['err', 'Non archivée'] };
  const puce = (c, t) => h('span', { class: 'puce ' + c }, t);
  let moi = null, courant = null, minuteur = null, dernier = '', lienPdf = null, nomPdf = '', avis = '';
  const saisie = {};   // conserve ce que le formateur tape pendant le rafraîchissement
  const champ = (id, attrs, defaut = '') => { const e = h('input', { ...attrs, id }); e.value = saisie[id] ?? defaut; e.addEventListener('input', () => { saisie[id] = e.value; }); return e; };

  async function accueil() {
    courant = null; lienPdf = null; clearInterval(minuteur);
    const { sessions } = await appel('sessions');
    const veille = h('div', { class: 'card', id: 'veille' }); montrerAlertes(veille, await appel('alertes'));
    const lieu = champ('lieu', { placeholder: 'Lieu fictif' }, 'Salle de recette'), date = champ('date', { type: 'date' }, new Date().toLocaleDateString('sv'));
    const qualite = h('button', { id: 'qualite', onclick: agir(() => window.bsmQualite({ h, appel, agir, alea, app, message, dire, puce, retour: accueil,
      ouvrir: sid => window.bsmParties(sid, { h, appel, agir, alea, app, message, dire, puce, retour: () => window.bsmSuivi(sid, { h, appel, agir, alea, app, voile, message, dire, puce, retour: () => ouvrirSession(sid) }) }) })) }, 'Suivi qualité');
    const commerce = h('button', { id: 'commerce', onclick: agir(() => window.bsmCommerce({ h, appel, agir, alea, app, message, dire, puce, retour: accueil, ouvrir: ouvrirSession })) }, 'Commercial et facturation');
    const gestion = h('button', { id: 'crm', onclick: agir(() => window.bsmCrm({ h, appel, agir, alea, app, message, dire, puce, retour: accueil, ouvrir: ouvrirSession })) }, 'Clients et catalogue');
    const documents = h('button', { id: 'bibliotheque', class: 'sec', onclick: agir(() => window.bsmDossier(null, { h, appel, agir, alea, app, message, dire, puce, retour: accueil, ouvrir: ouvrirSession })) }, 'Documents');
    const sansDevis = h('div', { id: 'sans-devis' });
    const ouvrirLibre = h('button', { id: 'nouvelle-libre', class: 'sec', onclick: agir(async () => {
      const c = await appel('session_choix');
      const liste = (id, choix, vide) => h('select', { id }, vide ? h('option', { value: '' }, vide) : null, choix.map(x => h('option', { value: x.id ?? x }, x.nom ?? x)));
      const ligne = (libelle, x) => h('label', { class: 'note-ligne' }, h('span', {}, libelle), x);
      const nature = liste('l-nature', ['Formation', 'Conseil']), client = liste('l-client', c.clients, '— client —'), version = liste('l-version', c.versions, '— programme —');
      const designation = h('input', { id: 'l-designation' }), debut = h('input', { id: 'l-debut', type: 'date' }), fin = h('input', { id: 'l-fin', type: 'date' }), duree = h('input', { id: 'l-duree', type: 'number', min: '0', step: '0.5' }), montant = h('input', { id: 'l-montant', type: 'number', min: '0', step: '0.01' }), lieuL = h('input', { id: 'l-lieu' });
      const modalite = liste('l-modalite', ['Présentiel', 'Distanciel', 'Hybride']), financeur = liste('l-financeur', c.financeurs), objectif = liste('l-objectif', c.objectifsBpf), sous = liste('l-sous', c.sousTraitance);
      objectif.value = c.objectifsBpf[3];
      const deFormation = h('div', {}, ligne('Programme', version), ligne('Financeur', financeur), ligne('Objectif BPF', objectif), ligne('Sous-traitance', sous)), deConseil = h('div', { hidden: 'hidden' }, ligne('Intitulé du conseil', designation));
      nature.addEventListener('change', () => { const conseil = nature.value === 'Conseil'; deFormation.hidden = conseil; deConseil.hidden = !conseil; });
      sansDevis.replaceChildren(ligne('Nature', nature), ligne('Client', client), deFormation, deConseil, ligne('Début', debut), ligne('Fin', fin), ligne('Durée (h)', duree), ligne('Mode', modalite), ligne('Lieu', lieuL), ligne('Montant HT', montant),
        h('button', { id: 'creer-libre', onclick: agir(async () => {
          const r = await ecrire('session_creer', { nature: nature.value, client: client.value, version: version.value, designation: designation.value, date: debut.value, dateFin: fin.value, duree: duree.value, modalite: modalite.value, lieu: lieuL.value, montant: montant.value, financeur: financeur.value, objectifBpf: objectif.value, sousTraitance: sous.value });
          await ouvrirSession(r.session);
        }) }, 'Créer la session sans devis'));
    }) }, 'Session complète sans devis');
    const pilotage = h('button', { id: 'pilotage', onclick: agir(() => ouvrirPilotage('' + new Date().getFullYear())) }, 'Pilotage');
    const tableau = await appel('c_cockpit');
    const barre = h('div', { class: 'ligne entre', id: 'barre-compte' }, h('span', { class: 'note' }, moi ? `${moi.nom} · ${window.bsmRole(moi.role)}` : ''), h('span', { class: 'ligne' },
      moi && moi.role === 'administrateur' ? h('button', { class: 'sec', id: 'comptes', onclick: agir(() => window.bsmComptes({ h, appel, agir, app, message, dire, puce, retour: accueil })) }, 'Comptes') : null,
      moi && !moi.amorcage ? h('button', { class: 'sec', id: 'deconnexion', onclick: agir(quitter) }, 'Se déconnecter') : null));
    app.replaceChildren(barre, veille, carteAFaire(tableau, { commerce, qualite }), h('div', { class: 'card', id: 'carte-sessions' }, h('div', { class: 'ligne entre' }, h('h2', {}, 'Sessions'), pilotage, commerce, gestion, documents, qualite),
      listeSessions(tableau.sessions)),
      h('div', { class: 'card' }, h('h2', {}, 'Nouvelle session fictive'), h('div', { class: 'ligne' }, lieu, date,
        h('button', { id: 'creer-session', onclick: agir(async () => { const r = await ecrire('session_creer', { lieu: lieu.value, date: date.value }); await ouvrirSession(r.session); }) }, 'Créer')), ouvrirLibre, sansDevis), message);
  }

  const fr = d => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const euros = v => Number(v || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const tuile = (libelle, valeur, note) => h('div', { class: 'bloc' }, h('p', { class: 'note' }, libelle), h('strong', {}, valeur), note ? h('p', { class: 'note' }, note) : null);
  function carteAFaire(t, boutons) {
    const x = t.tuiles, aller = a => () => {
      if (a.session) return ouvrirSession(a.session);
      if (a.ecran === 'commerce') return boutons.commerce.click();
      if (a.ecran === 'adr') return window.bsmAdr({ h, appel, agir, alea, app, message, dire, puce, retour: accueil });
      document.getElementById('carte-sessions').scrollIntoView();
    };
    return h('div', { class: 'card', id: 'a-faire' }, h('h2', {}, 'À faire maintenant'),
      t.afaire.length ? t.afaire.map(a => h('div', { class: 'ligne entre element' }, h('span', {}, puce(a.niveau, a.titre), ' ', a.detail), h('button', { class: 'sec', onclick: aller(a) }, a.action))) : h('p', { class: 'note' }, 'Rien d’urgent.'),
      h('div', { class: 'ligne' }, tuile('CA facturé (année)', euros(x.facture), 'encaissé ' + euros(x.encaisse)), tuile('Reste à encaisser', euros(x.reste), x.retard ? 'dont en retard ' + euros(x.retard) : ''),
        tuile('Devis en attente', String(x.devisAttente), x.conversion === null ? '' : 'conversion ' + x.conversion + ' %'), tuile('Sessions à préparer', String(x.aPreparer)), tuile('À clôturer', String(x.aCloturer)), tuile('Réalisées (année)', String(x.realisees), x.heures + ' h')));
  }
  function listeSessions(sessions) {
    const groupes = [['maintenant', 'À clôturer / à traiter maintenant'], ['historique', 'À clôturer — dossiers historiques (statut Réalisée, clôture non enregistrée)'], ['venir', 'À venir / à préparer'], ['fin', 'Terminées / clôturées / archivées']];
    const zone = h('div', {}), recherche = h('input', { type: 'search', id: 'sessions-recherche', placeholder: 'Rechercher une session, un client, un programme', 'aria-label': 'Rechercher' });
    const dessinerListe = () => {
      const t = recherche.value.trim().toLowerCase();
      zone.replaceChildren(...groupes.map(([cle, titre]) => {
        const l = sessions.filter(s => s.groupe === cle && (!t || [s.code, s.client, s.programme, s.lieu, s.statut].join(' ').toLowerCase().includes(t)));
        if (cle === 'fin') l.reverse();
        return l.length ? h('details', cle === 'fin' && !t ? {} : { open: true }, h('summary', {}, `${titre} (${l.length})`), h('div', { class: 'liste' }, l.map(s => h('button', { onclick: () => ouvrirSession(s.id) },
          h('span', {}, `${s.code} · ${s.client || s.lieu || ''}${s.programme ? ' · ' + s.programme : ''}`), h('span', {}, `${fr(s.debut)} · ${s.cloturee ? 'Clôturée' : s.archivee ? 'Archivée' : s.statut || '—'} · ${s.inscrits} inscrit(s)${s.preparation === null ? '' : ' · prêt à ' + s.preparation + ' %'}`))))) : null;
      }).filter(Boolean));
    };
    recherche.addEventListener('input', dessinerListe); dessinerListe();
    return h('div', {}, recherche, zone);
  }
  async function ouvrirPilotage(annee) {
    clearInterval(minuteur);
    const p = await appel('c_pilotage', { annee });
    const choix = h('select', { id: 'pilotage-annee', 'aria-label': 'Année' }, p.annees.map(a => h('option', { value: a }, a)), h('option', { value: '' }, 'Toutes les années'));
    choix.value = annee; choix.addEventListener('change', () => ouvrirPilotage(choix.value).catch(e => dire(e.message, true)));
    app.replaceChildren(h('div', { class: 'card', id: 'carte-pilotage' }, h('button', { class: 'sec', id: 'retour-pilotage', onclick: accueil }, '← Sessions'), h('h1', {}, 'Pilotage'), message, choix,
      h('div', { class: 'ligne' }, tuile('CA facturé', euros(p.facture)), tuile('CA encaissé', euros(p.encaisse)), tuile('Reste à encaisser', euros(p.reste)), tuile('CA prévisionnel (devis acceptés)', euros(p.previsionnel)), tuile('CA formation', euros(p.formation)), tuile('CA conseil', euros(p.conseil))),
      h('h2', {}, 'Activité'), h('div', { class: 'ligne' }, tuile('Sessions réalisées', String(p.realisees), `${p.formations} formation(s), ${p.conseils} conseil(s)`), tuile('Heures de formation', p.heures + ' h'), tuile('À venir', String(p.aVenir), `${p.formationsAVenir} formation(s), ${p.heuresAVenir} h`)),
      h('h2', {}, 'CA facturé par mois'), h('table', {}, p.mois.filter(m => m.facture).map(m => h('tr', {}, h('td', {}, ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'][m.mois - 1]), h('td', {}, euros(m.facture)))))));
    dire('');
  }

  function montrerAlertes(zone, r) {
    const nouvelles = r.alertes.filter(a => !a.vue).length, d = r.dernier;
    zone.replaceChildren(...[h('h2', {}, 'Rapprochement quotidien'),
      h('p', {}, puce(r.alertes.length ? (nouvelles ? 'err' : 'att') : 'ok', r.alertes.length ? `${r.alertes.length} anomalie(s) ouverte(s), dont ${nouvelles} non lue(s)` : 'Aucune anomalie ouverte'), ' ',
        d ? `Dernier contrôle : ${d.fait_le.slice(0, 16)} UTC, ${d.controles} fichiers${d.drive_ok ? '' : ', Drive illisible'}.` : 'Aucun contrôle effectué.'),
      r.retard ? h('p', {}, puce('att', 'Pas de contrôle quotidien complet depuis plus de 26 h')) : null,
      nouvelles ? h('ul', {}, r.alertes.filter(a => !a.vue).slice(0, 20).map(a => h('li', {}, a.detail))) : null,
      h('div', { class: 'ligne' }, h('button', { class: 'sec', id: 'rapprocher', onclick: agir(async () => montrerAlertes(zone, await appel('rapprocher'))) }, 'Contrôler maintenant'),
        nouvelles ? h('button', { class: 'sec', id: 'vues', onclick: agir(async () => montrerAlertes(zone, await appel('alertes_vues'))) }, 'Marquer comme lues') : null)].filter(Boolean));
  }

  async function ouvrirSession(id) {
    courant = id; dernier = ''; lienPdf = null; avis = ''; clearInterval(minuteur); await dessiner();
    minuteur = setInterval(() => { if (!document.hidden && voile.hidden && !(document.activeElement && document.activeElement.matches('input'))) dessiner().catch(e => dire(e.message, true)); }, 3000);
  }

  async function dessiner() {
    const sid = courant, d = await appel('jour', { sessionRecordId: sid });
    const empreinte = JSON.stringify(d); if (sid !== courant || empreinte === dernier) return; dernier = empreinte;
    const actives = d.presences.filter(p => p.statut !== 'REFUSE');
    const prenom = champ('prenom', { placeholder: 'Prénom' }), nom = champ('nom', { placeholder: 'Nom (fictif)' });
    const ajouter = (p, n, confirme) => ecrire('participant', { sessionRecordId: sid, prenom: p, nom: n, confirmDuplicate: confirme });
    const libelle = champ('libelle', { placeholder: 'Libellé' }, 'Matin'), debut = champ('debut', { type: 'time' }, '09:00'), fin = champ('fin', { type: 'time' }, '12:30'), pedagogiques = champ('pedagogiques', { type: 'number', min: '0', step: '0.25', placeholder: 'Heures pédagogiques', 'aria-label': 'Heures pédagogiques' }, '');
    const etatCreneau = (c, action) => agir(async () => { await ecrire('creneau_etat', { creneau: c.id, action }); await dessiner(); });
    app.replaceChildren(
      h('div', { class: 'card' }, h('div', { class: 'ligne entre' }, h('button', { class: 'sec', onclick: accueil }, '← Sessions'), h('button', { id: 'dossier-ops', class: 'sec', onclick: agir(async () => { clearInterval(minuteur); await window.bsmDossier(sid, { h, appel, agir, alea, app, message, dire, puce, retour: () => ouvrirSession(sid), ouvrir: ouvrirSession }); }) }, 'Participants et horaires'), h('button', { id: 'transmissions', onclick: agir(async () => { clearInterval(minuteur); await window.bsmTransmissions({ session: sid, titre: 'Transmissions · ' + d.session.code }, { h, appel, agir, alea, app, message, dire, puce, retour: () => ouvrirSession(sid) }); }) }, 'Transmissions et dossier'), h('button', { id: 'suivi', onclick: () => { clearInterval(minuteur); window.bsmSuivi(sid, { h, appel, agir, alea, app, voile, message, dire, puce, retour: () => ouvrirSession(sid) }); } }, 'Questionnaires et clôture'), h('span', { id: 'file' }, puce(d.file.echec ? 'err' : d.file.attente ? 'att' : 'ok', `File de preuves : ${d.file.attente} en attente, ${d.file.echec} en échec`))),
        h('h1', {}, d.session.code), h('p', {}, `${d.session.lieu || ''} · ${d.session.debut || ''}`), message),
      h('div', { class: 'card' }, h('h2', {}, 'Créneaux'), d.creneaux.map(c => {
        const signes = actives.filter(p => p.creneau === c.id).length;
        return h('div', { class: 'ligne entre' }, h('span', {}, h('strong', {}, c.libelle), ` ${String(c.debut || '').slice(0, 5)}–${String(c.fin || '').slice(0, 5)} `, puce(c.statut === 'Ouvert' ? 'att' : c.statut === 'Validée' ? 'ok' : '', c.statut), ` ${signes}/${d.participants.length} signé(s)`),
          h('span', { class: 'ligne' },
            c.statut === 'Ouvert' ? h('button', { onclick: () => montrerQr(c) }, 'QR code') : null,
            c.statut === 'Ouvert' ? h('button', { class: 'sec', onclick: etatCreneau(c, 'fermer') }, 'Fermer') : null,
            c.statut !== 'Ouvert' && c.statut !== 'Validée' ? h('button', { onclick: etatCreneau(c, 'ouvrir') }, 'Ouvrir') : null,
            c.statut === 'Fermé' ? h('button', { class: 'sec', onclick: etatCreneau(c, 'valider') }, 'Valider') : null));
      }), h('div', { class: 'ligne' }, libelle, debut, fin, pedagogiques, h('button', { class: 'sec', id: 'creer-creneau', onclick: agir(async () => { await ecrire('creneau_creer', { sessionRecordId: sid, date: d.session.debut, libelle: libelle.value, debut: debut.value, fin: fin.value, duree: pedagogiques.value }); await dessiner(); }) }, 'Ajouter un créneau'))),
      h('div', { class: 'card' }, h('h2', {}, `Participants (${d.participants.length})`), h('div', { class: 'defile' }, h('table', {},
        h('tr', {}, h('th', {}, 'Nom'), d.creneaux.map(c => h('th', {}, c.libelle))),
        d.participants.map(p => h('tr', {}, h('td', {}, `${p.prenom} ${p.nom}`), d.creneaux.map(c => {
          const pr = actives.find(x => x.ins === p.ins && x.creneau === c.id);
          if (!pr) return h('td', {}, '—');
          const [cl, texte] = PREUVE[pr.preuve] || PREUVE.inconnue;
          return h('td', {}, `${pr.statut === 'VALIDE' ? 'Validé' : 'Signé'} ${String(pr.heure).slice(11, 16)} UTC `, puce(cl, texte), ' ', c.statut !== 'Validée' ? h('button', { class: 'sec', onclick: () => demanderRefus(pr, p) }, 'Refuser') : null);
        }))))),
        h('div', { class: 'ligne' }, prenom, nom, h('button', { class: 'sec', id: 'ajouter', onclick: async ev => {
          const b = ev.currentTarget, p0 = prenom.value, n0 = nom.value; b.disabled = true;
          const fini = async () => { saisie.prenom = saisie.nom = ''; dernier = ''; dire(''); await dessiner(); };
          try { await ajouter(p0, n0, false); await fini(); }
          catch (e) { if (e.type === 'CONFIRMATION_REQUISE') message.replaceChildren(e.message.split('|').pop() + ' ', h('button', { id: 'confirmer', onclick: agir(async () => { await ajouter(p0, n0, true); await fini(); }) }, 'Ajouter quand même')); else dire(e.message, true); }
          finally { b.disabled = false; }
        } }, 'Ajouter'),
          h('button', { class: 'sec', id: 'ajouter10', onclick: agir(async () => { const base = d.participants.length; for (let i = 1; i <= 10; i++) { await ajouter('Essai', 'Fictif ' + String(base + i).padStart(2, '0'), false); dire(i + '/10'); } await dessiner(); }) }, '+10 fictifs'))),
      h('div', { class: 'card' }, h('h2', {}, 'Feuille d’émargement'),
        d.feuille ? h('p', { id: 'etat-feuille' }, puce(d.feuille.etat === 'archivee' ? 'ok' : d.feuille.etat === 'echec' ? 'err' : 'att', d.feuille.etat === 'archivee' ? 'Dernière feuille archivée dans Drive (PDF)' : d.feuille.etat === 'echec' ? 'Dernière feuille NON archivée : nouvel essai automatique' : 'Archivage en attente'), ' ', puce(d.feuille.definitive ? 'ok' : 'att', d.feuille.definitive ? 'Définitive' : 'Provisoire'), ` ${d.feuille.nom || d.feuille.empreinte.slice(0, 12)}`) : h('p', { class: 'note' }, 'Aucune feuille produite.'),
        h('div', { class: 'ligne' }, h('button', { id: 'feuille', onclick: agir(async () => { const r = await appel('feuille', { sessionRecordId: sid }); const octets = Uint8Array.from(atob(r.pdf), c => c.charCodeAt(0)); lienPdf = URL.createObjectURL(new Blob([octets], { type: 'application/pdf' })); nomPdf = r.nom; avis = r.definitive ? '' : 'Feuille PROVISOIRE : ' + r.raisons.join(' ; '); dernier = ''; await dessiner(); if (r.etat !== 'archivee') throw new Error('Feuille produite mais NON archivée : ' + (r.erreur || r.etat)); }) }, 'Produire et archiver la feuille'),
          h('button', { class: 'sec', id: 'controle', onclick: agir(async () => { const r = await appel('controle', { sessionRecordId: sid }); const dr = r.drive; avis = (r.definitive ? 'Contrôles conformes.' : 'Écarts : ' + r.raisons.join(' ; ') + '.') + (dr.erreur ? ' Drive injoignable.' : ` Drive : ${dr.controles} fichiers vérifiés, ${dr.absents} absent(s), ${dr.differents} différent(s), ${dr.doubles} en double.`); dernier = ''; await dessiner(); }) }, 'Contrôler l’intégrité'),
          h('button', { class: 'sec', id: 'papier', onclick: agir(async () => { const r = await appel('papier', { sessionRecordId: sid }); lienPdf = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.pdf), c => c.charCodeAt(0))], { type: 'application/pdf' })); nomPdf = r.nom; avis = 'Feuille papier de secours ' + r.ref + ' : à imprimer et signer à la main.'; dernier = ''; await dessiner(); }) }, 'Feuille papier de secours')),
        avis ? h('p', { class: 'note', id: 'avis' }, avis) : null,
        lienPdf ? h('p', {}, h('a', { href: lienPdf, download: nomPdf }, 'Télécharger le PDF')) : null));
  }

  function demanderRefus(presence, p) {
    const motif = h('input', { placeholder: 'Motif du refus', id: 'motif' });
    voile.replaceChildren(h('h2', {}, `Refuser la signature de ${p.prenom} ${p.nom} ?`), h('p', {}, 'La signature refusée reste conservée ; la personne pourra signer de nouveau.'), motif,
      h('div', { class: 'ligne' }, h('button', { id: 'refuser', onclick: async () => { try { await ecrire('presence_refuser', { presence: presence.id, motif: motif.value }); voile.hidden = true; dernier = ''; await dessiner(); } catch (e) { motif.value = ''; motif.placeholder = e.message; } } }, 'Refuser'), h('button', { class: 'sec', onclick: () => { voile.hidden = true; } }, 'Annuler')));
    voile.hidden = false;
  }
  function montrerQr(c) {
    const url = new URL('emarger.html', location.href).href + '#c=' + c.jeton, canvas = document.createElement('canvas');
    window.qrDessiner(canvas, url, Math.min(innerWidth, innerHeight) * .8);
    voile.replaceChildren(h('h2', {}, `${c.libelle} : scannez pour signer`), canvas, h('a', { href: url, id: 'lien-emargement', target: '_blank', rel: 'noopener' }, 'Ouvrir la page de signature'), h('button', { class: 'sec', onclick: () => { voile.hidden = true; } }, 'Fermer'));
    voile.hidden = false;
  }

  const connexion = invitation => window.bsmConnexion({ h, appel, agir, app, message, dire, invitation, entrer: async jeton => { localStorage.setItem('bsm-recette-op', jeton); dire(''); await demarrer(); } });
  async function quitter() {
    clearInterval(minuteur);
    await appel('a_deconnexion').catch(() => {});
    localStorage.removeItem('bsm-recette-op'); moi = null; connexion();
  }
  async function demarrer() {
    app.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'note' }, 'Chargement…')));
    moi = await appel('a_moi');
    await accueil();
  }
  const activation = location.hash.match(/activer=([a-f0-9]{48})/);
  if (activation) { connexion(activation[1]); return; }
  if (!jetonOp()) { connexion(); return; }
  demarrer().catch(e => {
    if (e.code === 401) { localStorage.removeItem('bsm-recette-op'); connexion(); setTimeout(() => dire('Session expirée : reconnectez-vous.')); return; }
    app.replaceChildren(h('div', { class: 'card' }, h('h1', {}, 'Accès impossible'), h('p', {}, e.message)));
  });
})();
