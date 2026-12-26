// Page PUBLIQUE des questionnaires (recette). Le jeton est dans le fragment de l'adresse : il n'est jamais envoyé à l'hébergeur.
(() => {
  const API = window.BSM_API, app = document.getElementById('app');
  const jeton = (location.hash.match(/q=([a-f0-9]{32})/) || [])[1] || '';
  const TITRE = { positionnement: 'Positionnement', evaluation: 'Évaluation à chaud', satisfaction: 'Satisfaction de fin de formation', besoins: 'Fiche besoins client', formateur: 'Évaluation du formateur', donneur: 'Retour du donneur d’ordre', financeur: 'Retour du financeur' };
  const h = (tag, attrs = {}, ...enfants) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== undefined) e.setAttribute(k, v === true ? '' : v); } e.append(...enfants.flat().filter(x => x !== null && x !== undefined)); return e; };
  const alea = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
  const carte = (...x) => app.replaceChildren(h('div', { class: 'card' }, ...x.filter(Boolean)));
  const erreur = (titre, texte, reprendre) => carte(h('h1', {}, titre), h('p', {}, texte), reprendre ? h('button', { class: 'plein', onclick: reprendre }, 'Réessayer') : null);
  async function appel(nom, corps) {
    const ctl = new AbortController(), fin = setTimeout(() => ctl.abort(), 20000);
    try { const r = await fetch(API + '/app/_j/' + nom, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps), signal: ctl.signal, cache: 'no-store' }); return { code: r.status, j: await r.json().catch(() => ({})) }; }
    finally { clearTimeout(fin); }
  }

  async function liste() {
    carte(h('p', {}, 'Chargement…'));
    let r; try { r = await appel('q_lire', { jeton }); } catch (e) { return erreur('Pas de réseau', 'Le questionnaire n’a pas pu être chargé.', liste); }
    if (r.code !== 200) return erreur('Lien indisponible', (r.j.error && r.j.error.message) || 'Lien non valide.', liste);
    const d = r.j;
    if (!d.ouvert) return erreur('Questionnaire fermé', 'Demandez au formateur de l’ouvrir.', liste);
    if (d.unique) return d.repondu && (d.type === 'besoins' || d.type === 'formateur') ? erreur('Déjà répondu', 'Les réponses ont déjà été enregistrées.') : formulaire(d, { ins: 'unique', nom: 'Session ' + d.session });
    carte(h('h1', {}, TITRE[d.type]), h('p', {}, 'Choisissez votre nom.'),
      h('div', { class: 'liste' }, d.inscrits.map(p => h('button', { onclick: () => formulaire(d, p) }, h('span', {}, p.nom), h('span', {}, p.repondu ? 'Répondu ✓ — répondre à nouveau' : '›')))),
      h('button', { class: 'sec plein', onclick: liste }, 'Actualiser'));
  }

  function formulaire(d, p) {
    const cle = 'bsm-q-' + jeton.slice(0, 12) + '-' + p.ins;   // brouillon gardé sur le téléphone jusqu'à l'envoi confirmé
    let saisie = {}; try { saisie = JSON.parse(localStorage.getItem(cle) || '{}'); } catch (_) {}
    const garder = () => { try { localStorage.setItem(cle, JSON.stringify(saisie)); } catch (_) {} };
    const message = h('p', { class: 'puce err', hidden: true }), envoyer = h('button', { class: 'plein', id: 'envoyer' }, 'Envoyer mes réponses');
    const champ = (q, i) => {
      if (q.genre === 'texte') { const t = h('textarea', { rows: 3, name: q.cle }); t.value = saisie[q.cle] || ''; t.addEventListener('input', () => { saisie[q.cle] = t.value; garder(); }); return h('label', { class: 'question' }, h('span', {}, q.libelle + (d.unique && !q.requis ? ' (facultatif)' : '')), t); }
      const options = q.genre === 'echelle' ? [1, 2, 3, 4, 5] : q.choix;
      return h('fieldset', { class: 'question' }, h('legend', {}, `${i + 1}. ${q.libelle}`), h('div', { class: q.genre === 'echelle' ? 'echelle' : 'choix' }, options.map(v => {
        const radio = h('input', { type: 'radio', name: q.cle, value: v, checked: saisie[q.cle] === v }); radio.addEventListener('change', () => { saisie[q.cle] = v; garder(); });
        return h('label', {}, radio, h('span', {}, String(v)));
      })), q.genre === 'echelle' && d.type !== 'formateur' ? h('p', { class: 'note' }, '1 : pas du tout capable — 5 : tout à fait capable') : null);
    };
    carte(d.unique ? null : h('button', { class: 'sec', onclick: liste }, '← Retour'), h('h1', {}, TITRE[d.type]), h('p', {}, p.nom), d.questions.map(champ), message, envoyer);
    const dire = t => { message.textContent = t; message.hidden = false; };
    envoyer.addEventListener('click', async () => {
      if (d.questions.some(q => q.genre !== 'texte' ? saisie[q.cle] === undefined : q.requis && !String(saisie[q.cle] || '').trim())) return dire('Répondez à toutes les questions.');
      envoyer.disabled = true; envoyer.textContent = 'Envoi…';
      const reprendre = () => { envoyer.disabled = false; envoyer.textContent = 'Envoyer mes réponses'; };
      let r; try { r = await appel('q_repondre', { reqId: 'PF-' + alea(), input: { jeton, inscriptionRecordId: p.ins, reponses: saisie } }); } catch (e) { reprendre(); return dire('Pas de réseau : vos réponses sont gardées sur ce téléphone.'); }
      if (r.code === 409) { localStorage.removeItem(cle); return erreur('Déjà répondu', 'Vos réponses ont déjà été enregistrées.', liste); }
      if (r.code !== 200) { reprendre(); return dire((r.j.error && r.j.error.message) || 'Envoi refusé, réessayez.'); }
      localStorage.removeItem(cle);
      carte(h('div', { class: 'grand' }, h('div', { class: 'coche' }, '✓'), h('h1', {}, 'Réponses enregistrées'), h('p', {}, d.unique ? 'Merci.' : 'Merci ' + p.nom + '.'), d.unique ? null : h('button', { class: 'plein', onclick: liste }, 'Participant suivant')));
    });
  }

  window.addEventListener('hashchange', () => location.reload());
  if (!jeton) return erreur('Lien incomplet', 'Scannez de nouveau le QR code affiché par le formateur.');
  liste();
})();
