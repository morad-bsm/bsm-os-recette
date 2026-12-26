// T4 — Participants, horaires et documents (recette). sid = null : bibliothèque Documents. Aucun envoi.
(() => {
  const fr = d => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const jour = () => new Date().toLocaleDateString('sv');
  const TAILLE_MAX = 4 * 1024 * 1024;
  const ouverts = new Set();   // volets dépliés, conservés d'un rafraîchissement à l'autre

  window.bsmDossier = async function (sid, o) {
    const { h, appel, agir, alea, app, message, dire, puce, retour } = o;
    const envoyer = (action, input) => appel('o_action', { action, sessionRecordId: sid || '', input, reqId: 'PF-' + alea() });
    const saisie = (attrs, v) => { const x = h('input', attrs); if (v !== undefined && v !== null) x.value = v; return x; };
    const choix = (liste, v, attrs = {}) => { const s = h('select', attrs, liste.map(c => h('option', { value: c[0] }, c[1]))); s.value = v ?? ''; if (s.selectedIndex < 0) s.selectedIndex = 0; return s; };
    const champ = (libelle, x) => h('label', { class: 'note-ligne' }, h('span', {}, libelle), x);
    const bouton = (texte, f, attrs = {}) => h('button', { ...attrs, onclick: agir(f) }, texte);
    const sec = (texte, f, attrs = {}) => bouton(texte, f, { class: 'sec', ...attrs });
    const case_ = (libelle, attrs = {}) => { const c = h('input', { type: 'checkbox', ...attrs }); return [c, h('label', { class: 'confirm' }, c, h('span', {}, libelle))]; };
    const volet = (id, titre, ...contenu) => {
      const d = h('details', { id, open: ouverts.has(id) }, h('summary', {}, titre), ...contenu);
      d.addEventListener('toggle', () => { if (d.open) ouverts.add(id); else ouverts.delete(id); });
      return d;
    };
    const carte = (...x) => h('div', { class: 'card' }, ...x);
    const element = (...x) => h('div', { class: 'ligne entre element' }, ...x);
    const lienDrive = (url, texte) => (/^https:\/\/(drive|docs)\.google\.com\//.test(url) ? h('a', { href: url, target: '_blank', rel: 'noopener' }, texte) : null);

    // Une action : écriture, rafraîchissement, puis message ; une demande de confirmation d'homonyme propose de rejouer.
    async function faire(action, input, texte = 'Enregistré.') {
      try {
        const r = await envoyer(action, input);
        await dessiner(); annoncer((r && r.avertissement) || texte);
        return r;
      } catch (e) {
        if (e.type !== 'CONFIRMATION_REQUISE') throw e;
        setTimeout(() => message.replaceChildren(e.message.split('|').pop() + ' ', bouton('Confirmer quand même', () => faire(action, { ...input, confirmDuplicate: true }, texte), { id: 'confirmer' })));
      }
    }

    const lireFichier = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => ko(new Error('Fichier illisible.')); r.readAsDataURL(f); });
    async function deposer(fichier, input) {
      const f = fichier.files && fichier.files[0];
      if (!f) throw new Error('Choisissez un fichier.');
      if (f.size > TAILLE_MAX) throw new Error('Fichier trop volumineux (4 Mo au maximum).');
      let r;
      try { r = await appel('o_deposer', { reqId: 'PF-' + alea(), input: { ...input, nom: f.name, contenu: await lireFichier(f) } }); }
      catch (e) { if (e.code === 413 && !/volumineux/.test(e.message)) throw new Error('Fichier refusé par la passerelle : trop volumineux.'); throw e; }
      await dessiner(); annoncer(r.deja ? 'Cette pièce était déjà au dossier.' : 'Pièce archivée et enregistrée.');
    }
    const champFichier = id => h('input', { type: 'file', id, accept: 'application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg', 'aria-label': 'Fichier à déposer' });

    const annoncer = (texte, erreur) => setTimeout(() => dire(texte, erreur));   // après l'effacement fait par agir()
    const ligneDocument = d => {
      const [recu, caseRecu] = case_('Document signé reçu', { class: 'd-recu' });
      const fichier = champFichier('retour-' + d.id), date = saisie({ type: 'date', 'aria-label': 'Date de réception' }, jour());
      return h('div', { class: 'bloc document' }, element(
        h('span', {}, `${d.code} · ${d.sous_type || d.type}${d.nom ? ' · ' + d.nom : ''}${d.version > 1 ? ' · v' + d.version : ''} · ${fr(d.date)}${d.session ? ' · ' + d.session : ''}${d.client ? ' · ' + d.client : ''} `,
          d.statut ? puce(/^sign/i.test(d.statut) ? 'ok' : 'att', d.statut) : null, d.a_regenerer ? puce('att', 'À régénérer') : null, d.masque && !d.archive ? puce('', 'Masqué') : null, d.archive ? puce('', 'Archivé') : null),
        h('span', { class: 'ligne' }, lienDrive(d.lien, 'Ouvrir'), d.signe && d.signe !== d.lien ? lienDrive(d.signe, 'Ouvrir la copie signée') : null,
          d.archive ? sec('Restaurer', () => faire('doc_restaurer', { documentRecordId: d.id }, 'Document restauré.')) : [
            sec(d.masque ? 'Afficher' : 'Masquer', () => faire('masquer', { documentRecordId: d.id, hidden: !d.masque }), { class: 'sec d-masquer' }),
            sec('Archiver', () => faire('doc_supprimer', { documentRecordId: d.id }, 'Document archivé (rien n’est effacé).'), { class: 'sec d-archiver' })])),
        d.signature ? h('p', { class: 'aide' }, 'Preuve de signature : ' + d.signature) : null,
        ['Devis', 'Convention'].includes(d.type) && !/^sign[eé]/i.test(d.statut) && !d.archive
          ? volet('signe-' + d.id, 'Déposer le retour signé', champ('Fichier signé (PDF, JPG, PNG)', fichier), champ('Reçu le', date), caseRecu,
            bouton('Enregistrer le retour signé', () => deposer(fichier, { genre: 'retour_signe', documentRecordId: d.id, date: date.value, confirme: recu.checked }), { class: 'd-signe' })) : null);
    };

    /* ---------- Bibliothèque ---------- */
    const recherche = saisie({ id: 'b-recherche', type: 'search', placeholder: 'Rechercher (référence, type, client, session, fichier)', 'aria-label': 'Rechercher un document' });
    const [archives, caseArchives] = case_('Afficher les documents archivés', { id: 'b-archives' }), [masques, caseMasques] = case_('Afficher les documents masqués', { id: 'b-masques' });

    async function bibliotheque() {
      const d = await appel('o_biblio', { recherche: recherche.value, archives: archives.checked, masques: masques.checked });
      const liste = h('div', { id: 'b-liste' });
      const remplir = docs => liste.replaceChildren(...(docs.length ? docs.map(ligneDocument) : [h('p', { class: 'note' }, 'Aucun document.')]));
      remplir(d.documents);
      const chercher = async () => remplir((await appel('o_biblio', { recherche: recherche.value, archives: archives.checked, masques: masques.checked })).documents);
      recherche.onkeydown = e => { if (e.key === 'Enter') chercher().catch(x => dire(x.message, true)); };
      archives.onchange = masques.onchange = () => chercher().catch(x => dire(x.message, true));

      const rattache = choix([['', '— rattacher à —'], ...d.sessions.filter(s => !s.cloturee && !s.archivee).map(s => ['s:' + s.id, 'Session ' + s.code]), ...d.clients.map(c => ['c:' + c.id, 'Client ' + c.nom])], '', { id: 'j-rattache' });
      const type = choix([['', '— type —'], ...d.types.map(t => [t, t])], '', { id: 'j-type' }), sous = choix([['', '— sous-type (facultatif) —'], ...d.sousTypes.map(t => [t, t])], '', { id: 'j-sous-type' });
      const fichier = champFichier('j-fichier'), date = saisie({ type: 'date', 'aria-label': 'Date de réception' }, jour());
      const aCloturer = d.sessions.filter(s => !s.cloturee && !s.archivee).map(s => { const [c, l] = case_(`${s.code} · ${fr(s.debut)}`); c.value = s.id; return { c, l }; });
      const motif = saisie({ placeholder: 'Motif (facultatif)', 'aria-label': 'Motif de clôture' });
      app.replaceChildren(
        carte(h('button', { class: 'sec', id: 'b-retour', onclick: retour }, '← Sessions'), h('h1', {}, 'Documents'), message),
        carte(h('div', { class: 'ligne' }, recherche, sec('Rechercher', chercher, { id: 'b-chercher' })), caseMasques, caseArchives, liste),
        carte(volet('v-ajout', 'Ajouter un justificatif reçu', champ('Rattachement', rattache), champ('Type', type), champ('Sous-type', sous), champ('Reçu le', date), champ('Fichier (PDF, JPG, PNG, 4 Mo)', fichier),
          bouton('Archiver et enregistrer', async () => {
            const [k, id] = rattache.value.split(':');
            await deposer(fichier, { genre: 'justificatif', sessionRecordId: k === 's' ? id : '', clientRecordId: k === 'c' ? id : '', type: type.value, sousType: sous.value, date: date.value });
          }, { id: 'j-deposer' }))),
        carte(volet('v-historiques', 'Dossiers historiques : marquer terminés', h('p', { class: 'note' }, 'Pour des dossiers traités hors de BSM OS. Aucune preuve ni date n’est inventée ; une session à venir est refusée.'),
          aCloturer.map(x => x.l), motif, bouton('Marquer les dossiers cochés comme terminés', async () => {
            const r = await envoyer('clotures_manuelles', { ids: aCloturer.filter(x => x.c.checked).map(x => x.c.value), motif: motif.value });
            await bibliotheque(); annoncer(`${r.ok} dossier(s) terminé(s)` + (r.failed ? ` ; ${r.failed} refusé(s) : ${r.results.filter(x => !x.ok).map(x => x.id + ' (' + x.reason + ')').join(', ')}` : ''), !!r.failed);
          }, { id: 'h-clore' }))));
    }

    /* ---------- Session ---------- */
    async function session() {
      const d = await appel('o_session', { sessionRecordId: sid }), s = d.session, fige = s.cloturee || s.archivee;
      const actifs = d.inscriptions.filter(x => ['', 'Active'].includes(x.statut)), anciens = d.inscriptions.filter(x => !['', 'Active'].includes(x.statut));
      const existants = () => [['', '— personne déjà connue —'], ...d.existants.map(p => [p.id, `${p.prenom} ${p.nom}`])];
      const identite = (prefixe, p = {}) => ({ prenom: saisie({ id: prefixe + '-prenom', placeholder: 'Prénom', 'aria-label': 'Prénom' }, p.prenom), nom: saisie({ id: prefixe + '-nom', placeholder: 'Nom', 'aria-label': 'Nom' }, p.nom),
        email: saisie({ id: prefixe + '-email', type: 'email', placeholder: 'Courriel fictif (@exemple.invalid)', 'aria-label': 'Courriel' }, p.email) });
      const valeurs = x => Object.fromEntries(Object.entries(x).map(([k, e]) => [k, e.value]));

      // Participants
      const coches = [];
      const lignes = actifs.map(p => {
        const [c, l] = case_(`${p.prenom} ${p.nom}${p.fonction ? ' · ' + p.fonction : ''}${p.email ? ' · ' + p.email : ''}${p.objectifs ? ' · objectifs : ' + p.objectifs : ''}`, { class: 'p-coche' }); c.value = p.ins; coches.push(c);
        const m = identite('m-' + p.ins, p), motif = saisie({ placeholder: 'Motif obligatoire', 'aria-label': 'Motif' }), rempl = choix(existants(), '', { 'aria-label': 'Remplaçant' });
        return h('div', { class: 'bloc participant' }, l, fige ? null : volet('p-' + p.ins, 'Modifier, retirer ou remplacer',
          h('div', { class: 'ligne' }, Object.values(m), sec('Enregistrer', () => faire('participant_modifier', { inscriptionRecordId: p.ins, ...valeurs(m) }), { class: 'sec p-modifier' })),
          h('div', { class: 'ligne' }, motif, sec('Retirer', () => faire('participant_retirer', { inscriptionRecordId: p.ins, motif: motif.value }, 'Participant retiré.'), { class: 'sec p-retirer' })),
          h('div', { class: 'ligne' }, rempl, sec('Remplacer (même motif)', () => faire('participant_remplacer', { inscriptionRecordId: p.ins, participantRecordId: rempl.value, motif: motif.value }, 'Participant remplacé.'), { class: 'sec p-remplacer' }))));
      });
      const n = identite('n'), fonction = saisie({ id: 'n-fonction', placeholder: 'Fonction', 'aria-label': 'Fonction' }), connu = choix(existants(), '', { id: 'e-participant', 'aria-label': 'Personne déjà connue' });
      const valeur = choix([['Oui', 'Oui'], ['Partiellement', 'Partiellement'], ['Non', 'Non']], 'Oui', { id: 'obj-valeur', 'aria-label': 'Objectifs atteints' });
      const participants = carte(h('h2', {}, `Participants (${actifs.length})`), lignes,
        anciens.length ? volet('v-anciens', `Retirés ou remplacés (${anciens.length})`, anciens.map(p => h('p', { class: 'note' }, `${p.prenom} ${p.nom} · ${p.statut}${p.motif ? ' · ' + p.motif : ''}`))) : null,
        fige ? null : [
          actifs.length ? h('div', { class: 'ligne' }, h('span', {}, 'Objectifs atteints (cochés) :'), valeur, sec('Appliquer', () => faire('objectifs', { valeur: valeur.value, ids: coches.filter(c => c.checked).map(c => c.value) }), { id: 'obj' })) : null,
          volet('v-nouveau', 'Inscrire une nouvelle personne', h('div', { class: 'ligne' }, Object.values(n), fonction), bouton('Inscrire', () => faire('participant_ajouter', { ...valeurs(n), fonction: fonction.value }, 'Participant inscrit.'), { id: 'n-inscrire' })),
          d.existants.length ? volet('v-existant', 'Inscrire une personne déjà connue', h('div', { class: 'ligne' }, connu, bouton('Inscrire', () => faire('participant_existant', { participantRecordId: connu.value }, 'Participant inscrit.'), { id: 'e-inscrire' }))) : null]);

      // Fiche de session
      const zoneTexte = (id, v) => { const x = document.createElement('textarea'); x.id = id; x.rows = 3; x.value = v || ''; return x; };
      const f = d.fiche || {}, c = d.choix;
      const fi = { dateDebut: saisie({ type: 'date', id: 'f-debut' }, f.dateDebut), dateFin: saisie({ type: 'date', id: 'f-fin' }, f.dateFin), duree: saisie({ type: 'number', min: '0', step: '0.5', id: 'f-duree' }, f.duree),
        modalite: choix([['', '—'], ...c.modalite.map(x => [x, x])], f.modalite, { id: 'f-modalite' }), lieu: saisie({ id: 'f-lieu' }, f.lieu), ville: saisie({ id: 'f-ville' }, f.ville),
        financeur: choix([['', '—'], ...c.financeur.map(x => [x, x])], f.financeur, { id: 'f-financeur' }), opco: saisie({ id: 'f-opco' }, f.opco),
        bpf: choix([['', '—'], ...c.bpf.map(x => [x, x])], f.bpf, { id: 'f-bpf' }), sousTraitance: choix([['', '—'], ...c.sousTraitance.map(x => [x, x])], f.sousTraitance, { id: 'f-st' }),
        statut: choix([['', '—'], ...c.statut.map(x => [x, x])], f.statut, { id: 'f-statut' }), departement: saisie({ id: 'f-departement' }, f.departement),
        referent: choix([['', '—'], ...d.contacts.map(x => [x.id, `${x.prenom} ${x.nom}`])], f.referent, { id: 'f-referent' }),
        analyse: zoneTexte('f-analyse', f.analyse), adaptations: zoneTexte('f-adaptations', f.adaptations), notes: zoneTexte('f-notes', f.notes) };
      const libelles = { dateDebut: 'Date de début', dateFin: 'Date de fin', duree: 'Durée (heures)', modalite: 'Modalité', lieu: 'Lieu', ville: 'Ville', financeur: 'Type de financeur', opco: 'OPCO', bpf: 'Objectif BPF', sousTraitance: 'Sous-traitance',
        statut: 'Statut', departement: 'Département', referent: 'Contact référent', analyse: 'Analyse du besoin', adaptations: 'Adaptations réalisées', notes: 'Notes de bilan' };
      const ficheSession = fige || !d.fiche ? null : carte(volet('v-fiche', 'Fiche de la session', Object.entries(fi).map(([k, x]) => champ(libelles[k], x)),
        bouton('Enregistrer la fiche', () => faire('fiche', { revision: f.revision, ...valeurs(fi) }), { id: 'f-enregistrer' })));

      // Horaires
      const formulaire = (prefixe, cr = {}) => ({ date: saisie({ type: 'date', id: prefixe + '-date', 'aria-label': 'Date' }, cr.date || s.debut), libelle: saisie({ id: prefixe + '-libelle', placeholder: 'Libellé', 'aria-label': 'Libellé' }, cr.libelle || 'Matin'),
        debut: saisie({ type: 'time', id: prefixe + '-debut', 'aria-label': 'Début' }, cr.debut || '09:00'), fin: saisie({ type: 'time', id: prefixe + '-fin', 'aria-label': 'Fin' }, cr.fin || '12:30'),
        duree: saisie({ type: 'number', min: '0', step: '0.25', id: prefixe + '-duree', placeholder: 'Heures pédagogiques', 'aria-label': 'Heures pédagogiques' }, cr.duree) });
      const creneau = x => {   // durée pédagogique absente : la plage horaire entière
        const v = valeurs(x), m = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
        return { ...v, duree: v.duree || (m(v.fin) - m(v.debut) <= 240 ? (m(v.fin) - m(v.debut)) / 60 : 0) };   // au-delà de 4 h, à saisir (pauses déduites)
      };
      const nouveau = formulaire('h');
      const horaires = carte(h('h2', {}, 'Horaires et créneaux'),
        d.creneaux.map(cr => { const x = formulaire('c-' + cr.id, cr); return h('div', { class: 'bloc creneau' }, element(
          h('span', {}, `${fr(cr.date)} · ${cr.libelle} · ${String(cr.debut).slice(0, 5)}–${String(cr.fin).slice(0, 5)} · ${cr.duree || '—'} h `, puce(cr.statut === 'Validée' ? 'ok' : cr.modifiable ? '' : 'att', cr.statut))),
          cr.modifiable && !fige ? volet('c-' + cr.id, 'Modifier ou supprimer', h('div', { class: 'ligne' }, Object.values(x)),
            h('div', { class: 'ligne' }, sec('Enregistrer', () => faire('creneau', { recordId: cr.id, ...creneau(x) }), { class: 'sec c-modifier' }),
              sec('Supprimer le brouillon', () => faire('creneau_supprimer', { recordId: cr.id }, 'Créneau supprimé.'), { class: 'sec c-supprimer' }))) : null); }),
        d.creneaux.length ? null : h('p', { class: 'note' }, 'Aucun créneau.'),
        fige ? null : [!d.creneaux.length ? sec('Préparer les créneaux par défaut', () => faire('creneaux_defaut', {}, 'Créneaux préparés.'), { id: 'h-defaut' }) : null,
          volet('v-creneau', 'Ajouter un créneau', h('div', { class: 'ligne' }, Object.values(nouveau)), bouton('Ajouter', () => faire('horaires', creneau(nouveau), 'Créneau ajouté.'), { id: 'h-ajouter' }))]);

      // Contacts du client pour la session
      let contacts = null;
      if (d.client) {
        const cases = d.contacts.map(x => { const [k, l] = case_(`${x.prenom} ${x.nom} · ${x.fonction || 'fonction ?'} · ${x.email || 'sans courriel'}`, { class: 'k-coche', checked: d.contactsChoisis.includes(x.id) }); k.value = x.id; return { k, l, x }; });
        const fiches = d.contacts.map(x => { const y = identite('k-' + x.id, x), fo = saisie({ 'aria-label': 'Fonction', placeholder: 'Fonction' }, x.fonction);
          return volet('k-' + x.id, `Modifier ${x.prenom} ${x.nom}`, h('div', { class: 'ligne' }, Object.values(y), fo, sec('Enregistrer', () => faire('contact', { recordId: x.id, ...valeurs(y), fonction: fo.value }), { class: 'sec k-modifier' }))); });
        const nk = identite('nk'), nf = saisie({ id: 'nk-fonction', placeholder: 'Fonction', 'aria-label': 'Fonction' });
        contacts = carte(volet('v-contacts', `Contacts de la session — ${d.client.nom}`, h('p', { class: 'note' }, 'Le premier contact coché est le référent. Aucun message n’est envoyé.'), cases.map(x => x.l),
          fige ? null : [sec('Enregistrer la sélection', () => faire('contacts', { ids: cases.filter(x => x.k.checked).map(x => x.x.id) }), { id: 'k-selection' }), fiches,
            volet('v-contact', 'Nouveau contact', h('div', { class: 'ligne' }, Object.values(nk), nf), bouton('Créer le contact', () => faire('contact', { ...valeurs(nk), fonction: nf.value }, 'Contact créé.'), { id: 'nk-creer' }))]));
      }

      // Formateur
      const affecte = choix([['', '— non affecté —'], ...d.formateurs.filter(x => x.actif !== false).map(x => [x.id, `${x.prenom} ${x.nom}`])], d.formateurId, { id: 't-affecte', 'aria-label': 'Formateur de la session' });
      const formFormateur = (prefixe, t = {}) => {
        const x = { ...identite(prefixe, t), telephone: saisie({ placeholder: 'Téléphone', 'aria-label': 'Téléphone' }, t.telephone), statut: choix([['', '— statut —'], ['Interne', 'Interne'], ['Sous-traitant', 'Sous-traitant'], ['Portage', 'Portage']], t.statut, { 'aria-label': 'Statut' }) };
        const [actif, l] = case_('Actif', { checked: t.id ? t.actif === true || t.actif === 'true' : true });
        return [h('div', { class: 'ligne' }, Object.values(x)), l, sec(t.id ? 'Enregistrer' : 'Créer le formateur', () => faire('formateur', { recordId: t.id, revision: t.revision, ...valeurs(x), actif: actif.checked }), { class: 'sec t-enregistrer', id: prefixe + '-ok' })];
      };
      const formateur = carte(volet('v-formateur', 'Formateur',
        fige ? h('p', {}, affecte.selectedOptions[0].textContent) : h('div', { class: 'ligne' }, affecte, sec('Affecter', () => faire('formateur_affecter', { formateurRecordId: affecte.value }), { id: 't-affecter' })),
        d.formateurs.map(t => volet('t-' + t.id, `Fiche de ${t.prenom} ${t.nom}`, formFormateur('t-' + t.id, t))), volet('v-formateur-nouveau', 'Nouveau formateur', formFormateur('nt'))));

      // Ressources
      const catalogue = choix([['', '— ressource du catalogue —'], ...d.catalogue.map(r => [r.id, r.nom])], '', { id: 'r-catalogue', 'aria-label': 'Ressource du catalogue' }), libre = saisie({ id: 'r-libre', placeholder: 'Nouvelle ressource', 'aria-label': 'Nouvelle ressource' });
      const ressources = carte(volet('v-ressources', `Ressources de la session (${d.ressources.length})`,
        d.ressources.map(r => element(h('span', {}, `${r.designation} · ${r.categorie || 'sans catégorie'} · ${r.etat}`), fige ? null : sec('Retirer', () => faire('ressource_retirer', { affectationRecordId: r.recordId }, 'Ressource retirée.'), { class: 'sec r-retirer' }))),
        fige ? null : [h('div', { class: 'ligne' }, catalogue, sec('Ajouter', () => faire('ressource_existante', { ressourceRecordId: catalogue.value }), { id: 'r-ajouter' })),
          h('div', { class: 'ligne' }, libre, sec('Créer et ajouter', () => faire('ressource_perso', { designation: libre.value }), { id: 'r-creer' }))]));

      // Documents
      const fichier = champFichier('em-fichier'), date = saisie({ type: 'date', id: 'em-date', 'aria-label': 'Date de réception' }, jour()), [recu, caseRecu] = case_('Feuille d’émargement signée reçue', { id: 'em-recu' });
      const piece = champFichier('sj-fichier'), type = choix(['Autre', 'Programme', 'Émargement', 'Attestation', 'Enquête', 'Convention', 'Convocation', 'Devis', 'Facture'].map(t => [t, t]), 'Autre', { id: 'sj-type' });
      const documents = carte(h('h2', {}, `Documents de la session (${d.documents.length})`), d.documents.map(ligneDocument),
        fige ? null : [volet('v-emargement', 'Déposer la feuille d’émargement papier signée', champ('PDF signé (4 Mo)', fichier), champ('Reçue le', date), caseRecu,
          bouton('Enregistrer la feuille reçue', () => deposer(fichier, { genre: 'emargement', sessionRecordId: sid, date: date.value, confirme: recu.checked }), { id: 'em-deposer' })),
          volet('v-piece', 'Ajouter un justificatif reçu', champ('Type', type), champ('Fichier (PDF, JPG, PNG, 4 Mo)', piece),
            bouton('Archiver et enregistrer', () => deposer(piece, { genre: 'justificatif', sessionRecordId: sid, type: type.value }), { id: 'sj-deposer' }))]);

      // Fin de dossier
      const motif = saisie({ id: 'x-motif', placeholder: 'Motif (facultatif)', 'aria-label': 'Motif' });
      const fin = carte(volet('v-fin', 'Dossier historique et archivage',
        s.cloturee ? null : h('div', { class: 'ligne' }, motif, sec('Marquer terminé (traité hors BSM OS)', () => faire('cloture_manuelle', { motif: motif.value }, 'Dossier marqué terminé.'), { id: 'x-clore' })),
        s.archivee ? sec('Restaurer la session', () => faire('restaurer', {}, 'Session restaurée.'), { id: 'x-restaurer' }) : sec('Archiver la session', () => faire('archiver', {}, 'Session archivée.'), { id: 'x-archiver' })));

      app.replaceChildren(...[carte(h('button', { class: 'sec', id: 'o-retour', onclick: retour }, '← Session'), h('h1', {}, s.code),
        h('p', {}, `${s.lieu || ''} · ${fr(s.debut)}${s.fin && s.fin !== s.debut ? ' au ' + fr(s.fin) : ''} `, s.statut ? puce('', s.statut) : null, s.cloturee ? puce('ok', 'Clôturée') : null, s.archivee ? puce('att', 'Archivée') : null), message),
        s.conseil ? carte(h('p', { class: 'note' }, 'Prestation de conseil : devis, convention, facture et preuves. Pas de participants, d’horaires ni de questionnaires.')) : participants, ficheSession, s.conseil ? null : horaires, contacts, s.conseil ? null : formateur, ressources, documents, fin].filter(Boolean));
    }

    const dessiner = () => (sid ? session() : bibliotheque());
    await dessiner();
  };
})();
