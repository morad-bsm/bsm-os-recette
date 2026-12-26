// Commercial et facturation (recette) : prospect → devis → signature → session → convention → facture → règlement → solde. Aucun envoi.
(() => {
  const fr = d => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const eur = v => (Number(v) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const NATURES = ['Formation', 'Conseil', 'Logement stagiaires', 'Restauration stagiaires', 'Documents pédagogiques', 'Déplacement formateur', 'Location de salle aménagée', 'Ingénierie', 'Matériel', 'Autre'];
  const STATUTS = { BROUILLON: ['att', 'Brouillon'], EMISE: ['att', 'Émise'], PAYEE_PARTIELLE: ['att', 'Payée en partie'], PAYEE_TOTALE: ['ok', 'Soldée'], EN_RETARD: ['err', 'En retard'], ANNULEE_PAR_AVOIR: ['', 'Annulée par avoir'] };

  window.bsmCommerce = async function (o) {
    const { h, appel, agir, alea, app, message, dire, puce, retour, ouvrir } = o;
    const action = (nom, input, devisRecordId) => appel('c_action', { action: nom, input, devisRecordId, reqId: 'PF-' + alea() });
    const champ = (libelle, x) => h('label', { class: 'note-ligne' }, h('span', {}, libelle), x);
    const saisie = (attrs, v) => { const x = h('input', attrs); if (v !== undefined && v !== null) x.value = v; return x; };
    const choix = (liste, v, attrs = {}) => { const s = h('select', attrs, liste.map(c => h('option', { value: c[0] }, c[1]))); s.value = v ?? ''; if (s.selectedIndex < 0) s.selectedIndex = 0; return s; };
    const bouton = (texte, f, attrs = {}) => h('button', { ...attrs, onclick: agir(f) }, texte);
    const etat = s => puce(...(STATUTS[s] || [s === 'Accepté' || s === 'SIGNE' ? 'ok' : 'att', s === 'SIGNE' ? 'Signé' : s === 'EN_SIGNATURE' ? 'Envoyé pour signature' : s]));
    const lien = (url, texte) => (url ? h('a', { href: url, target: '_blank', rel: 'noopener' }, texte) : null);
    const carte = (...x) => h('div', { class: 'card' }, ...x);
    const afficher = (...cartes) => { app.replaceChildren(...cartes.filter(Boolean)); };
    let ref = null;
    const references = async () => (ref = await appel('c_ref'));

    async function accueil() {
      const d = await appel('c_liste'), s = d.soldes;
      const p = {}; for (const [k, l] of [['organisation', 'Organisation'], ['prenom', 'Prénom'], ['nom', 'Nom'], ['email', 'Courriel fictif (@exemple.invalid)'], ['besoin', 'Demande / besoin']]) p[k] = saisie({ id: 'p-' + k, placeholder: l, 'aria-label': l });
      const ouvrirDevis = x => h('button', { class: 'sec plein', onclick: agir(() => dossier(x.id)) }, h('span', {}, `${x.code} · ${x.client} · ${eur(x.montant)} `), etat(x.statut));
      afficher(
        carte(h('button', { class: 'sec', id: 'retour-commerce', onclick: retour }, '← Sessions'), h('h1', {}, 'Commercial et facturation'),
          h('p', {}, puce('', 'Facturé net ' + eur(s.facture)), ' ', puce('ok', 'Encaissé ' + eur(s.encaisse)), ' ', puce(s.reste ? 'att' : 'ok', 'Reste à payer ' + eur(s.reste)), ' ', s.tropPercu ? puce('err', 'Trop-perçu ' + eur(s.tropPercu)) : null), message),
        carte(h('h2', {}, 'Prospects et demandes'),
          d.prospects.map(x => h('div', { class: 'ligne entre element' }, h('span', {}, `${x.code} · ${x.organisation}${x.besoin ? ' — ' + x.besoin : ''}`),
            bouton('Préparer un devis', async () => { const c = await action('client_prospect', { recordId: x.id }); await devisForm({ clientId: c.id }); }, { class: 'sec' }))),
          h('details', { id: 'prospect-nouveau' }, h('summary', {}, 'Nouveau prospect'), h('div', { class: 'ligne' }, Object.values(p)),
            bouton('Enregistrer le prospect', async () => { await action('prospect', Object.fromEntries(Object.entries(p).map(([k, x]) => [k, x.value]))); await accueil(); }, { id: 'creer-prospect' }))),
        carte(h('div', { class: 'ligne entre' }, h('h2', {}, 'Devis'), bouton('Nouveau devis', () => devisForm({}), { id: 'nouveau-devis' })), d.devis.map(ouvrirDevis)),
        carte(h('h2', {}, 'Factures, avoirs et restes à payer'),
          d.factures.length ? d.factures.map(f => h('button', { class: 'sec plein', onclick: agir(() => dossier(f.devisId)) }, h('span', {}, `${f.id} · ${f.client} · ${f.type === 'AVOIR' ? '− ' : ''}${eur(f.ttc)}${f.reste ? ' · reste ' + eur(f.reste) : ''} `), etat(f.statut))) : h('p', { class: 'note' }, 'Aucune facture.')));
    }

    async function devisForm({ clientId, dv }) {
      const [d] = await Promise.all([appel('c_liste'), references()]);
      const client = choix(d.clients.map(c => [c.id, c.nom]), clientId, { id: 'd-client' });
      const date = saisie({ type: 'date', id: 'd-date' }, dv?.datePrestation), lieu = saisie({ id: 'd-lieu', placeholder: 'Lieu' }, dv ? dv.lieuFormation : 'Salle de recette'), com = saisie({ id: 'd-commentaire', placeholder: 'Commentaire' }, dv?.commentaire);
      const zone = h('div', {});
      const lignes = [];
      const options = () => [h('option', { value: '' }, '— programme —'), ...ref.versions.map(v => h('option', { value: v.id }, v.libelle))];
      const ajouter = (l = {}) => {
        const x = { recordId: l.recordId, nature: choix(NATURES.map(n => [n, n]), l.nature || 'Formation', { 'aria-label': 'Nature' }), version: h('select', { 'aria-label': 'Programme', class: 'd-programme' }, options()),
          designation: saisie({ placeholder: 'Désignation', 'aria-label': 'Désignation', class: 'd-designation' }, l.designation), quantite: saisie({ type: 'number', step: '0.01', min: '0', 'aria-label': 'Quantité' }, l.quantite ?? 1),
          prix: saisie({ type: 'number', step: '0.01', min: '0', 'aria-label': 'Prix unitaire HT', class: 'd-prix' }, l.prix), remise: saisie({ type: 'number', step: '0.01', min: '0', 'aria-label': 'Remise en euros' }, l.remise ?? 0) };
        x.version.value = l.versionRecordId || '';
        const bloc = h('div', { class: 'bloc ligne-devis' }, h('div', { class: 'ligne' }, x.nature, x.version), h('div', { class: 'ligne' }, x.designation), champ('Quantité', x.quantite), champ('Prix unitaire HT', x.prix), champ('Remise (€)', x.remise),
          h('button', { class: 'sec', onclick: () => { lignes.splice(lignes.indexOf(x), 1); bloc.remove(); } }, 'Retirer'));
        lignes.push(x); zone.append(bloc);
      };
      (dv ? dv.lignes : [{}]).forEach(ajouter);
      const corps = () => ({ recordId: dv?.recordId, clientId: client.value, datePrestation: date.value, lieuFormation: lieu.value, commentaire: com.value,
        lines: lignes.map(x => ({ recordId: x.recordId, nature: x.nature.value, designation: x.designation.value, quantite: Number(x.quantite.value), prix: Number(x.prix.value), remise: Number(x.remise.value),
          versionRecordId: x.nature.value === 'Formation' ? x.version.value : '' })) });
      dire('');
      afficher(carte(h('button', { class: 'sec', onclick: agir(accueil) }, '← Commercial'), h('h1', {}, dv ? 'Modifier ' + dv.id : 'Nouveau devis'), message,
        champ('Client', client), champ('Date de prestation', date), champ('Lieu', lieu), com, zone,
        h('div', { class: 'ligne' }, h('button', { class: 'sec', id: 'ajouter-ligne', onclick: () => ajouter() }, 'Ajouter une ligne'),
          bouton('Enregistrer le devis', async () => { const r = await action(dv ? 'devis_modifier' : 'devis_creer', corps()); await dossier(r.recordId); }, { id: 'enregistrer-devis' })),
        h('details', { id: 'programme-fictif' }, h('summary', {}, 'Créer un programme fictif de 14 h'), bouton('Créer', async () => {
          const p = await action('programme', { id: 'REC-' + alea().slice(0, 6), nom: 'Programme fictif de recette' });
          await action('version', { formationRecordId: p.recordId, numero: '1.0', duree: 14, objectifs: 'O1 — Objectif fictif de recette' });
          await references();
          for (const x of lignes) { const v = x.version.value; x.version.replaceChildren(...options()); x.version.value = v; }
        }, { class: 'sec', id: 'creer-programme' }))));
    }

    async function dossier(id) {
      const [d, liste] = await Promise.all([appel('c_dossier', { devisRecordId: id }), appel('c_liste'), references()]);
      const dv = d.devis, c = d.client, ici = () => dossier(id);
      const faire = async (nom, input) => { const r = await action(nom, input, id); await ici(); if (r.pdfEnAttente) dire('PDF non produit : ' + r.pdfEnAttente, true); return r; };
      const pdf = async () => { await appel('c_pdf', { devisRecordId: id }); await ici(); };
      const doc = dv.documents[0];

      const blocDevis = carte(h('button', { class: 'sec', id: 'retour-dossier-commerce', onclick: agir(accueil) }, '← Commercial'),
        h('div', { class: 'ligne entre' }, h('h1', {}, dv.id + ' · ' + c.nom), etat(dv.statut)), message,
        dv.lignes.map(l => h('p', { class: 'element' }, `${l.designation} — ${l.quantite} × ${eur(l.prix)}${l.remise ? ' − ' + eur(l.remise) : ''} = ${eur(l.montant)}`)),
        h('p', {}, h('strong', {}, 'Total HT = TTC : ' + eur(dv.total)), ' · valable jusqu’au ' + fr(dv.validite)),
        h('p', {}, lien(doc?.lien, 'PDF du devis'), doc?.statut === 'SIGNE' ? ' · signé le ' + fr(doc.signature) : null),
        h('div', { class: 'ligne' },
          dv.statut === 'Brouillon' ? [bouton('Modifier', () => devisForm({ dv, clientId: c.recordId }), { class: 'sec', id: 'modifier' }), bouton('Consigner l’envoi (simulé)', () => faire('devis_statut', { recordId: id, statut: 'Envoyé' }), { id: 'devis-envoye' })] : null,
          ['Envoyé', 'Accepté'].includes(dv.statut) && !doc ? bouton('Produire le PDF', pdf) : null,
          doc && doc.statut !== 'SIGNE' && ['Envoyé', 'Accepté'].includes(dv.statut) ? bouton('Enregistrer le devis signé (simulé)', () => faire('devis_signe', { quoteRecordId: id }), { id: 'devis-signe' }) : null,
          dv.statut === 'Envoyé' ? [bouton('Refusé', () => faire('devis_statut', { recordId: id, statut: 'Refusé' }), { class: 'sec' }), bouton('Expiré', () => faire('devis_statut', { recordId: id, statut: 'Expiré' }), { class: 'sec' })] : null,
          bouton('Dupliquer (révision)', async () => { const r = await action('devis_dupliquer', { recordId: id }); await dossier(r.recordId); }, { class: 'sec', id: 'dupliquer' })));

      const k = {}; for (const [n, l] of [['name', 'Raison sociale'], ['siret', 'SIRET fictif'], ['adresse', 'Adresse'], ['cp', 'Code postal'], ['ville', 'Ville']]) k[n] = saisie({ 'aria-label': l, placeholder: l, id: 'k-' + n }, n === 'name' ? c.nom : c[n]);
      const type = choix(['Entreprise', 'OPCO', 'Fonds publics', 'Particulier', 'Autre OF'].map(t => [t, t]), c.type || 'Entreprise', { 'aria-label': 'Type' });
      const s = {}; for (const [n, l] of [['prenom', 'Prénom'], ['nom', 'Nom'], ['fonction', 'Fonction'], ['email', 'Courriel fictif']]) s[n] = saisie({ 'aria-label': l, placeholder: l, id: 's-' + n });
      const prospect = liste.prospects.find(p => p.clientId === c.recordId);
      const blocClient = carte(h('h2', {}, 'Client'), h('p', {}, puce('', c.statut || 'Sans statut'), ' ', d.signataire ? 'Signataire : ' + d.signataire.nom : puce('att', 'Aucun signataire')),
        prospect && c.statut === 'Prospect' && dv.statut === 'Accepté' ? bouton('Convertir en client actif', () => faire('client_convertir', { recordId: prospect.id }), { id: 'convertir' }) : null,
        h('details', { id: 'client-fiche' }, h('summary', {}, 'Coordonnées'), h('div', { class: 'ligne' }, Object.values(k), type),
          bouton('Enregistrer', () => faire('client_modifier', { recordId: c.recordId, type: type.value, ...Object.fromEntries(Object.entries(k).map(([n, x]) => [n, x.value])) }), { class: 'sec', id: 'enregistrer-client' })),
        h('details', { id: 'client-signataire' }, h('summary', {}, 'Ajouter un signataire'), h('div', { class: 'ligne' }, Object.values(s)),
          bouton('Ajouter', () => faire('contact', { clientRecordId: c.recordId, roles: ['Signataire'], ...Object.fromEntries(Object.entries(s).map(([n, x]) => [n, x.value])) }), { class: 'sec', id: 'ajouter-signataire' })));

      const sansSession = dv.lignes.filter(l => !l.sessionId && ['Formation', 'Conseil'].includes(l.nature));
      let creation = null;
      if (dv.statut === 'Accepté' && doc?.statut === 'SIGNE' && sansSession.length) {
        const ligne = choix(sansSession.map(l => [l.recordId, l.designation]), sansSession[0].recordId, { 'aria-label': 'Prestation' });
        const debut = saisie({ type: 'date', id: 'x-debut' }, dv.datePrestation), fin = saisie({ type: 'date', id: 'x-fin' }, dv.datePrestation), duree = saisie({ type: 'number', id: 'x-duree', min: '0' }, 14), lieu = saisie({ id: 'x-lieu' }, dv.lieuFormation);
        const modalite = choix(['Présentiel', 'Distanciel', 'Hybride'].map(m => [m, m]), 'Présentiel', { 'aria-label': 'Modalité' });
        creation = h('div', { class: 'bloc' }, champ('Prestation', ligne), champ('Début', debut), champ('Fin', fin), champ('Durée (h)', duree), champ('Lieu', lieu), champ('Modalité', modalite),
          bouton('Créer la session', () => faire('session_creer', { quoteRecordId: id, lineRecordId: ligne.value, dateDebut: debut.value, dateFin: fin.value || debut.value, duree: Number(duree.value), lieu: lieu.value, modalite: modalite.value }), { id: 'creer-session-devis' }));
      }
      const blocSession = x => {
        const conv = x.convention, prenom = saisie({ placeholder: 'Prénom', 'aria-label': 'Prénom du participant', id: 'x-prenom' }), nom = saisie({ placeholder: 'Nom', 'aria-label': 'Nom du participant', id: 'x-nom' });
        const formateur = choix([['', '— formateur —']].concat(ref.formateurs.map(f => [f.id, f.nom])), x.formateurId, { 'aria-label': 'Formateur' });
        const f = d.factures.find(y => y.type !== 'AVOIR'), ouverte = x.statut !== 'Annulée' && !x.cloturee;
        return h('div', { class: 'bloc' }, h('div', { class: 'ligne entre' }, h('strong', {}, `${x.id} · ${fr(x.debut)} · ${x.lieu}`), etat(x.statut)),
          h('p', { class: 'note' }, x.participants.length + ' participant(s) : ' + x.participants.map(p => p.prenom + ' ' + p.nom).join(', ')),
          ouverte ? h('div', { class: 'ligne' }, prenom, nom, bouton('Inscrire', () => faire('participant', { sessionRecordId: x.recordId, prenom: prenom.value, nom: nom.value }), { class: 'sec', id: 'inscrire' })) : null,
          ouverte && ref.formateurs.length ? h('div', { class: 'ligne' }, formateur, bouton('Affecter', () => faire('formateur', { sessionRecordId: x.recordId, trainerRecordId: formateur.value }), { class: 'sec' })) : null,
          h('p', {}, 'Convention : ', conv ? [etat(conv.statut === 'BROUILLON' ? 'À envoyer' : conv.statut), ' v' + conv.version + ' ', lien(conv.lien, 'PDF')] : puce('att', 'non produite')),
          h('div', { class: 'ligne' },
            conv?.statut !== 'SIGNE' && x.statut !== 'Annulée' ? bouton(conv ? 'Actualiser la convention' : 'Produire la convention', async () => { await appel('c_convention', { devisRecordId: id, sessionRecordId: x.recordId }); await ici(); }, { class: 'sec', id: 'convention' }) : null,
            conv && conv.statut === 'BROUILLON' ? bouton('Consigner l’envoi (simulé)', () => faire('convention_suivi', { documentRecordId: conv.recordId, etape: 'envoyee' }), { id: 'convention-envoyee' }) : null,
            conv && conv.statut === 'EN_SIGNATURE' ? bouton('Retour signé (simulé)', () => faire('convention_suivi', { documentRecordId: conv.recordId, etape: 'signee' }), { id: 'convention-signee' }) : null,
            !f ? bouton('Préparer la facture', () => faire('facture_brouillon', { sessionRecordId: x.recordId }), { id: 'facture-brouillon' }) : null,
            bouton('Dossier de session', () => ouvrir(x.recordId), { class: 'sec', id: 'dossier-session' }),
            ouverte && x.statut !== 'Réalisée' ? bouton('Annuler la session', () => faire('session_annuler', { sessionRecordId: x.recordId }), { class: 'sec' }) : null));
      };
      const blocSessions = carte(h('h2', {}, 'Sessions et conventions'), d.sessions.map(blocSession), creation || (d.sessions.length ? null : h('p', { class: 'note' }, 'La session se crée après enregistrement du devis signé.')));

      const blocFacture = f => {
        const montant = saisie({ type: 'number', step: '0.01', min: '0', class: 'montant', 'aria-label': 'Montant du règlement' }, f.reste || '');
        const mode = choix(['VIREMENT', 'CHEQUE', 'CARTE', 'ESPECES', 'AUTRE'].map(m => [m, m]), 'VIREMENT', { 'aria-label': 'Mode' });
        const motif = saisie({ placeholder: 'Motif de l’avoir', 'aria-label': 'Motif', class: 'motif' }), partiel = saisie({ type: 'number', step: '0.01', min: '0', placeholder: 'Montant (vide = total)', 'aria-label': 'Montant de l’avoir', class: 'partiel' });
        const emise = !['BROUILLON', 'ERREUR_EMISSION'].includes(f.statut);
        return h('div', { class: 'bloc facture' }, h('div', { class: 'ligne entre' }, h('strong', {}, `${f.type === 'AVOIR' ? 'Avoir' : 'Facture'} ${f.id}`), etat(f.statut)),
          h('p', {}, eur(f.ttc), f.type !== 'AVOIR' && emise ? ` · réglé ${eur(f.paye)} · avoirs ${eur(f.avoirs)} · reste ${eur(f.reste)} ` : ' ', f.tropPercu ? puce('err', 'trop-perçu ' + eur(f.tropPercu)) : null, ' ', lien(f.pdf, 'PDF')),
          f.paiements.map(p => h('p', { class: 'note' }, `Règlement ${p.id} du ${fr(p.date)} : ${eur(p.montant)} (${p.mode})`)),
          !emise ? h('div', { class: 'ligne' }, bouton('Émettre (numéro définitif)', () => faire('facture_emettre', { factureRecordId: f.recordId }), { class: 'emettre' }),
            f.type !== 'AVOIR' ? bouton('Supprimer le brouillon', () => faire('facture_supprimer', { sessionRecordId: f.sessionId, factureRecordId: f.recordId }), { class: 'sec' }) : null) : null,
          emise && !f.pdf ? bouton('Produire le PDF', pdf, { class: 'sec' }) : null,
          f.reste ? h('div', { class: 'ligne' }, montant, mode, bouton('Enregistrer le règlement', () => faire('paiement', { factureRecordId: f.recordId, montant: Number(montant.value), mode: mode.value }), { class: 'payer' }),
            bouton('Consigner une relance (simulée)', () => faire('relance', { factureRecordId: f.recordId }), { class: 'sec relancer' })) : null,
          emise && f.type !== 'AVOIR' && f.statut !== 'ANNULEE_PAR_AVOIR' ? h('details', { class: 'avoir' }, h('summary', {}, 'Créer un avoir'), h('div', { class: 'ligne' }, motif, partiel,
            bouton('Préparer l’avoir', () => faire('avoir', { factureRecordId: f.recordId, motif: motif.value, montant: partiel.value }), { class: 'sec creer-avoir' }))) : null);
      };
      const blocFactures = carte(h('h2', {}, 'Facturation et règlements'), ref.fiscal ? null : h('p', {}, puce('err', 'Aucune configuration fiscale à ce jour : émission bloquée')),
        d.factures.length ? d.factures.map(blocFacture) : h('p', { class: 'note' }, 'La facture se prépare depuis la session.'),
        d.historique.length ? h('details', { id: 'historique' }, h('summary', {}, 'Historique'), d.historique.map(x => h('p', { class: 'note' }, `${x.date.slice(0, 16)} · ${x.action} · ${x.detail || ''}`))) : null);

      dire('');
      afficher(blocDevis, blocClient, blocSessions, blocFactures);
    }

    dire('');
    await accueil().catch(e => dire(e.message, true));
  };
})();
