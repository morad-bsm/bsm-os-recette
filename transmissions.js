// Transmissions d'une session ou d'un devis : préparation, relecture, envoi tracé, historique et dossier complet.
(() => {
  const SESSION = [['convention', 'Convention et programme'], ['convocation', 'Convocations'], ['attestation_presence', 'Attestations de présence'], ['attestation_fin', 'Attestations de fin de formation'],
    ['questionnaire', 'Questionnaires préparés'], ['programme', 'Programme seul'], ['mission', 'Ordre de mission formateur'], ['kit', 'Kit formateur'], ['ressources', 'Ressources de la session']];
  const fr = d => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const ETAT = { CAPTURE: ['att', 'Composé, non expédié (recette)'], ENVOYE: ['ok', 'Envoyé'], ECHEC: ['err', 'Échec'], EN_COURS: ['att', 'En cours'] };
  const telecharger = (nom, b64, type) => {
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type }));
    const a = document.createElement('a'); a.href = url; a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  // cible : { session, titre } ou { devis, titre, factures: [{ id, code }] }
  window.bsmTransmissions = async function (cible, o) {
    const { h, appel, agir, alea, app, message, dire, puce, retour } = o;
    const choix = cible.session ? SESSION.map(([type, libelle]) => ({ type, libelle, x: { session: cible.session } }))
      : [{ type: 'devis', libelle: 'Devis', x: { devis: cible.devis } }, ...(cible.factures || []).flatMap(f => [{ type: 'facture', libelle: 'Facture ' + f.code, x: { facture: f.id } }, { type: 'relance', libelle: 'Relance ' + f.code, x: { facture: f.id } }])];
    const zone = h('div', { id: 't-zone' }), historique = h('div', { id: 't-historique' });
    const liste = h('select', { id: 't-type', 'aria-label': 'Type de transmission' }, choix.map((c, i) => h('option', { value: String(i) }, c.libelle)));

    async function preparer() {
      const c = choix[Number(liste.value)];
      const r = await appel('t_preparer', { type: c.type, ...c.x });
      zone.replaceChildren(...r.blocages.map(b => h('p', {}, puce('att', b))), ...r.messages.map((m, n) => bloc(c, m, n)));
    }

    function bloc(c, m, n) {
      const cases = l => m.choix.map(x => { const k = h('input', { type: 'checkbox', value: x.email }); k.checked = l.includes(x.email); return k; });
      const a = cases(m.a), cc = cases(m.cc);
      const lignes = cs => cs.map((k, i) => h('label', { class: 'confirm' }, k, h('span', {}, `${m.choix[i].nom} <${m.choix[i].email}>`)));
      const objet = h('input', { id: 't-objet-' + n, 'aria-label': 'Objet' }); objet.value = m.objet;
      const corps = h('textarea', { id: 't-corps-' + n, rows: '10', 'aria-label': 'Message' }); corps.value = m.corps;
      const coches = l => l.filter(k => k.checked).map(k => k.value);
      return h('details', { class: 'bloc', open: n === 0 }, h('summary', {}, m.libelle, ' ', m.blocage ? puce('att', m.blocage) : null),
        h('p', { class: 'note' }, m.cache ? 'Envoi en copie cachée : les destinataires ne voient pas les autres adresses.' : 'Destinataires'),
        ...lignes(a), m.cache || m.choix.length < 2 ? null : h('details', {}, h('summary', {}, 'Ajouter une copie'), ...lignes(cc)),
        h('div', { class: 'ligne' }, objet), h('div', { class: 'ligne' }, corps),
        h('p', { class: 'note' }, m.pieces.length ? 'Pièces jointes : ' + m.pieces.join(', ') : 'Sans pièce jointe.'),
        m.blocage ? null : h('button', { class: 't-envoyer', onclick: agir(async () => {
          const r = await appel('t_envoyer', { reqId: 'PF-' + alea(), input: { type: c.type, cle: m.cle, ...c.x, a: coches(a), cc: coches(cc), objet: objet.value, corps: corps.value, base: new URL('.', location.href).href.replace(/\/$/, '') } });
          const t = r.transmission; await preparer(); await journal();
          setTimeout(() => dire(t.etat === 'ECHEC' ? 'Échec : ' + t.erreur : t.erreur || (t.etat === 'ENVOYE' ? 'Message envoyé.' : 'Message composé et tracé. Recette : rien n’a été expédié.'), t.etat === 'ECHEC' || !!t.erreur));
        }) }, 'Transmettre'));
    }

    async function journal() {
      const r = await appel('t_liste', cible.session ? { sessionRecordId: cible.session } : {});
      const refs = cible.session ? null : new Set([cible.devis, ...(cible.factures || []).map(f => f.id)]);
      const l = refs ? r.transmissions.filter(t => refs.has(t.objet_ref)) : r.transmissions;
      historique.replaceChildren(l.length ? h('div', {}, l.map(t => h('div', { class: 'ligne entre element' },
        h('span', {}, `${fr(t.cree_le)} · ${t.libelle} · ${t.destinataires.join(', ')} · ${t.qui} `, puce(...(ETAT[t.etat] || ['', t.etat])), t.erreur ? ' ' + t.erreur : ''),
        h('button', { class: 'sec', onclick: agir(async () => { const x = await appel('t_voir', { id: t.id }); telecharger(x.nom, x.eml, 'message/rfc822'); }) }, 'Message')))) : h('p', { class: 'note' }, 'Aucune transmission.'));
      return r;
    }

    liste.addEventListener('change', () => preparer().catch(e => dire(e.message, true)));
    const dossier = cible.session ? h('button', { id: 't-dossier', class: 'sec', onclick: agir(async () => {
      const d = await appel('x_dossier', { sessionRecordId: cible.session }); telecharger(d.nom, d.contenu, 'application/zip');
      setTimeout(() => dire(d.absents.length ? `Dossier téléchargé ; ${d.absents.length} pièce(s) non récupérée(s), listée(s) dans l’inventaire.` : `Dossier téléchargé (${d.fichiers} fichiers).`, !!d.absents.length));
    }) }, 'Télécharger le dossier complet') : null;
    const etat = await journal();
    app.replaceChildren(
      h('div', { class: 'card' }, h('div', { class: 'ligne entre' }, h('button', { class: 'sec', onclick: agir(retour) }, '← Retour'), dossier), h('h1', {}, cible.titre),
        etat.mode === 'CAPTURE' ? h('p', { class: 'note' }, 'Aucun message ne part : chaque transmission est composée, archivée et prouvée sans être expédiée.') : null, message),
      h('div', { class: 'card' }, h('h2', {}, 'Préparer'), h('div', { class: 'ligne' }, liste), zone),
      h('div', { class: 'card' }, h('h2', {}, 'Historique'), historique));
    await preparer();
  };
})();
