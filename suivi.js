// Suivi pédagogique d'une session : objectifs, questionnaires en ligne, évaluation formateur, dossier et clôture (recette).
window.bsmSuivi = async function (sid, o) {
  const { h, appel, agir, alea, app, voile, message, dire, puce, retour } = o;
  const NOM = { positionnement: 'Positionnement (avant)', evaluation: 'Évaluation à chaud', satisfaction: 'Satisfaction' };
  const lien = j => new URL('questionnaire.html', location.href).href + '#q=' + j;
  let minuteur = null, dernier = '';
  const ecrire = (nom, input) => appel(nom, { reqId: 'PF-' + alea(), sessionRecordId: sid, input: { sessionRecordId: sid, ...input } });

  function qr(q) {
    const canvas = document.createElement('canvas'), url = lien(q.jeton);
    window.qrDessiner(canvas, url, Math.min(innerWidth, innerHeight) * .8);
    voile.replaceChildren(h('h2', {}, `${NOM[q.type]} : scannez pour répondre`), canvas, h('a', { href: url, target: '_blank', rel: 'noopener', id: 'lien-questionnaire' }, 'Ouvrir le questionnaire'), h('button', { class: 'sec', onclick: () => { voile.hidden = true; } }, 'Fermer'));
    voile.hidden = false;
  }

  function formateur(e) {
    if (e.formateur) return h('p', {}, puce('ok', 'Évaluation formateur enregistrée'));
    const notes = {}, textes = {};
    const note = (cle, libelle) => h('label', { class: 'note-ligne' }, h('span', {}, libelle), (notes[cle] = h('select', { id: 'f-' + cle }, h('option', { value: '' }, '—'), [5, 4, 3, 2, 1].map(n => h('option', { value: n }, ['', 'Insuffisant', 'Moyen', 'Bon', 'Très bon', 'Excellent'][n])))));
    const texte = (cle, libelle) => (textes[cle] = h('textarea', { id: 'f-' + cle, placeholder: libelle, rows: 2 }));
    return h('div', {}, note('objectifs', 'Atteinte des objectifs'), note('dynamique', 'Dynamique du groupe'), note('adequation', 'Contenu adapté au public'), note('conditions', 'Conditions matérielles'),
      texte('difficultes', 'Difficultés, incidents, aléas'), texte('adaptations', 'Adaptations réalisées'), texte('forts', 'Points forts'), texte('axes', 'Axes d’amélioration'),
      h('button', { id: 'f-valider', onclick: agir(async () => { const v = {}; for (const [k, s] of Object.entries(notes)) v[k] = Number(s.value); for (const [k, s] of Object.entries(textes)) v[k] = s.value; await ecrire('q_formateur', v); dernier = ''; await dessiner(); }) }, 'Valider l’évaluation formateur'));
  }

  async function dessiner() {
    const e = await appel('q_etat', { sessionRecordId: sid });
    const empreinte = JSON.stringify(e); if (empreinte === dernier) return; dernier = empreinte;
    const ferme = e.session.cloturee, figes = e.questionnaires.some(q => q.jeton);
    const zone = h('textarea', { id: 'objectifs', rows: 5, placeholder: 'O1 — …\nO2 — …' }); zone.value = e.objectifs.map((x, i) => `O${i + 1} — ${x}`).join('\n');
    const motif = h('input', { id: 'motif-reouverture', placeholder: 'Motif de la réouverture' });
    app.replaceChildren(
      h('div', { class: 'card' }, h('div', { class: 'ligne entre' }, h('button', { class: 'sec', id: 'retour', onclick: () => { clearInterval(minuteur); retour(); } }, '← Journée'), h('button', { id: 'documents', onclick: () => { clearInterval(minuteur); window.bsmDocuments(sid, { ...o, retour: () => window.bsmSuivi(sid, o) }); } }, 'Documents'), h('button', { id: 'parties', onclick: () => { clearInterval(minuteur); window.bsmParties(sid, { ...o, retour: () => window.bsmSuivi(sid, o) }); } }, 'Parties prenantes et relances'), puce(ferme ? 'ok' : 'att', ferme ? 'Dossier clôturé' : 'Dossier ouvert')), h('h1', {}, e.session.code), message),
      h('div', { class: 'card' }, h('h2', {}, 'Objectifs de la formation'),
        figes || ferme ? h('ol', {}, e.objectifs.map(x => h('li', {}, x))) : h('div', {}, zone, h('button', { id: 'enregistrer-objectifs', class: 'sec', onclick: agir(async () => { await appel('q_objectifs', { sessionRecordId: sid, texte: zone.value }); dernier = ''; await dessiner(); }) }, 'Enregistrer les objectifs'))),
      h('div', { class: 'card' }, h('h2', {}, 'Questionnaires'), e.questionnaires.map(q => h('div', { class: 'bloc' },
        h('div', { class: 'ligne entre' }, h('span', {}, h('strong', {}, NOM[q.type]), ' ', puce(q.attendues && q.reponses >= q.attendues ? 'ok' : q.reponses ? 'att' : '', `${q.reponses}/${q.attendues} réponse(s)`), q.moyenne === null ? '' : ' ', q.moyenne === null ? null : puce('', `${String(q.moyenne).replace('.', ',')}/5`)),
          h('span', { class: 'ligne' }, ferme ? null : !q.jeton || !q.ouvert ? h('button', { id: 'ouvrir-' + q.type, onclick: agir(async () => { await appel('q_ouvrir', { sessionRecordId: sid, type: q.type, ouvert: true }); dernier = ''; await dessiner(); }) }, 'Ouvrir') : [h('button', { id: 'qr-' + q.type, onclick: () => qr(q) }, 'QR code'), h('button', { class: 'sec', onclick: agir(async () => { await appel('q_ouvrir', { sessionRecordId: sid, type: q.type, ouvert: false }); dernier = ''; await dessiner(); }) }, 'Fermer')])),
        q.jeton && q.manquants.length ? h('p', { class: 'note' }, 'Sans réponse : ' + q.manquants.join(', ')) : null,
        q.personnes.length ? h('details', { id: 'personnes-' + q.type }, h('summary', {}, 'Un questionnaire par personne'), q.personnes.map(x => h('div', { class: 'ligne entre element' }, h('span', {}, `${x.nom} — ${new Date(x.le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`),
          ferme ? null : h('button', { class: 'sec', onclick: agir(async () => { if (!confirm(`Effacer définitivement le questionnaire complet de ${x.nom} (toutes ses réponses) ? Cette personne pourra le remplir de nouveau.`)) return; await ecrire('q_effacer', { inscriptionRecordId: x.ins, type: q.type }); dernier = ''; await dessiner(); dire('Questionnaire effacé.'); }) }, 'Effacer')))) : null,
        q.commentaires.length ? h('ul', { class: 'note' }, q.commentaires.map(c => h('li', {}, c))) : null))),
      h('div', { class: 'card', id: 'resultats' }, h('h2', {}, 'Température & progression'),
        h('div', { class: 'ligne' }, e.questionnaires.map(q => h('span', {}, `${NOM[q.type]} : ${q.reponses} réponse(s)${q.moyenne === null ? '' : ` · ${String(q.moyenne).replace('.', ',')}/5 · ${q.sur100} %`}`))),
        e.progression.length ? h('table', { id: 'progression' }, h('tr', {}, ['Objectif pédagogique', 'Avant', 'Après', 'Écart'].map(x => h('th', {}, x))),
          e.progression.map(p => h('tr', {}, [p.objectif, p.avant, p.apres, p.ecart === null ? null : (p.ecart > 0 ? '+' : '') + p.ecart].map(v => h('td', {}, v === null ? '—' : String(v).replace('.', ','))))) ) : null,
        h('div', { class: 'ligne' }, [['synthese', 'Synthèse PDF'], ['donneur', 'Preuve donneur d’ordre'], ['financeur', 'Preuve financeur'], ['formateur', 'Preuve formateur']].map(([type, libelle]) =>
          h('button', { class: 'sec', id: 'preuve-' + type, onclick: agir(async () => {
            const { id } = await appel('q_synthese', { sessionRecordId: sid, type }), r = await appel('d_pdf', { sessionRecordId: sid, id });
            const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.contenu), c => c.charCodeAt(0))], { type: 'application/pdf' })), a = h('a', { href: url, download: r.nom });
            document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
          }) }, libelle)))),
      h('div', { class: 'card' }, h('h2', {}, 'Évaluation du formateur'), ferme && !e.formateur ? h('p', { class: 'note' }, 'Non renseignée.') : formateur(e)),
      h('div', { class: 'card' }, h('h2', {}, 'Dossier de la session'),
        ferme ? h('p', { class: 'note' }, 'Dossier clôturé' + (e.dossier.clotureeLe ? ' le ' + e.dossier.clotureeLe.slice(0, 10).split('-').reverse().join('/') : '') + (e.dossier.clotureePar ? ' par ' + e.dossier.clotureePar : '') + '. Les pièces conservées dans Drive ne sont pas toutes rattachées dans BSM OS.') : null,
        ['AVANT', 'PENDANT', 'APRÈS'].map(phase => h('div', {}, h('h3', {}, phase.charAt(0) + phase.slice(1).toLowerCase()), e.dossier.elements.filter(x => x.phase === phase).map(x => h('div', { class: 'ligne entre element' }, h('span', {}, x.libelle, x.bloquant || x.etat === 'non_repris' ? '' : ' (facultatif)'), h('span', {}, x.detail ? x.detail + ' ' : '', puce(x.etat === 'complete' ? 'ok' : x.etat === 'non_repris' ? '' : x.bloquant ? 'err' : 'att', x.etat === 'complete' ? 'Fait' : x.etat === 'non_repris' ? 'Sans trace dans BSM OS' : x.etat === 'pending' ? 'En cours' : 'À faire')))))),
        ferme ? h('div', { class: 'ligne' }, motif, h('button', { class: 'sec', id: 'rouvrir', onclick: agir(async () => { await ecrire('q_rouvrir', { motif: motif.value }); dernier = ''; await dessiner(); }) }, 'Rouvrir le dossier'))
          : h('div', {}, e.dossier.cloturable ? null : h('p', { class: 'note' }, 'Clôture impossible tant qu’il manque : ' + e.dossier.manquants.join(', ') + '.'), h('button', { id: 'cloturer', onclick: agir(async () => { await ecrire('q_cloturer', {}); dernier = ''; await dessiner(); }) }, 'Clôturer le dossier'))));
  }
  dire('');
  await dessiner().catch(e => dire(e.message, true));
  minuteur = setInterval(() => { if (!app.querySelector('#retour')) return clearInterval(minuteur); if (!document.hidden && voile.hidden && !(document.activeElement && document.activeElement.matches('input,textarea,select'))) dessiner().catch(e => dire(e.message, true)); }, 4000);
};
