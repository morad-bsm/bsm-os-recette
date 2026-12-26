// Clients et catalogue (recette) : clients, contacts, prospects, programmes, modules, formations sur mesure. Aucun envoi.
(() => {
  const fr = d => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const eur = v => (Number(v) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const USAGES = [['convention', 'Convention'], ['facturation', 'Facturation'], ['livraison', 'Livraison']];
  // Champs des versions de programme : [clé, libellé, genre, options]
  const VERSION = [['intituleVersion', 'Intitulé de la version'], ['duree', 'Durée (heures)', 'nombre'], ['natureDuree', 'Nature de la durée', 'choix', 'naturesDuree'], ['modalite', 'Modalité', 'choix', 'modalites'], ['tarif', 'Tarif de référence HT', 'nombre'],
    ['effectifMin', 'Effectif minimum', 'nombre'], ['effectifMax', 'Effectif maximum', 'nombre'], ['effectifConseille', 'Effectif conseillé', 'nombre'], ['objectifs', 'Objectifs pédagogiques (un par ligne)', 'texte'], ['objectifsGeneraux', 'Objectifs généraux', 'texte'], ['contexte', 'Contexte', 'texte'],
    ['competences', 'Compétences visées', 'texte'], ['public', 'Public visé', 'texte'], ['prerequis', 'Prérequis', 'texte'], ['programme', 'Programme détaillé', 'texte'], ['methodes', 'Méthodes pédagogiques', 'texte'], ['moyens', 'Moyens techniques', 'texte'],
    ['evaluationAcquis', 'Évaluation des acquis', 'texte'], ['positionnement', 'Positionnement à l’entrée', 'texte'], ['satisfaction', 'Évaluation de la satisfaction', 'texte'], ['froid', 'Évaluation à froid', 'texte'], ['validation', 'Validation et attestation', 'texte'],
    ['accessibilite', 'Accessibilité', 'texte'], ['delai', 'Délais d’accès', 'texte'], ['qualification', 'Qualification du formateur', 'texte'], ['reglementaire', 'Contraintes réglementaires', 'texte'], ['conditions', 'Conditions particulières', 'texte'], ['notes', 'Notes internes', 'texte'], ['motif', 'Motif d’évolution', 'texte'], ['support', 'Support pédagogique']];
  const PEDAGOGIE = VERSION.filter(c => ['public', 'prerequis', 'methodes', 'moyens', 'evaluationAcquis', 'accessibilite'].includes(c[0]));

  window.bsmCrm = async function (o) {
    const { h, appel, agir, alea, app, message, dire, puce, retour, ouvrir } = o;
    const action = (nom, input) => appel('g_action', { action: nom, input, reqId: 'PF-' + alea() });
    const afficher = (...x) => { app.replaceChildren(...x.flat().filter(Boolean)); };
    const carte = (...x) => h('div', { class: 'card' }, ...x);
    const bouton = (texte, f, attrs = {}) => h('button', { ...attrs, onclick: agir(f) }, texte);
    const champ = (libelle, x) => h('label', { class: 'note-ligne' }, h('span', {}, libelle), x);
    const choix = (liste, v, attrs = {}) => { const s = h('select', attrs, liste.map(c => { const [val, t] = Array.isArray(c) ? c : [c, c]; return h('option', { value: val }, t); })); s.value = v ?? ''; if (s.selectedIndex < 0) s.selectedIndex = 0; return s; };
    const replier = (titre, attrs, ...x) => h('details', attrs, h('summary', {}, titre), ...x);
    // Formulaire : valeurs() rend les champs saisis, par clé.
    const formulaire = (prefixe, champs, v = {}, options = {}, ro = false) => {
      const e = {};
      const el = champs.map(([k, libelle, genre, opts]) => {
        const a = { id: prefixe + '-' + k, 'aria-label': libelle, disabled: ro };
        if (genre === 'choix') { const liste = Array.isArray(opts) ? opts : options[opts]; e[k] = choix(liste, v[k] || undefined, a); }
        else if (genre === 'coche') { e[k] = h('input', { ...a, type: 'checkbox' }); e[k].checked = !!v[k]; }
        else if (genre === 'texte') { e[k] = h('textarea', { ...a, rows: '3' }); e[k].value = v[k] ?? ''; }
        else { e[k] = h('input', { ...a, type: genre === 'nombre' ? 'number' : genre === 'date' ? 'date' : 'text', step: genre === 'nombre' ? '0.01' : false }); e[k].value = v[k] ?? ''; }
        return genre === 'texte' ? h('label', { class: 'bloc' }, h('span', { class: 'note' }, libelle), e[k]) : champ(libelle, e[k]);
      });
      const nombre = new Set(champs.filter(c => c[2] === 'nombre').map(c => c[0]));
      return { el, e, valeurs: () => Object.fromEntries(Object.entries(e).map(([k, x]) => [k, x.type === 'checkbox' ? x.checked : nombre.has(k) ? (x.value === '' ? (k === 'tarif' ? null : 0) : Number(x.value)) : x.value])) };
    };
    const onglets = actif => h('div', { class: 'ligne' }, h('button', { class: 'sec', id: 'g-retour', onclick: agir(retour) }, '← Accueil'),
      [['clients', 'Clients', () => clients()], ['prospects', 'Prospects', () => prospects()], ['catalogue', 'Catalogue', () => catalogue()]].map(([id, t, f]) => bouton(t, f, { id: 'g-' + id, class: actif === id ? '' : 'sec' })));
    const entete = (actif, titre, ...x) => carte(onglets(actif), h('h1', {}, titre), message, ...x);

    /* ---------- Clients ---------- */
    const IDENTITE = [['name', 'Raison sociale'], ['siret', 'SIRET fictif'], ['adresse', 'Adresse'], ['cp', 'Code postal'], ['ville', 'Ville'], ['type', 'Type', 'choix', 'typesClient'], ['statut', 'Statut', 'choix', 'statutsClient']];
    const CONTACT = [['prenom', 'Prénom'], ['nom', 'Nom'], ['fonction', 'Poste occupé'], ['email', 'Courriel fictif'], ['telephone', 'Téléphone']];

    async function clients(q = '') {
      const d = await appel('g_clients', { q });
      const rech = h('input', { id: 'g-recherche', placeholder: 'Nom, code, ville, contact…', 'aria-label': 'Rechercher un client' }); rech.value = q;
      const chercher = () => clients(rech.value);
      rech.addEventListener('keydown', ev => { if (ev.key === 'Enter') chercher().catch(x => dire(x.message, true)); });
      const n = formulaire('n', IDENTITE, { type: 'Entreprise', statut: 'Prospect' }, d.options), s = formulaire('ns', CONTACT);
      afficher(entete('clients', 'Clients', h('div', { class: 'ligne' }, rech, bouton('Rechercher', chercher, { id: 'g-chercher' })),
        h('div', { class: 'liste', id: 'g-liste' }, d.clients.map(c => h('button', { onclick: agir(() => fiche(c.id)) }, h('span', {}, c.nom + (c.ville ? ' · ' + c.ville : '')), h('span', {}, c.statut || c.code)))),
        d.clients.length ? null : h('p', { class: 'note' }, 'Aucun client.')),
      carte(replier('Nouveau client', { id: 'g-nouveau' }, n.el, replier('Signataire (facultatif)', {}, s.el),
        bouton('Créer le client', async () => {
          const v = n.valeurs(), k = s.valeurs(); let id;
          if (k.nom || k.email) { id = (await action('client_creer_signataire', { ...k, name: v.name, ville: v.ville })).id; await action('client_modifier', { ...v, recordId: id }); }
          else id = (await action('client_creer', v)).id;
          await fiche(id);
        }, { id: 'g-creer-client' }))));
    }

    async function fiche(id) {
      const d = await appel('g_client', { id }), c = d.client, ici = () => fiche(id);
      const faire = async (nom, input) => { await action(nom, input); await ici(); };
      const k = formulaire('k', IDENTITE, { ...c, name: c.nom }, d.options);
      const contactForm = (p, x = {}) => {
        const f = formulaire(p, CONTACT, x), roles = d.options.roles.map(r => { const b = h('input', { type: 'checkbox', value: r }); b.checked = (x.roles || []).includes(r); return b; });
        return { el: [...f.el, h('div', { class: 'ligne' }, roles.map(b => h('label', { class: 'confirm' }, b, b.value)))], valeurs: () => ({ ...f.valeurs(), roles: roles.filter(b => b.checked).map(b => b.value), clientRecordId: id }) };
      };
      const contacts = d.contacts.map(x => {
        const f = contactForm('c-' + x.recordId, x);
        return h('div', { class: 'bloc' }, h('p', {}, h('strong', {}, `${x.prenom} ${x.nom}`), ` · ${x.fonction} · ${x.email} `, x.roles.map(r => puce('', r)), x.actif ? null : puce('att', 'Désactivé')),
          replier('Modifier', {}, f.el, h('div', { class: 'ligne' },
            bouton(x.actif ? 'Enregistrer' : 'Enregistrer et réactiver', () => faire('contact_modifier', { ...f.valeurs(), recordId: x.recordId, actif: true }), { id: 'c-ok-' + x.recordId }),
            x.actif ? bouton('Désactiver', () => faire('contact_desactiver', { recordId: x.recordId, clientRecordId: id }), { class: 'sec', id: 'c-off-' + x.recordId }) : null)));
      });
      const nouveau = contactForm('nc');

      const adresses = [], zone = h('div', {});
      const ajouterAdresse = a => {
        const f = formulaire('a' + adresses.length + '-' + alea().slice(0, 4), [['label', 'Libellé'], ['adresse', 'Adresse'], ['cp', 'Code postal'], ['ville', 'Ville']], a);
        const usages = USAGES.map(([v, t]) => { const b = h('input', { type: 'checkbox', value: v }); b.checked = (a.use || []).includes(v); return { b, t }; });
        const x = { valeurs: () => ({ ...f.valeurs(), id: a.id, use: usages.filter(u => u.b.checked).map(u => u.b.value) }) };
        const bloc = h('div', { class: 'bloc' }, f.el, h('div', { class: 'ligne' }, usages.map(u => h('label', { class: 'confirm' }, u.b, u.t)), h('button', { class: 'sec', onclick: () => { adresses.splice(adresses.indexOf(x), 1); bloc.remove(); } }, 'Retirer')));
        adresses.push(x); zone.append(bloc);
      };
      d.adresses.forEach(ajouterAdresse);

      const liste = (titre, x, ligne) => carte(h('h2', {}, `${titre} (${x.length})`), x.length ? x.map(ligne) : h('p', { class: 'note' }, 'Aucun élément.'));
      afficher(
        entete('clients', c.nom, h('p', {}, c.code + ' ', puce('', c.statut || 'Sans statut'), ' ', c.type),
          replier('Coordonnées', { id: 'g-coordonnees' }, k.el, bouton('Enregistrer', () => faire('client_modifier', { ...k.valeurs(), recordId: id }), { id: 'g-enregistrer-client' })),
          replier(`Adresses (${d.adresses.length})`, { id: 'g-adresses' }, zone, h('div', { class: 'ligne' },
            h('button', { class: 'sec', id: 'g-ajouter-adresse', onclick: () => ajouterAdresse(adresses.length ? {} : { label: 'Siège', adresse: c.adresse, cp: c.cp, ville: c.ville }) }, 'Ajouter une adresse'),
            bouton('Enregistrer les adresses', () => faire('adresses', { clientRecordId: id, addresses: adresses.map(a => a.valeurs()) }), { id: 'g-enregistrer-adresses' })))),
        carte(h('h2', {}, `Contacts (${d.contacts.length})`), contacts, replier('Ajouter un contact', { id: 'g-nouveau-contact' }, nouveau.el, bouton('Ajouter', () => faire('contact_creer', nouveau.valeurs()), { id: 'g-ajouter-contact' }))),
        carte(h('h2', {}, `Participants (${d.participants.length})`), d.participants.length ? d.participants.map(p => {
          const s = (v, l) => h('input', { value: v, placeholder: l, 'aria-label': l });
          const nom = s(p.nom, 'Nom'), prenom = s(p.prenom, 'Prénom'), email = s(p.email, 'Courriel'), fonction = s(p.fonction, 'Fonction');
          return h('details', { class: 'bloc' }, h('summary', {}, `${p.prenom} ${p.nom}${p.fonction ? ' · ' + p.fonction : ''}`), nom, prenom, email, fonction,
            bouton('Enregistrer', () => faire('participant_modifier', { recordId: p.recordId, revision: p.revision, fields: { fldSE8FAoPr33rOqJ: nom.value, fldHlmwkgIxjmLkEx: prenom.value, fldDSLd1sH1DBWEX5: email.value, fldRfXxJNXyjsBteI: fonction.value } }), { class: 'sec' }));
        }) : h('p', { class: 'note' }, 'Aucun participant.')),
        liste('Devis', d.devis, x => h('p', { class: 'element' }, `${x.code} · ${fr(x.date)} · ${eur(x.montant)} `, puce('', x.statut), x.archive ? puce('att', 'Archivé') : null)),
        liste('Sessions', d.sessions, x => h('p', { class: 'element' }, `${x.code} · ${fr(x.debut)} · ${x.lieu} `, puce('', x.cloturee ? 'Clôturée' : x.statut), ' ', ouvrir ? bouton('Ouvrir', () => ouvrir(x.recordId), { class: 'sec' }) : null)),
        liste('Factures', d.factures, x => h('p', { class: 'element' }, `${x.code} · ${x.type} · ${fr(x.date)} · ${eur(x.ttc)} `, puce('', x.statut))),
        liste('Documents', d.documents, x => h('p', { class: 'element' }, `${x.type} · ${x.code} · v${x.version} `, x.statut ? puce('', x.statut) : null, ' ', /^https:\/\//.test(x.lien) ? h('a', { href: x.lien, target: '_blank', rel: 'noopener' }, 'Ouvrir') : null)));
    }

    /* ---------- Prospects ---------- */
    const PROSPECT = [['organisation', 'Organisation'], ['statut', 'Statut', 'choix', 'statutsProspect'], ['prenom', 'Prénom'], ['nom', 'Nom'], ['fonction', 'Fonction'], ['email', 'Courriel fictif'], ['telephone', 'Téléphone'], ['source', 'Source'], ['thematique', 'Thématique envisagée'],
      ['besoin', 'Besoin', 'texte'], ['prochaineAction', 'Prochaine action'], ['echeance', 'Date de la prochaine action', 'date'], ['notes', 'Notes', 'texte'], ['motifPerte', 'Motif de perte']];

    async function prospects(filtre = '', archives = false) {
      const d = await appel('g_prospects', { archives }), ici = () => prospects(filtre, archives);
      const faire = async (nom, input) => { await action(nom, input); await ici(); };
      const sel = choix([['', 'Tous les statuts'], ...d.options.statutsProspect.map(s => [s, s])], filtre, { id: 'g-filtre', 'aria-label': 'Filtrer par statut' });
      sel.addEventListener('change', () => prospects(sel.value, archives).catch(x => dire(x.message, true)));
      const n = formulaire('np', PROSPECT, { statut: 'Prospect' }, d.options);
      const l = d.prospects.filter(p => !filtre || p.statut === filtre);
      afficher(entete('prospects', archives ? 'Prospects archivés' : 'Prospects', h('div', { class: 'ligne' }, sel, bouton(archives ? 'Voir les actifs' : 'Voir les archivés', () => prospects('', !archives), { class: 'sec', id: 'g-archives' })),
        l.map(p => {
          const f = formulaire('p-' + p.recordId, PROSPECT, p, d.options);
          return h('div', { class: 'bloc' }, h('p', {}, h('strong', {}, p.organisation), ` ${p.prenom} ${p.nom} `, puce(p.statut === 'Gagné' ? 'ok' : p.statut === 'Perdu' ? 'err' : 'att', p.statut), p.prochaineAction ? ` · ${p.prochaineAction}` : '', p.echeance ? ` (${fr(p.echeance)})` : ''),
            replier('Fiche', { id: 'g-p-' + p.recordId }, f.el, h('div', { class: 'ligne' },
              bouton('Enregistrer', () => faire('prospect_sauver', { ...f.valeurs(), recordId: p.recordId }), { id: 'p-ok-' + p.recordId }),
              p.conversion ? puce('ok', 'Converti le ' + fr(p.conversion)) : bouton('Convertir en client', async () => { const r = await action('prospect_convertir', { recordId: p.recordId }); await fiche(r.clientRecordId); }, { class: 'sec', id: 'p-conv-' + p.recordId }),
              p.clientId ? bouton('Fiche client', () => fiche(p.clientId), { class: 'sec' }) : null,
              bouton(archives ? 'Restaurer' : 'Archiver', () => faire('prospect_archiver', { recordId: p.recordId, archive: !archives }), { class: 'sec', id: 'p-arch-' + p.recordId }))));
        }),
        l.length ? null : h('p', { class: 'note' }, 'Aucun prospect.')),
      carte(replier('Nouveau prospect', { id: 'g-nouveau' }, n.el, bouton('Créer', () => faire('prospect_sauver', n.valeurs()), { id: 'g-creer-prospect' }))));
    }

    /* ---------- Déroulé (séquences) : commun aux versions et au sur mesure ---------- */
    function deroule(initial, mods, options, ro, avecHoraires) {
      const seq = initial.map(s => ({ ...s })), zone = h('div', {});
      const dessiner = () => {
        zone.replaceChildren(...seq.map((s, i) => {
          const lier = (k, x, nombre) => { x.value = s[k] ?? ''; x.addEventListener('input', () => { s[k] = nombre ? Number(x.value || 0) : x.value; }); return x; };
          const mod = choix([['', 'Contenu libre'], ...mods.map(m => [m.recordId, m.nom])], s.moduleRecordId, { 'aria-label': 'Module', disabled: ro });
          mod.addEventListener('change', () => { s.moduleRecordId = mod.value; const m = mods.find(x => x.recordId === mod.value); if (m) { s.intitule = m.nom; s.duree = m.duree; } dessiner(); });
          const car = lier('caractere', choix(options.caracteres, s.caractere, { 'aria-label': 'Caractère', disabled: ro })); car.addEventListener('change', () => { s.caractere = car.value; });
          return h('div', { class: 'bloc sequence' }, h('div', { class: 'ligne' }, h('strong', {}, String(i + 1)), mod, car),
            h('div', { class: 'ligne' }, lier('intitule', h('input', { 'aria-label': 'Intitulé de la séquence', placeholder: 'Intitulé', class: 's-intitule', disabled: ro })), lier('duree', h('input', { type: 'number', step: '0.25', min: '0', 'aria-label': 'Durée en heures', class: 's-duree', disabled: ro }), true),
              avecHoraires ? [lier('heureDebut', h('input', { type: 'time', 'aria-label': 'Début', disabled: ro })), lier('heureFin', h('input', { type: 'time', 'aria-label': 'Fin', disabled: ro }))] : null),
            lier('contenu', h('textarea', { 'aria-label': 'Contenu', placeholder: 'Contenu', rows: '2', disabled: ro })),
            ro ? null : h('div', { class: 'ligne' }, h('button', { class: 'sec', onclick: () => { if (i) { [seq[i - 1], seq[i]] = [seq[i], seq[i - 1]]; dessiner(); } } }, 'Monter'), h('button', { class: 'sec', onclick: () => { seq.splice(i, 1); dessiner(); } }, 'Retirer')));
        }));
      };
      dessiner();
      return { el: [zone, ro ? null : h('button', { class: 'sec ajouter-sequence', onclick: () => { seq.push({ intitule: '', duree: 1, caractere: 'Obligatoire', contenu: '' }); dessiner(); } }, 'Ajouter une séquence')],
        ajouter: s => { seq.push(s); dessiner(); }, valeurs: () => seq };
    }

    /* ---------- Catalogue ---------- */
    const PROGRAMME = [['id', 'Code'], ['nom', 'Intitulé commercial'], ['court', 'Intitulé court'], ['theme', 'Thématique', 'choix', 'themes'], ['statut', 'Statut', 'choix', 'statutsProgramme'], ['habilitation', 'Habilitation', 'choix', 'habilitations'], ['certifiante', 'Certifiante', 'coche']];
    const MODULE = [['nom', 'Intitulé'], ['duree', 'Durée indicative (heures)', 'nombre'], ['statut', 'Statut', 'choix', 'statutsModule'], ['objectifs', 'Objectifs', 'texte'], ['contenu', 'Contenu', 'texte'], ['methode', 'Méthode', 'texte'], ['moyens', 'Moyens et supports', 'texte'], ['evaluation', 'Évaluation', 'texte'], ['materiel', 'Matériel', 'texte'], ['notes', 'Notes du formateur', 'texte']];

    async function catalogue() {
      const d = await appel('g_catalogue');
      const faire = async (nom, input) => { await action(nom, input); await catalogue(); };
      const np = formulaire('ng', PROGRAMME, { statut: 'Brouillon' }, d.options), nm = formulaire('nm', MODULE, { statut: 'Brouillon' }, d.options);
      afficher(
        entete('catalogue', 'Catalogue', h('h2', {}, 'Programmes'),
          h('div', { class: 'liste', id: 'g-programmes' }, d.programmes.map(p => h('button', { onclick: agir(() => programme(p.recordId)) }, h('span', {}, `${p.id} · ${p.nom}`), h('span', {}, `${p.statut}${p.version ? ' · v' + p.version + ' · ' + p.duree + ' h' : ''}`)))),
          replier('Nouveau programme', { id: 'g-nouveau-programme' }, np.el, bouton('Créer', async () => { const r = await action('programme_sauver', np.valeurs()); await programme(r.recordId); }, { id: 'g-creer-programme' }))),
        carte(h('h2', {}, 'Formations sur mesure'),
          h('div', { class: 'liste', id: 'g-compositions' }, d.compositions.map(c => h('button', { onclick: agir(() => composition(c.recordId)) }, h('span', {}, `${c.id} · ${c.nom}`), h('span', {}, `${c.statut} · ${c.duree} h`)))),
          bouton('Nouvelle formation sur mesure', () => composition(''), { id: 'g-nouvelle-composition' })),
        carte(h('h2', {}, `Modules (${d.modules.length})`), d.modules.map(m => {
          const f = formulaire('m-' + m.recordId, MODULE, m, d.options);
          return h('div', { class: 'bloc' }, h('p', {}, `${m.id} · ${m.nom} · ${m.duree} h `, puce('', m.statut)), replier('Modifier', {}, f.el, h('div', { class: 'ligne' },
            bouton('Enregistrer', () => faire('module_sauver', { ...f.valeurs(), recordId: m.recordId }), { id: 'm-ok-' + m.recordId }),
            bouton('Dupliquer', () => faire('module_dupliquer', { recordId: m.recordId }), { class: 'sec', id: 'm-dup-' + m.recordId }),
            m.statut === 'Archivé' ? null : bouton('Archiver', () => faire('module_archiver', { recordId: m.recordId }), { class: 'sec', id: 'm-arch-' + m.recordId }))));
        }), replier('Nouveau module', { id: 'g-nouveau-module' }, nm.el, bouton('Créer', () => faire('module_sauver', nm.valeurs()), { id: 'g-creer-module' }))));
    }

    async function programme(id) {
      const d = await appel('g_programme', { id }), p = d.programme, ici = () => programme(id);
      const faire = async (nom, input) => { await action(nom, input); await ici(); };
      const f = formulaire('g', PROGRAMME, p, d.options);
      const source = choix([['', 'Version vierge'], ...p.versions.map(v => [v.recordId, 'Reprendre la version ' + v.numero])], (p.versions.find(v => v.current) || p.versions[0])?.recordId || '', { id: 'g-source', 'aria-label': 'Version à reprendre' });
      afficher(
        entete('catalogue', p.nom, h('p', {}, p.id + ' ', puce('', p.statut)),
          replier('Fiche programme', { id: 'g-fiche-programme' }, f.el, h('div', { class: 'ligne' }, bouton('Enregistrer', () => faire('programme_sauver', { ...f.valeurs(), recordId: id }), { id: 'g-enregistrer-programme' }),
            p.statut === 'Retirée' ? null : bouton('Retirer du catalogue', () => faire('programme_archiver', { recordId: id }), { class: 'sec', id: 'g-archiver-programme' }))),
          h('div', { class: 'ligne' }, source, bouton('Créer une version', () => faire('version_creer', { formationRecordId: id, sourceVersionRecordId: source.value || undefined }), { id: 'g-creer-version' }))),
        p.versions.map(v => {
          const ro = !!v.dateRetrait, enService = v.current || v.usage > 0, w = formulaire('v-' + v.recordId, VERSION, v, d.options, ro), s = deroule(v.sequences, d.modules, d.options, ro, false);
          const corps = () => ({ ...v, ...w.valeurs(), recordId: v.recordId, formationRecordId: id });
          return carte(h('h2', {}, 'Version ' + v.numero + ' '), h('p', {}, v.current ? puce('ok', 'Courante') : ro ? puce('', 'Retirée') : puce('att', 'Brouillon'), ` ${v.duree} h · ${v.sequences.length} séquence(s)` + (v.usage ? ` · utilisée ${v.usage} fois` : '')),
            replier(ro ? 'Consulter' : 'Modifier', { id: 'g-v-' + v.numero }, w.el, h('h3', {}, 'Séquences pédagogiques'), s.el,
              ro ? null : bouton(enService ? 'Modifier sur la version actuelle' : 'Enregistrer la version',
                () => enService ? faire('version_modifier', { ...corps(), sequences: s.valeurs() }) : faire('pedagogie', { kind: 'version', data: corps(), sequences: s.valeurs() }), { id: 'v-ok-' + v.numero })),
            h('div', { class: 'ligne' }, v.current || ro ? null : [bouton('Activer', () => faire('version_activer', { programmeRecordId: id, versionRecordId: v.recordId }), { id: 'v-act-' + v.numero }),
              bouton('Retirer', () => faire('version_archiver', { programmeRecordId: id, versionRecordId: v.recordId }), { class: 'sec', id: 'v-arch-' + v.numero })]));
        }));
    }

    async function composition(id) {
      const d = await appel('g_composition', { id });
      const c = d.composition || { type: 'Sur mesure (page blanche)', modalite: 'Présentiel', pedagogie: {}, sequences: [], programmeRecordIds: [], versionRecordIds: [] };
      const ro = !!c.locked, f = formulaire('s', [['nom', 'Nom'], ['type', 'Format', 'choix', 'typesComposition'], ['clientRecordId', 'Client', 'choix', [['', 'Aucun client'], ...d.clients.map(x => [x.id, x.nom])]], ['modalite', 'Modalité', 'choix', 'modalites'],
        ['objectifs', 'Objectifs pédagogiques (un par ligne)', 'texte'], ['notes', 'Notes', 'texte'], ['transformable', 'Transformable en programme du catalogue', 'coche']], c, d.options, ro);
      const ped = formulaire('sp', PEDAGOGIE, c.pedagogie, d.options, ro), s = deroule(c.sequences, d.modules, d.options, ro, true);
      const progs = new Set(c.programmeRecordIds), vers = new Set(c.versionRecordIds);
      const sources = choix([['', 'Reprendre un programme officiel…'], ...d.sources.map((x, i) => [String(i), x.libelle])], '', { id: 'g-source-programme', 'aria-label': 'Programme source', disabled: ro });
      const mods = choix([['', 'Ajouter un module…'], ...d.modules.map(x => [x.recordId, x.nom])], '', { id: 'g-source-module', 'aria-label': 'Module source', disabled: ro });
      sources.addEventListener('change', () => {
        const x = d.sources[sources.value]; if (!x || sources.value === '') return;
        progs.add(x.programmeRecordId); vers.add(x.versionRecordId);
        const o = f.e.objectifs; if (x.objectifs) o.value = [o.value, x.objectifs].filter(Boolean).join('\n');
        x.sequences.forEach(q => s.ajouter({ moduleRecordId: q.moduleRecordId, intitule: q.intitule, duree: q.duree, caractere: q.caractere, contenu: q.contenu, sourceLibelle: x.libelle, versionSourceRecordId: x.versionRecordId }));
        sources.value = '';
      });
      mods.addEventListener('change', () => { const m = d.modules.find(x => x.recordId === mods.value); if (m) s.ajouter({ moduleRecordId: m.recordId, intitule: m.nom, duree: m.duree, caractere: 'Obligatoire', contenu: m.contenu, sourceLibelle: m.nom }); mods.value = ''; });
      const faire = async (nom, input) => { const r = await action(nom, input); await composition(r.recordId || id); };
      const nouveauNom = h('input', { id: 'g-nom', placeholder: 'Nouveau nom', 'aria-label': 'Nouveau nom' }), code = h('input', { id: 'g-code', placeholder: 'Code du programme', 'aria-label': 'Code du programme' });
      afficher(
        entete('catalogue', c.id ? c.id + ' · ' + c.nom : 'Nouvelle formation sur mesure', c.id ? h('p', {}, puce('', c.statut), ` ${c.duree} h`, ro ? ' · figée : dupliquez-la pour la faire évoluer.' : '') : null, f.el,
          replier('Fiche pédagogique', {}, ped.el), h('h3', {}, 'Déroulé'), ro ? null : h('div', { class: 'ligne' }, sources, mods), s.el,
          ro ? null : bouton('Enregistrer', () => faire('composition_sauver', { data: { ...f.valeurs(), recordId: c.recordId, statut: c.statut, origineRecordId: c.origineRecordId, programmeRecordIds: [...progs], versionRecordIds: [...vers], pedagogie: { ...c.pedagogie, ...ped.valeurs() } }, sequences: s.valeurs() }), { id: 'g-enregistrer-composition' })),
        c.id ? carte(h('h2', {}, 'Actions'), h('p', { class: 'note' }, 'Elles portent sur la dernière version enregistrée.'), h('div', { class: 'ligne' },
          c.statut === 'Validée' || c.statut === 'Archivée' ? null : bouton('Valider', () => faire('composition_valider', { recordId: id }), { id: 'g-valider' }),
          bouton('Dupliquer', () => faire('composition_dupliquer', { recordId: id }), { class: 'sec', id: 'g-dupliquer' }),
          c.statut === 'Archivée' ? null : bouton('Archiver', async () => { await action('composition_archiver', { recordId: id }); await catalogue(); }, { class: 'sec', id: 'g-archiver-composition' })),
          h('div', { class: 'ligne' }, nouveauNom, bouton('Renommer', () => faire('composition_renommer', { recordId: id, nom: nouveauNom.value }), { class: 'sec', id: 'g-renommer' })),
          c.transformable ? h('div', { class: 'ligne' }, code, bouton('Convertir en programme', async () => { const r = await action('composition_convertir', { recordId: id, code: code.value }); await programme(r.recordId); }, { class: 'sec', id: 'g-convertir' })) : null) : null);
    }

    await clients();
  };
})();
