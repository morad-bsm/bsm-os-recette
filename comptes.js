// Connexion, activation d'un compte, administration des comptes.
(() => {
  const ROLES = [['gestionnaire', 'Gestionnaire'], ['consultation', 'Consultation'], ['administrateur', 'Administrateur']];
  const fr = d => (d ? String(d).slice(0, 16).replace('T', ' ') : '—');
  window.bsmRole = r => (ROLES.find(x => x[0] === r) || [r, r])[1];

  // Écran affiché sans session : activation si le lien porte #activer=, connexion sinon.
  window.bsmConnexion = function (o) {
    const { h, appel, agir, app, message, dire, invitation, entrer } = o;
    const mot = h('input', { id: 'mdp', type: 'password', placeholder: 'Mot de passe', 'aria-label': 'Mot de passe', autocomplete: invitation ? 'new-password' : 'current-password' });
    let corps;
    if (invitation) {
      const bis = h('input', { id: 'mdp2', type: 'password', placeholder: 'Confirmer le mot de passe', 'aria-label': 'Confirmer le mot de passe', autocomplete: 'new-password' });
      corps = [h('h1', {}, 'Activer votre compte'), h('p', { class: 'note' }, '12 caractères au minimum. Personne d’autre ne connaît ce mot de passe.'), h('div', { class: 'ligne' }, mot), h('div', { class: 'ligne' }, bis),
        h('button', { class: 'plein', id: 'activer', onclick: agir(async () => {
          if (mot.value !== bis.value) throw new Error('Les deux saisies diffèrent.');
          const r = await appel('a_activer', { invitation, motDePasse: mot.value });
          history.replaceState(null, '', location.pathname);
          window.bsmConnexion({ ...o, invitation: null });
          setTimeout(() => dire('Compte activé. Connectez-vous avec l’identifiant ' + r.identifiant + '.'));
        }) }, 'Activer')];
    } else {
      const id = h('input', { id: 'identifiant', type: 'email', placeholder: 'Identifiant (courriel)', 'aria-label': 'Identifiant', autocomplete: 'username' });
      const bouton = h('button', { class: 'plein', id: 'connexion', onclick: agir(async () => { const r = await appel('a_connexion', { identifiant: id.value, motDePasse: mot.value }); await entrer(r.jeton); }) }, 'Se connecter');
      mot.addEventListener('keydown', e => { if (e.key === 'Enter') bouton.click(); });
      corps = [h('h1', {}, 'BSM OS'), h('div', { class: 'ligne' }, id), h('div', { class: 'ligne' }, mot), bouton];
    }
    app.replaceChildren(h('div', { class: 'card' }, ...corps, message));
  };

  window.bsmComptes = async function (o) {
    const { h, appel, agir, app, message, dire, puce, retour } = o;
    const [{ comptes }, { activite }] = await Promise.all([appel('a_comptes'), appel('a_activite')]);
    const lien = h('div', { id: 'lien-activation' });
    const montrer = (invitation, qui) => {
      const url = new URL('index.html', location.href).href + '#activer=' + invitation, x = h('input', { readonly: 'readonly', 'aria-label': 'Lien d’activation', id: 'url-activation' }); x.value = url;
      lien.replaceChildren(h('p', { class: 'note' }, `Lien d’activation de ${qui}, valable 7 jours et une seule fois. Transmettez-le à cette personne uniquement.`), h('div', { class: 'ligne' }, x, h('button', { class: 'sec', onclick: () => { x.select(); navigator.clipboard?.writeText(url); } }, 'Copier')));
      lien.scrollIntoView({ block: 'center' });
    };
    const roles = (id, v) => { const s = h('select', { id, 'aria-label': 'Rôle' }, ROLES.map(r => h('option', { value: r[0] }, r[1]))); s.value = v; return s; };
    const nom = h('input', { id: 'c-nom', placeholder: 'Nom complet' }), identifiant = h('input', { id: 'c-identifiant', type: 'email', placeholder: 'Identifiant (courriel)' }), role = roles('c-role', 'gestionnaire');
    const ligne = c => {
      const r = roles('role-' + c.id, c.role);
      const modifier = async (x, qui) => { const y = await appel('a_modifier', { id: c.id, ...x }); if (y.invitation) montrer(y.invitation, qui); else await window.bsmComptes(o); };
      r.addEventListener('change', () => modifier({ role: r.value }).catch(e => { dire(e.message, true); r.value = c.role; }));
      return h('div', { class: 'ligne entre element' }, h('span', {}, `${c.nom} · ${c.identifiant} `, puce(c.actif ? (c.active ? 'ok' : 'att') : '', c.actif ? (c.active ? 'Actif' : 'En attente d’activation') : 'Désactivé'), ` · dernière activité ${fr(c.derniere_activite)}`),
        h('span', { class: 'ligne' }, r, c.actif ? h('button', { class: 'sec', onclick: agir(() => modifier({ reinitialiser: true }, c.nom)) }, 'Nouveau lien') : null,
          h('button', { class: 'sec', onclick: agir(() => modifier({ actif: !c.actif })) }, c.actif ? 'Désactiver' : 'Réactiver')));
    };
    app.replaceChildren(
      h('div', { class: 'card' }, h('button', { class: 'sec', onclick: agir(retour) }, '← Accueil'), h('h1', {}, 'Comptes'),
        h('p', { class: 'note' }, 'Administrateur : tout. Gestionnaire : tout le travail courant, sans les comptes, le cachet, le régime fiscal ni la sauvegarde. Consultation : lecture seule.'), message),
      h('div', { class: 'card' }, h('h2', {}, 'Inviter'), h('div', { class: 'ligne' }, nom, identifiant, role, h('button', { id: 'inviter', onclick: agir(async () => {
        const r = await appel('a_inviter', { nom: nom.value, identifiant: identifiant.value, role: role.value }); montrer(r.invitation, nom.value); }) }, 'Créer le compte')), lien),
      h('div', { class: 'card' }, h('h2', {}, 'Comptes existants'), comptes.length ? comptes.map(ligne) : h('p', { class: 'note' }, 'Aucun compte.')),
      h('div', { class: 'card' }, h('h2', {}, 'Activité récente'), h('div', { class: 'defile' }, h('table', {}, h('tr', {}, h('th', {}, 'Date (UTC)'), h('th', {}, 'Qui'), h('th', {}, 'Opération')),
        activite.slice(0, 50).map(a => h('tr', {}, h('td', {}, fr(a.ts)), h('td', {}, a.qui), h('td', {}, [a.route, a.action].filter(Boolean).join(' · ')))))))
    );
  };
})();
