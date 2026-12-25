// QR code (mode octet, correction M, versions 1 à 10), sans dépendance : aucun lien d'émargement n'est envoyé à un service tiers.
(function (g) {
  const BLOCS = [null, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const EXP = new Array(512), LOG = new Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
  function correction(data, n) {
    let gen = [1];
    for (let i = 0; i < n; i++) { const s = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { s[j] ^= c; s[j + 1] ^= mul(c, EXP[i]); }); gen = s; }
    const r = new Array(n).fill(0);
    for (const d of data) { const f = d ^ r.shift(); r.push(0); for (let j = 0; j < n; j++) r[j] ^= mul(gen[j + 1], f); }
    return r;
  }
  const bch = (v, poly, taille) => { let r = v << taille; const haut = x => 31 - Math.clz32(x); while (r && haut(r) >= haut(poly)) r ^= poly << (haut(r) - haut(poly)); return (v << taille) | r; };

  function qr(texte) {
    const octets = Array.from(new TextEncoder().encode(texte));
    let v = 1, cap = 0;
    for (; v <= 10; v++) { const [, n1, d1, n2 = 0, d2 = 0] = BLOCS[v]; cap = n1 * d1 + n2 * d2; if (octets.length + (v < 10 ? 2 : 3) <= cap) break; }
    if (v > 10) throw new Error('texte trop long pour ce QR code');
    const bits = [], pousser = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    pousser(4, 4); pousser(octets.length, v < 10 ? 8 : 16); octets.forEach(o => pousser(o, 8));
    pousser(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let p = 0; data.length < cap; p++) data.push(p % 2 ? 17 : 236);
    const [ec, n1, d1, n2 = 0, d2 = 0] = BLOCS[v], blocs = [];
    let pos = 0; for (let i = 0; i < n1 + n2; i++) { const n = i < n1 ? d1 : d2, d = data.slice(pos, pos + n); pos += n; blocs.push({ d, e: correction(d, ec) }); }
    const flux = [];
    for (let i = 0; i < Math.max(d1, d2); i++) blocs.forEach(b => { if (i < b.d.length) flux.push(b.d[i]); });
    for (let i = 0; i < ec; i++) blocs.forEach(b => flux.push(b.e[i]));

    const N = 17 + 4 * v, m = Array.from({ length: N }, () => new Array(N).fill(null));
    const mettre = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) m[y][x] = c ? 1 : 0; };
    for (const [ox, oy] of [[0, 0], [N - 7, 0], [0, N - 7]])
      for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) { const d = Math.max(Math.abs(x - 3), Math.abs(y - 3)); mettre(ox + x, oy + y, d !== 2 && d !== 4); }
    for (const cy of ALIGN[v]) for (const cx of ALIGN[v]) {
      if (m[cy][cx] !== null) continue;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) mettre(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    }
    for (let i = 8; i < N - 8; i++) { if (m[6][i] === null) mettre(i, 6, i % 2 === 0); if (m[i][6] === null) mettre(6, i, i % 2 === 0); }
    const format = [];
    for (let i = 0; i < 9; i++) format.push([8, i], [i, 8]);
    for (let i = 0; i < 8; i++) format.push([8, N - 1 - i], [N - 1 - i, 8]);
    format.forEach(([x, y]) => { if (m[y][x] === null) m[y][x] = 0; });
    if (v >= 7) { const info = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = (info >>> i) & 1; mettre(N - 11 + (i % 3), Math.floor(i / 3), b); mettre(Math.floor(i / 3), N - 11 + (i % 3), b); } }
    const libres = [];
    for (let x = N - 1, haut = true; x > 0; x -= 2, haut = !haut) {
      if (x === 6) x--;
      for (let k = 0; k < N; k++) { const y = haut ? N - 1 - k : k; for (const cx of [x, x - 1]) if (m[y][cx] === null) libres.push([cx, y]); }
    }
    libres.forEach(([x, y], i) => { m[y][x] = i < flux.length * 8 ? (flux[i >> 3] >>> (7 - (i % 8))) & 1 : 0; });

    const MASQUES = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];
    function appliquer(k) {
      const r = m.map(l => l.slice());
      libres.forEach(([x, y]) => { if (MASQUES[k](x, y)) r[y][x] ^= 1; });
      const f = bch(k, 0x537, 10) ^ 0x5412, bit = i => (f >>> i) & 1;   // correction M = bits 00
      for (let i = 0; i <= 5; i++) r[i][8] = bit(i);
      r[7][8] = bit(6); r[8][8] = bit(7); r[8][7] = bit(8);
      for (let i = 9; i < 15; i++) r[8][14 - i] = bit(i);
      for (let i = 0; i < 8; i++) r[8][N - 1 - i] = bit(i);
      for (let i = 8; i < 15; i++) r[N - 15 + i][8] = bit(i);
      r[N - 8][8] = 1;
      return r;
    }
    function penalite(r) {
      let p = 0, noirs = 0;
      for (let y = 0; y < N; y++) for (const lire of [x => r[y][x], x => r[x][y]]) { let n = 1; for (let x = 1; x < N; x++) { if (lire(x) === lire(x - 1)) { n++; if (n === 5) p += 3; else if (n > 5) p++; } else n = 1; } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { noirs += r[y][x]; if (x < N - 1 && y < N - 1 && r[y][x] === r[y][x + 1] && r[y][x] === r[y + 1][x] && r[y][x] === r[y + 1][x + 1]) p += 3; }
      return p + Math.floor(Math.abs(noirs * 100 / (N * N) - 50) / 5) * 10;
    }
    let meilleur = null, note = Infinity;
    for (let k = 0; k < 8; k++) { const r = appliquer(k), n = penalite(r); if (n < note) { note = n; meilleur = r; } }
    return meilleur;
  }
  g.qrMatrice = qr;
  g.qrDessiner = function (canvas, texte, cote) {
    const m = qr(texte), marge = 4, t = Math.max(1, Math.floor(cote / (m.length + marge * 2))), taille = (m.length + marge * 2) * t;
    canvas.width = canvas.height = taille;
    const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, taille, taille); c.fillStyle = '#000';
    m.forEach((l, y) => l.forEach((v, x) => { if (v) c.fillRect((x + marge) * t, (y + marge) * t, t, t); }));
  };
})(typeof window === 'undefined' ? globalThis : window);
