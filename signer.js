// Page PUBLIQUE de signature d'un devis ou d'une convention (recette). Le jeton est dans le fragment de l'adresse : il n'est jamais envoyé à l'hébergeur.
(() => {
  const API = window.BSM_API, app = document.getElementById('app');
  const jeton = (location.hash.match(/s=([a-f0-9]{64})(?![a-f0-9])/) || [])[1] || '';
  const h = (tag, attrs = {}, ...enfants) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== undefined) e.setAttribute(k, v === true ? '' : v); } e.append(...enfants.filter(x => x !== null && x !== undefined)); return e; };
  const carte = (...x) => app.replaceChildren(h('div', { class: 'card' }, ...x.filter(Boolean)));
  const erreur = (titre, texte, reprendre) => carte(h('h1', {}, titre), h('p', {}, texte), reprendre ? h('button', { class: 'plein', onclick: reprendre }, 'Réessayer') : null);
  const jour = d => new Date(String(d).replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')).toLocaleDateString('fr-FR');
  async function appel(nom, corps) {
    const ctl = new AbortController(), fin = setTimeout(() => ctl.abort(), 45000);
    try { const r = await fetch(API + '/app/_j/' + nom, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps), signal: ctl.signal, cache: 'no-store' }); return { code: r.status, j: await r.json().catch(() => ({})) }; }
    finally { clearTimeout(fin); }
  }
  const signe = d => carte(h('div', { class: 'grand' }, h('div', { class: 'coche' }, '✓'), h('h1', {}, 'Document signé'), h('p', {}, `${d.type} ${d.reference} : signature enregistrée. Vous pouvez fermer cette page.`)));

  async function lire() {
    carte(h('p', {}, 'Chargement du document…'));
    let r; try { r = await appel('s_lire', { jeton }); } catch (e) { return erreur('Pas de réseau', 'Le document n’a pas pu être chargé.', lire); }
    if (r.code !== 200) return erreur('Lien indisponible', (r.j.error && r.j.error.message) || 'Lien non valide.', r.code === 429 ? lire : null);
    if (r.j.statut === 'SIGNE') return signe(r.j);
    formulaire(r.j);
  }

  function formulaire(d) {
    let dessin = false, trace = null, points = 0;
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const cadre = h('div', { class: 'signature-box', id: 'cadre' }); cadre.append(svg);
    const nom = h('input', { id: 'nom', autocomplete: 'name', maxlength: 120, 'aria-label': 'Nom et prénom' }), qualite = h('input', { id: 'qualite', maxlength: 120, 'aria-label': 'Qualité ou fonction' });
    nom.value = d.signataire || ''; qualite.value = d.qualite || '';
    const coche = h('input', { type: 'checkbox', id: 'confirme' }), message = h('p', { class: 'puce err', hidden: true }), valider = h('button', { class: 'plein', id: 'signer' }, 'Signer le document');
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(d.pdf), c => c.charCodeAt(0))], { type: 'application/pdf' }));
    carte(h('h1', {}, `${d.type} à lire et signer`), h('p', {}, d.reference + ' · lien valable jusqu’au ' + jour(d.expire)),
      h('p', {}, h('a', { href: url, target: '_blank', rel: 'noopener', id: 'lire-pdf' }, 'Lire le PDF'), ' · ', h('a', { href: url, download: d.nom }, 'Télécharger')),
      h('label', { class: 'note-ligne' }, h('span', {}, 'Nom et prénom'), nom), h('label', { class: 'note-ligne' }, h('span', {}, 'Qualité / fonction'), qualite),
      h('p', {}, h('strong', {}, 'Signez dans le cadre avec le doigt')), cadre,
      h('div', { class: 'ligne' }, h('button', { class: 'sec', onclick: () => { svg.replaceChildren(); points = 0; dessin = false; } }, 'Effacer')),
      h('label', { class: 'confirm' }, coche, h('span', {}, d.consentement)), valider, message);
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
    const dire = t => { message.textContent = t; message.hidden = false; };
    valider.addEventListener('click', async () => {
      if (!nom.value.trim() || !qualite.value.trim()) return dire('Indiquez votre nom et votre qualité.');
      if (points < 4) return dire('Merci de signer clairement dans le cadre.');
      if (!coche.checked) return dire('Merci de cocher la confirmation.');
      valider.disabled = true; valider.textContent = 'Enregistrement…'; message.hidden = true;
      const reprendre = t => { valider.disabled = false; valider.textContent = 'Signer le document'; dire(t); };
      let r;
      try {
        let data = await image(1); for (let e = .7; data.length > 90000 && e > .2; e -= .2) data = await image(e);
        r = await appel('s_signer', { input: { jeton, nom: nom.value, qualite: qualite.value, consentement: true, signature: data } });
      } catch (e) { return reprendre('Pas de réponse : actualisez la page pour vérifier avant de recommencer.'); }
      if (r.code !== 200) return reprendre((r.j.error && r.j.error.message) || 'Signature refusée, réessayez.');
      URL.revokeObjectURL(url); signe(r.j);
    });
  }

  window.addEventListener('hashchange', () => location.reload());
  if (!jeton) return erreur('Lien incomplet', 'Ouvrez le lien de signature complet.');
  lire();
})();
