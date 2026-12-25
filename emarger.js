// Page PUBLIQUE d'émargement (recette). Le jeton du créneau est dans le fragment de l'adresse : il n'est jamais envoyé à l'hébergeur.
(() => {
  const API = window.BSM_API, app = document.getElementById('app');
  const jeton = (location.hash.match(/c=([A-Za-z0-9]{24,64})/) || [])[1] || '';
  const h = (tag, attrs = {}, ...enfants) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== undefined) e.setAttribute(k, v === true ? '' : v); } e.append(...enfants.filter(x => x !== null && x !== undefined)); return e; };
  const alea = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
  const cleAttente = 'bsm-emg-attente-' + jeton.slice(0, 12);
  async function appel(chemin, corps) {
    const t = performance.now(), ctl = new AbortController(), fin = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(API + chemin, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps), signal: ctl.signal, cache: 'no-store' });
      return { code: r.status, j: await r.json().catch(() => ({})), ms: Math.round(performance.now() - t) };
    } finally { clearTimeout(fin); }
  }
  const mesurer = (genre, ms) => { appel('/app/_j/mesure', { jeton, genre, ms }).catch(() => {}); };
  const carte = (...x) => app.replaceChildren(h('div', { class: 'card' }, ...x));
  const erreur = (titre, texte, reprendre) => carte(h('h1', {}, titre), h('p', {}, texte), reprendre ? h('button', { class: 'plein', onclick: reprendre }, 'Réessayer') : null);
  let premiere = false;

  async function liste() {
    carte(h('p', {}, 'Chargement…'));
    let r; try { r = await appel('/app/_emg/liste', { reqId: alea(), input: { jeton } }); } catch (e) { return erreur('Pas de réseau', 'La liste n’a pas pu être chargée.', liste); }
    if (r.code !== 200) return erreur('Lien indisponible', (r.j.error && r.j.error.message) || 'Lien non valide.', liste);
    if (!premiere) { premiere = true; mesurer('liste', r.ms); }
    if (!r.j.ouvert) return erreur('Créneau fermé', 'Ce créneau n’est pas ouvert à la signature. Demandez au formateur.', liste);
    carte(h('h1', {}, r.j.libelle), h('p', {}, 'Choisissez votre nom.'),
      h('div', { class: 'liste' }, ...r.j.inscrits.map(p => h('button', { disabled: p.signe, onclick: () => signature(p, r.j.libelle) }, h('span', {}, p.nom), h('span', {}, p.signe ? 'Signé ✓' : '›')))),
      h('button', { class: 'sec plein', onclick: liste }, 'Actualiser'));
  }

  // Tracé repris de l'application d'émargement v3.2 en production (le cadre reçoit les gestes, le SVG ne fait qu'afficher).
  function signature(personne, libelle) {
    let dessin = false, trace = null, points = 0;
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const cadre = h('div', { class: 'signature-box', id: 'cadre' }); cadre.append(svg);
    const coche = h('input', { type: 'checkbox', id: 'confirme' }), message = h('p', { class: 'note' }), valider = h('button', { class: 'plein', id: 'valider' }, 'Valider mon émargement');
    carte(h('button', { class: 'sec', onclick: liste }, '← Retour'), h('h1', {}, personne.nom), h('p', {}, libelle), h('p', {}, h('strong', {}, 'Signez dans le cadre avec le doigt')), cadre,
      h('div', { class: 'ligne' }, h('button', { class: 'sec', onclick: () => { svg.replaceChildren(); points = 0; dessin = false; } }, 'Effacer')),
      h('label', { class: 'confirm' }, coche, h('span', {}, 'J’atteste être présent(e) à ce créneau et je confirme cette signature.')), valider, message);
    const geometrie = () => svg.setAttribute('viewBox', `0 0 ${Math.max(1, cadre.clientWidth)} ${Math.max(1, cadre.clientHeight)}`);
    geometrie();
    const point = (x, y) => { const r = cadre.getBoundingClientRect(); return { x: x - r.left, y: y - r.top, dedans: x >= r.left && y >= r.top && x <= r.right && y <= r.bottom }; };
    const finir = () => { dessin = false; trace = null; };
    const commencer = (x, y) => {
      const p = point(x, y); if (!p.dedans) return false;
      geometrie(); trace = document.createElementNS(NS, 'path');
      for (const [k, v] of Object.entries({ d: `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + .1).toFixed(1)} ${(p.y + .1).toFixed(1)}`, fill: 'none', stroke: '#111820', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) trace.setAttribute(k, v);
      svg.append(trace); dessin = true; points++; return true;
    };
    const suivre = (x, y) => { if (!dessin) return; const p = point(x, y); if (!p.dedans) return finir(); trace.setAttribute('d', trace.getAttribute('d') + ` L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`); points++; };
    cadre.addEventListener('touchstart', e => { const t = e.touches[0]; if (t && commencer(t.clientX, t.clientY)) e.preventDefault(); }, { passive: false });
    cadre.addEventListener('touchmove', e => { const t = e.touches[0]; if (t && dessin) { e.preventDefault(); suivre(t.clientX, t.clientY); } }, { passive: false });
    cadre.addEventListener('touchend', e => { if (dessin) e.preventDefault(); finir(); }, { passive: false });
    cadre.addEventListener('touchcancel', finir);
    cadre.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || (e.pointerType === 'mouse' && e.button !== 0)) return; if (commencer(e.clientX, e.clientY)) { try { cadre.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); } });
    cadre.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') suivre(e.clientX, e.clientY); });
    cadre.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') finir(); });
    cadre.addEventListener('contextmenu', e => e.preventDefault());

    function image(echelle) {
      return new Promise((resoudre, rejeter) => {
        const w = cadre.clientWidth, hh = cadre.clientHeight, clone = svg.cloneNode(true);
        clone.setAttribute('xmlns', NS); clone.setAttribute('width', w); clone.setAttribute('height', hh);
        const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' })), img = new Image();
        img.onload = () => { const c = document.createElement('canvas'); c.width = Math.round(w * echelle); c.height = Math.round(hh * echelle); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resoudre(c.toDataURL('image/png')); };
        img.onerror = () => { URL.revokeObjectURL(url); rejeter(new Error('Impossible de préparer la signature.')); };
        img.src = url;
      });
    }
    valider.addEventListener('click', async () => {
      if (points < 4) { message.textContent = 'Merci de signer clairement dans le cadre.'; return; }
      if (!coche.checked) { message.textContent = 'Merci de cocher la confirmation.'; return; }
      valider.disabled = true; valider.textContent = 'Envoi…';
      try {
        let data = await image(1); for (let e = .7; data.length > 55000 && e > .2; e -= .2) data = await image(e);
        // La demande est conservée telle quelle jusqu'à la réponse : un rejeu après coupure ne crée pas de doublon.
        const demande = { reqId: 'PF-' + alea(), input: { jeton, inscriptionRecordId: personne.ins, signature: data }, nom: personne.nom };
        try { localStorage.setItem(cleAttente, JSON.stringify(demande)); } catch (_) {}
        envoyer(demande);
      } catch (e) { valider.disabled = false; valider.textContent = 'Valider mon émargement'; message.textContent = e.message; }
    });
  }

  async function envoyer(d) {
    carte(h('h1', {}, d.nom), h('p', {}, 'Envoi de la signature…'));
    let r; try { r = await appel('/app/_emg/signer', { reqId: d.reqId, input: d.input }); }
    catch (e) { return erreur('Signature PAS ENCORE enregistrée', 'Le réseau a coupé. La signature est gardée sur ce téléphone : réessayez.', () => envoyer(d)); }
    if (r.code >= 500 || r.code === 429) return erreur('Signature PAS ENCORE enregistrée', 'Le service est momentanément indisponible. La signature est gardée sur ce téléphone.', () => envoyer(d));
    localStorage.removeItem(cleAttente);
    if (r.code === 409 && r.j.error && r.j.error.type === 'DEJA_SIGNE') return erreur('Déjà signé', 'Une signature existe déjà pour vous sur ce créneau.', liste);
    if (r.code !== 200) return erreur('Signature refusée', (r.j.error && r.j.error.message) || 'Demande refusée.', liste);
    mesurer('signature', r.ms);
    suivreArchivage(d, r.ms);
  }

  async function suivreArchivage(d, ms) {
    const puce = h('span', { class: 'puce att', id: 'etat' }, 'Archivage de la preuve en attente…'), debut = performance.now();
    carte(h('div', { class: 'grand' }, h('div', { class: 'coche' }, '✓'), h('h1', {}, 'Signature enregistrée'), h('p', {}, d.nom), h('p', {}, puce),
      h('p', { class: 'note' }, `Enregistrement : ${(ms / 1000).toFixed(1)} s`), h('button', { class: 'plein', onclick: liste }, 'Participant suivant')));
    for (let i = 0; i < 40 && puce.isConnected; i++) {
      await new Promise(f => setTimeout(f, i < 5 ? 800 : 3000));
      let r; try { r = await appel('/app/_preuves/etat', { reqIds: [d.reqId] }); } catch (e) { continue; }
      const p = r.j[d.reqId];
      if (p && p.preuve === 'archivee' && p.conservee === true) { puce.className = 'puce ok'; puce.textContent = 'Preuve archivée dans Drive'; mesurer('archivage', Math.round(performance.now() - debut)); return; }
      if (p && p.preuve === 'echec') { puce.className = 'puce err'; puce.textContent = 'Archivage en échec : prévenez le formateur'; return; }
    }
    if (puce.isConnected) puce.textContent = 'Signature enregistrée, archivage toujours en attente';
  }

  window.addEventListener('hashchange', () => location.reload());
  if (!jeton) return erreur('Lien incomplet', 'Scannez de nouveau le QR code affiché par le formateur.');
  let attente = null; try { attente = JSON.parse(localStorage.getItem(cleAttente) || 'null'); } catch (_) {}
  if (attente && attente.input && attente.input.jeton === jeton) return erreur('Signature non envoyée', `La signature de ${attente.nom} n’a pas encore été confirmée.`, () => envoyer(attente));
  liste();
})();
