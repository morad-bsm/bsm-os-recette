// Documents d'une session : fiche, objectifs atteints, génération, PDF (recette). Aucun envoi.
window.bsmDocuments = async function (sid, o) {
  const { h, appel, agir, alea, app, dire, puce, retour } = o;
  const NOM = { programme: 'Programme de formation (client)', kit: 'Kit formateur', ressources: 'Bordereau des ressources', convocation: 'Convocations', attestation_presence: 'Attestations de présence', attestation_fin: 'Attestations de fin de formation', mission: 'Ordre de mission' };
  const ecrire = (nom, input) => appel(nom, { reqId: 'PF-' + alea(), sessionRecordId: sid, input: { sessionRecordId: sid, ...input } });

  async function voir(doc) {
    const r = await appel('d_pdf', { sessionRecordId: sid, id: doc.id });
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.contenu), c => c.charCodeAt(0))], { type: 'application/pdf' }));
    const a = h('a', { href: url, download: r.nom }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function dessiner() {
    const e = await appel('d_etat', { sessionRecordId: sid });
    const ferme = e.session.cloturee;
    const liste = (id, choix, valeur) => h('select', { id }, h('option', { value: '' }, '— à choisir —'), choix.map(c => h('option', { value: c.id, ...(c.id === valeur ? { selected: 'selected' } : {}) }, c.nom)));
    const version = liste('d-version', e.choix.versions, e.fiche.version), formateur = liste('d-formateur', e.choix.formateurs, e.fiche.formateur), client = liste('d-client', e.choix.clients, e.fiche.client);
    const modalite = liste('d-modalite', e.choix.modalites.map(m => ({ id: m, nom: m })), e.session.modalite);
    const duree = h('input', { id: 'd-duree', type: 'number', min: '0', step: '0.5' }), ville = h('input', { id: 'd-ville' }), fin = h('input', { id: 'd-fin', type: 'date' });
    duree.value = e.session.duree || ''; ville.value = e.session.ville || ''; fin.value = e.session.fin || e.session.debut || '';
    const moyens = h('textarea', { id: 'd-moyens', rows: 3 }); moyens.value = e.fiche.moyens.join('\n');
    const champ = (libelle, x) => h('label', { class: 'note-ligne' }, h('span', {}, libelle), x);

    const piece = p => h('div', { class: 'ligne entre element' },
      h('span', {}, p.qui, p.heures === undefined ? '' : ` · ${p.heures} h`, ' ',
        !p.document ? puce('', 'à produire') : !p.document.classe ? puce('err', 'non classé') : p.document.aActualiser ? puce('att', 'à actualiser') : puce('ok', 'produit' + (p.document.version > 1 ? ' v' + p.document.version : '')),
        p.aValider ? puce('att', 'objectifs à valider') : null, p.document && p.document.remis ? puce('ok', 'remis le ' + p.document.remis.slice(0, 10).split('-').reverse().join('/')) : null),
      p.document && p.document.classe && !p.document.remis && !p.document.aActualiser && !ferme ? h('button', { class: 'sec remise', onclick: agir(async () => { await ecrire('d_remise', { id: p.document.id }); await dessiner(); }) }, 'Consigner la remise (simulée)') : null,
      p.document && p.document.classe ? h('button', { class: 'sec', onclick: agir(() => voir(p.document)) }, 'PDF') : null);

    const bloc = g => h('div', { class: 'bloc', id: 'bloc-' + g.genre },
      h('div', { class: 'ligne entre' }, h('strong', {}, NOM[g.genre]),
        ferme ? null : h('button', { id: 'generer-' + g.genre, ...(g.manquants.length ? { disabled: 'disabled' } : {}), onclick: agir(async () => {
          dire('Génération en cours…');
          const r = await appel('d_generer', { sessionRecordId: sid, genre: g.genre });
          await dessiner();
          const texte = `${r.produits} produit(s), ${r.inchanges} déjà à jour` + (r.restants ? `, ${r.restants} restant(s) : relancez` : '') + (r.echecs.length ? '. Échec : ' + r.echecs.join(' ; ') : '. Aucun envoi.');
          if (r.echecs.length) throw new Error(texte);
          setTimeout(() => dire(texte), 0);
        }) }, 'Générer')),
      g.manquants.length ? h('p', { class: 'note' }, 'Il manque : ' + g.manquants.join(' ; ') + '.') : null,
      g.pieces.map(piece));

    // Cachet et signature de l'organisme ; déroulé et support de référence du programme.
    const { present } = await appel('d_cachet', { sessionRecordId: sid, input: {} });
    const supports = e.session.conseil ? null : await appel('d_support', { sessionRecordId: sid, input: {} });
    const b64 = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(f); });
    const fichier = (id, accept) => h('input', { type: 'file', id, accept, 'aria-label': 'Fichier' });
    const cachetFichier = fichier('cachet-fichier', 'image/png,image/jpeg');
    const carteCachet = h('div', { class: 'card', id: 'carte-cachet' }, h('h2', {}, 'Cachet et signature'),
      h('p', {}, puce(present ? 'ok' : 'att', present ? 'Image enregistrée : apposée sur les conventions et attestations' : 'Aucune image : emplacement laissé vide')),
      h('div', { class: 'ligne' }, cachetFichier, h('button', { class: 'sec', id: 'cachet-deposer', onclick: agir(async () => { if (!cachetFichier.files[0]) throw new Error('Choisissez une image PNG ou JPG.'); await appel('d_cachet', { input: { contenu: await b64(cachetFichier.files[0]) } }); await dessiner(); }) }, 'Enregistrer'),
        present ? h('button', { class: 'sec', onclick: agir(async () => { if (!confirm('Retirer le cachet et la signature des prochains documents ?')) return; await appel('d_cachet', { input: { retirer: true } }); await dessiner(); }) }, 'Retirer') : null));
    const carteSupports = supports && h('div', { class: 'card', id: 'carte-supports' }, h('h2', {}, 'Déroulé et support du programme'), h('p', { class: 'note' }, supports.programme ? 'Fichiers de référence de « ' + supports.programme + ' », communs à ses sessions.' : 'Aucun programme lié à cette session.'),
      [['deroule', 'Déroulé pédagogique formateur'], ['support', 'Support pédagogique participant']].map(([genre, libelle]) => {
        const actuel = supports.supports.find(x => x.genre === genre), f = fichier('support-' + genre, '.pdf,.docx,.pptx');
        return h('div', { class: 'bloc' }, h('strong', {}, libelle), h('p', { class: 'note' }, actuel ? actuel.nom : 'Aucun fichier.'),
          h('div', { class: 'ligne' }, actuel ? h('button', { class: 'sec', id: 'telecharger-' + genre, onclick: agir(async () => {
            const r = await appel('d_support', { sessionRecordId: sid, genre, input: {} });
            const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.contenu), c => c.charCodeAt(0))], { type: r.mime })), a = h('a', { href: url, download: r.nom }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
          }) }, 'Préparer / aperçu') : null, f, h('button', { class: 'sec', onclick: agir(async () => { if (!f.files[0]) throw new Error('Choisissez un fichier.'); await appel('d_support', { sessionRecordId: sid, genre, input: { genre, nom: f.files[0].name, contenu: await b64(f.files[0]) } }); await dessiner(); }) }, actuel ? 'Remplacer' : 'Déposer')));
      }));

    app.replaceChildren(
      h('div', { class: 'card' }, h('div', { class: 'ligne entre' }, h('button', { class: 'sec', id: 'retour-docs', onclick: retour }, '← Suivi'), puce(ferme ? 'ok' : 'att', ferme ? 'Dossier clôturé' : e.session.code)),
        h('p', { class: 'note' }, '« Produit » ne veut pas dire « remis » : aucun document n’est envoyé depuis la recette. Consignez la remise (simulée) pour compléter le dossier.')),
      h('div', { class: 'card' }, h('h2', {}, 'Fiche de la session'),
        champ('Programme', version), champ('Formateur', formateur), champ('Entreprise', client), champ('Modalité', modalite), champ('Durée (h)', duree), champ('Ville', ville), champ('Date de fin', fin),
        h('p', { class: 'note' }, 'Moyens prévus (ordre de mission), un par ligne'), moyens,
        ferme ? null : h('button', { id: 'd-enregistrer', class: 'sec', onclick: agir(async () => {
          await ecrire('d_fiche', { version: version.value, formateur: formateur.value, client: client.value, modalite: modalite.value, duree: duree.value, ville: ville.value, fin: fin.value, moyens: moyens.value.split('\n') });
          await dessiner(); setTimeout(() => dire('Fiche enregistrée.'), 0);
        }) }, 'Enregistrer la fiche')),
      e.acquis.length ? h('div', { class: 'card' }, h('h2', {}, 'Objectifs atteints (attestation de fin)'), e.acquis.map(a => {
        const s = h('select', { id: 'acquis-' + a.ins, ...(ferme ? { disabled: 'disabled' } : {}) }, ['', 'Oui', 'Partiellement', 'Non'].map(v => h('option', { value: v, ...(v === a.valeur ? { selected: 'selected' } : {}) }, v || 'à décider')));
        s.addEventListener('change', agir(async () => { if (!s.value) return; await ecrire('d_acquis', { inscriptionRecordId: a.ins, valeur: s.value }); await dessiner(); }));
        return champ(a.nom, s);
      })) : '',
      ...[h('div', { class: 'card' }, h('h2', {}, 'Documents'), e.session.conseil ? h('p', { class: 'note' }, 'Prestation de conseil : devis et facture dans Commercial, convention depuis le devis.') : e.genres.map(bloc)), carteSupports, carteCachet].filter(Boolean));
  }
  dire('');
  await dessiner().catch(err => dire(err.message, true));
};
