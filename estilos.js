// Três estilos de painel em 320 x 240. Só formas chapadas, para caber no ESP32.
let G, ACC = '#ff2b2b';
const W = '#f5f7fa', DIM = '#8b939e', K = '#000000', TILE = '#15181d', LN = '#2b3038', GRN = '#1fdd6e', AMB = '#ffb000', RED = '#ff2b2b';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, seg = (t, a, b) => cl((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
const eo = x => 1 - Math.pow(1 - x, 3), eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, nf = (x, d = 0) => x.toFixed(d).replace('.', ',');
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], cl(k))).toString(16).padStart(2, '0')).join(''); };
const box = (x, y, w, h, c, r = 0) => { G.fillStyle = c; G.beginPath(); r ? G.roundRect(x, y, w, h, r) : G.rect(x, y, w, h); G.fill(); };
const poly = (p, c) => { G.fillStyle = c; G.beginPath(); p.forEach((q, i) => i ? G.lineTo(q[0], q[1]) : G.moveTo(q[0], q[1])); G.closePath(); G.fill(); };
const line = (p, c, w = 1) => { G.strokeStyle = c; G.lineWidth = w; G.lineJoin = 'round'; G.beginPath(); p.forEach((q, i) => i ? G.lineTo(q[0], q[1]) : G.moveTo(q[0], q[1])); G.stroke(); };
const arc = (x, y, r, a, b, c, w) => { G.strokeStyle = c; G.lineWidth = w; G.beginPath(); G.arc(x, y, r, a, b); G.stroke(); };
const dot = (x, y, r, c) => { G.fillStyle = c; G.beginPath(); G.arc(x, y, r, 0, 7); G.fill(); };
const F = {s: '600 # "Saira Condensed"', b: '800 # "Saira Condensed"', c: '600 # "Chakra Petch"', e: 'italic 700 # "Exo 2"'};
const txt = (s, x, y, z, c, f = 's', al = 'left') => { G.font = F[f].replace('#', z + 'px'); G.textAlign = al; G.fillStyle = c; G.fillText(s, x, y); return G.measureText(s).width; };

/* ---------- estado mostrado: vem das leituras do carro ---------- */
const MAXR = 7000, NX = 11, NY = 8; let SHIFT = 5800;
const S = {t: 0, boot: 0, on: false, rpm: 0, rpmT: null, spd: null, thr: null, load: 0, loadT: null, ect: null, batt: null, inj: null, corr: null, lamV: 0, lam: '--', gear: -1, run: [0, 0, 0], pk: [0, 0, 0, 0, 0], st: [], pkR: 0, pkT: 0, hotT: 0, dtc: null, dtcT: 0, log: [], trail: [], cells: 0, z: Array.from({length: NX + 1}, () => Array(NY + 1).fill(0)), seen: Array(NX * NY).fill(false)};
const ou = (x, d = 0) => x == null ? '--' : nf(x, d);
// Nós da superfície: média das células já visitadas; o resto se acomoda pelos vizinhos.
function montaMapa(m) {
  const top = Math.max(600, ...m) * 1.05, N = NX + 1, M = NY + 1, v = [], fix = []; S.cells = m.filter(x => x > 0).length; S.seen = m.map(x => x > 0);
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { let a = 0, n = 0; for (const [p, q] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) if (p >= 0 && q >= 0 && p < NX && q < NY && m[q * NX + p]) { a += m[q * NX + p]; n++; } v.push(n ? a / n / top : 0); fix.push(n > 0); }
  if (S.cells) for (let k = 0; k < 60; k++) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * M + j; if (fix[q]) continue; let a = 0, n = 0; if (i) { a += v[q - M]; n++; } if (i < N - 1) { a += v[q + M]; n++; } if (j) { a += v[q - 1]; n++; } if (j < M - 1) { a += v[q + 1]; n++; } v[q] = a / n; }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) S.z[i][j] = v[i * M + j];
}
const BOOT = 2.8, blink = () => Math.floor(S.t * 5.6) % 2 === 0;           // 2,8 piscadas por segundo
const vista = pico => pico ? {...S, rpm: S.pk[0], rpmT: S.pk[0], spd: S.pk[1], load: S.pk[2], loadT: S.pk[2], ect: S.pk[3] || null, inj: S.pk[4], pkR: S.pk[0], pico: true} : S;
const sweep = b => b < 1.5 ? eio(seg(b, .5, 1.35)) : 1 - eio(seg(b, 1.5, 2.3));
const marcha = s => s.gear < 0 ? '-' : s.gear ? String(s.gear) : 'N', troca = s => !s.pico && s.boot >= BOOT && s.rpmT >= SHIFT - 60 && (s.thr == null || s.thr > 20);
const nivel = i => S.st[i] === 4 ? RED : S.st[i] === 3 ? AMB : null;

/* avisos comuns */
const cabe = (t, x, y, z, w, c, f, al) => { G.font = F[f].replace('#', z + 'px'); const m = G.measureText(t).width; txt(t, x, y, m > w ? z * w / m : z, c, f, al); };
function avisos(f) {
  if (S.hotT > 0 && S.hotT < 1.6) { box(0, 0, 320, 240, RED); txt('TEMPERATURA', 160, 62, 30, W, f, 'center'); txt(ou(S.ect) + '°', 168, 158, 112, W, f === 's' ? 'b' : f, 'center'); box(0, 178, 320, 62, K); cabe('PARE EM LUGAR SEGURO', 160, 218, 32, 290, W, f, 'center'); return; }
  if (S.hotT >= 1.6) { box(0, 206, 320, 34, blink() ? RED : mix(K, RED, .55)); cabe('MOTOR ' + ou(S.ect) + '° - PARE O CARRO', 160, 230, 21, 300, W, f, 'center'); }
  else if (!S.on) { box(0, 206, 320, 34, TILE); cabe('LIGUE A IGNIÇÃO', 160, 230, 21, 300, W, f, 'center'); }
  else if (S.dtcT > 0) { const y = 240 - 34 * eo(cl((6 - S.dtcT) * 4)) * eo(cl(S.dtcT * 4)); box(0, y, 320, 34, AMB); const w = txt(S.dtc[0], 10, y + 25, 23, K, f); cabe(S.dtc[1], 310, y + 24, 20, 285 - w, K, f, 'right'); }
}
const tagPico = (x, y, f) => { box(x, y, 44, 17, ACC, 2); txt('PICO', x + 22, y + 14, 14, K, f, 'center'); };

/* ========== 1. PISTA ========== */
const bz = (p, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]); };
const OUT = s => s < .36 ? bz([[6,166],[6,70],[8,25],[70,25]], s / .36) : [70 + (s - .36) / .64 * 246, 25], INN = s => s < .36 ? bz([[37,166],[37,96],[40,60],[82,60]], s / .36) : [82 + (s - .36) / .64 * 230, 60 - (s - .36) / .64 * 8];
function leds(r, flash) {
  for (let i = 0; i < 12; i++) { const on = r >= SHIFT * (.586 + i * .0345), c = i < 4 ? GRN : i < 8 ? AMB : RED; box(6 + i * 25.8, 5, 23, 11, flash ? (blink() ? '#2aa5ff' : '#0a2c46') : on ? c : mix(K, c, .16), 3); }
}
function pista(s) {
  const b = S.boot, bo = b < BOOT, r = bo ? sweep(b) * MAXR : s.rpm, sh = troca(s);
  if (bo) { const h = sweep(b); for (let i = 0; i < 12; i++) { const d = Math.abs(i - 5.5) / 5.5, c = i < 4 ? GRN : i < 8 ? AMB : RED; box(6 + i * 25.8, 5, 23, 11, h > d * .92 && b > .5 ? c : mix(K, c, .16 * seg(b, 0, .3)), 3); } } else leds(r, sh);
  const N = 58, grow = bo ? eo(seg(b, 0, .5)) : 1;
  for (let i = 0; i < N * grow; i++) { const a = i / N, z = (i + .76) / N, q = a * MAXR, on = q < r, c = q >= 6000 ? RED : q >= SHIFT * .8 ? AMB : W; poly([OUT(a), OUT(z), INN(z), INN(a)], on ? c : q >= 6000 ? '#3a0d0d' : '#1d2127'); }
  if (!bo) { const p = cl(s.pkR / MAXR), q = p + .012; poly([OUT(p), OUT(q), INN(q), INN(p)], ACC); }
  for (let k = 1; k < 7; k++) { const p = INN(k / 7), v = k < 3; txt(k, p[0] + (v ? 9 : 0), p[1] + (v ? (k === 2 ? 14 : 5) : 15), 15, k === 6 ? RED : DIM, 's', 'center'); }
  const k = bo ? eo(seg(b, 1.7, 2.5)) : 1, g = bo ? (b < 2.4 ? '54321N'[Math.floor(seg(b, 1.7, 2.4) * 5.9)] : 'N') : marcha(s);
  if (k > 0) {
    box(131, 82, 62, 84, sh ? (blink() ? RED : W) : TILE, 5); txt(g, 162, 158, 100, sh ? (blink() ? W : K) : W, 'b', 'center');
    txt(bo ? 0 : ou(s.spd), 314, 143, 74, mix(K, W, k), 'b', 'right'); txt('KM/H', 314, 162, 16, mix(K, DIM, k), 's', 'right');
    if (s.pico) tagPico(58, 84); else txt('0 A 100', 60, 99, 16, mix(K, DIM, k)); const [rs, ms, best] = s.run, done = rs === 2;
    txt(s.pico ? ou(s.rpm) : rs === 3 ? '--' : nf(ms / 1000, 1), 59, 137, s.pico ? 34 : 40, done && !s.pico ? GRN : rs === 1 ? ACC : W, 'b'); txt(s.pico ? 'RPM' : best && rs !== 1 ? 'MELHOR ' + nf(best / 1000, 1) : 'SEGUNDOS', 60, 158, 15, done && !s.pico ? GRN : mix(K, DIM, k));
  }
  const T = [['MOTOR', ou(s.ect) + (s.ect == null ? '' : '°'), nivel(0), cl(((s.ect ?? 40) - 40) / 80)], ['CARGA', ou(s.loadT), null, cl(s.load / 100)], ['LAMBDA', s.lam, nivel(2), cl(s.lamV)], ['BATERIA', ou(s.batt, 1), nivel(1), cl(((s.batt ?? 11) - 11) / 4)]];
  T.forEach((q, i) => { const e = bo ? eo(seg(b, 1.8 + i * .13, 2.3 + i * .13)) : 1; if (!e) return; const x = 4 + i * 79, y = 172 + (1 - e) * 68, c = q[2]; box(x, y, 75, 64, c || TILE, 4); txt(q[0], x + 7, y + 17, 14, c ? K : DIM); txt(q[1], x + 7, y + 47, q[1].length > 4 ? 23 : 29, c ? K : W, 'b'); box(x + 7, y + 54, 61, 4, c ? mix(c, K, .4) : LN); box(x + 7, y + 54, 61 * q[3], 4, c ? K : ACC); });
}

/* ========== 2. INJEÇÃO ========== */
const heat = z => { const c = ['#1535c9', '#0fa3d8', '#1fdd6e', '#ffd21f', '#ff2b2b'], q = cl(z) * 3.999, i = Math.floor(q); return mix(c[i], c[i + 1], q - i); };
const ZF = (i, j) => { const a = Math.min(NX - 1, Math.floor(i)), c = Math.min(NY - 1, Math.floor(j)), x = i - a, y = j - c, z = S.z; return (z[a][c] * (1 - x) + z[a + 1][c] * x) * (1 - y) + (z[a][c + 1] * (1 - x) + z[a + 1][c + 1] * x) * y; }, PT = (i, j, z) => [30 + i * 11.4 + j * 7.4, 157 - j * 8 + i * 2.6 - z * 66];
function injecao(s) {
  const b = S.boot, bo = b < BOOT, r = bo ? sweep(b) * MAXR : s.rpm, sh = troca(s), up = bo ? eo(seg(b, .9, 2.1)) : 1, gr = bo ? seg(b, 0, .9) : 1;
  for (let i = 0; i < 40; i++) { const q = i / 40 * MAXR; poly([[8 + i * 7.7, 4], [14 + i * 7.7, 4], [11 + i * 7.7, 20], [5 + i * 7.7, 20]], sh ? (blink() ? ACC : '#20242b') : q < r ? (q >= SHIFT ? RED : q >= SHIFT * .8 ? AMB : W) : '#20242b'); }
  const Z = (i, j) => ZF(i, j) * up;
  for (let j = 7; j >= 0; j--) for (let i = 0; i < 11; i++) { if ((i + 7 - j) / 18 > gr) continue; const z = (Z(i, j) + Z(i + 1, j + 1)) / 2, p = [PT(i, j, Z(i, j)), PT(i + 1, j, Z(i + 1, j)), PT(i + 1, j + 1, Z(i + 1, j + 1)), PT(i, j + 1, Z(i, j + 1))], ok = bo || S.seen[j * NX + i], c = heat(bo ? .1 + .8 * up * (j / 8) : z * 1.05); poly(p, ok ? mix(K, c, .75) : '#0e1116'); line([...p, p[0]], ok ? c : '#2b3038', .9); }
  if (!bo && s.rpmT > 400) { const at = (R, m) => { const i = cl((R - 500) / 6000) * NX, j = cl((m - 15) / 85) * NY; return [i, j, PT(i, j, ZF(i, j))]; }, tr = S.trail.map(q => at(q[0], q[1])[2]); tr.forEach((q, i) => i && line([tr[i - 1], q], mix('#555555', W, i / tr.length), 1 + 1.6 * i / tr.length));
    const [i, j, p] = at(s.rpm, s.load), row = [], col = []; for (let a = 0; a <= 11; a++) row.push(PT(a, j, ZF(a, j))); for (let a = 0; a <= 8; a++) col.push(PT(i, a, ZF(i, a))); line(row, W, 1.1); line(col, W, 1.1); dot(p[0], p[1], 6.5, K); dot(p[0], p[1], 5, W); dot(p[0], p[1], 2.6, ACC); }
  const k = bo ? eo(seg(b, 1.9, 2.6)) : 1; txt(!bo && S.on && S.cells < 6 ? 'DIRIJA PARA PREENCHER' : 'MAPA VIVO', 8, 41, S.cells < 6 && !bo ? 12 : 15, mix(K, DIM, k), 'c'); if (k) txt(bo ? 'N' : marcha(s) + (/\d/.test(marcha(s)) ? 'ª' : ''), 8, 78, 38, ACC, 'c'); if (s.pico) tagPico(100, 28, 'c');
  [['KM/H', bo ? 0 : ou(s.spd), W], ['RPM', bo ? Math.round(r) : ou(s.rpmT), W], ['INJEÇÃO MS', ou(s.inj, 1), ACC], [nivel(0) ? 'MOTOR °C' : 'CORREÇÃO %', nivel(0) ? ou(s.ect) : (s.corr > 0 ? '+' : '') + ou(s.corr, 1), nivel(0) || nivel(2) || (s.corr == null ? DIM : GRN)]].forEach((q, i) => { const e = bo ? eo(seg(b, 1.5 + i * .15, 2 + i * .15)) : 1, y = 27 + i * 40.5; if (!e) return; const x = 232 + (1 - e) * 90; box(x, y, 84, 37, TILE, 3); box(x, y, 3, 37, q[2]); txt(q[0], x + 9, y + 12, 11, DIM, 'c'); txt(q[1], x + 80, y + 33, 24, q[2], 'c', 'right'); });
  box(0, 192, 320, 48, '#0a0c10'); for (let i = 1; i < 8; i++) box(i * 40, 192, .7, 48, LN); const n = S.log.length;
  if (n > 1) [[2, GRN], [1, ACC], [0, W]].forEach(([q, c]) => line(S.log.map((l, i) => [320 - (n - 1 - i) * 2, 237 - cl(l[q]) * 28]), c, 1.6));
  txt('RPM', 5, 204, 11, W, 'c'); txt('BORB.', 34, 204, 11, ACC, 'c'); txt('LAMBDA', 76, 204, 11, GRN, 'c');
}

/* ========== 3. PONTEIROS ========== */
const A0 = 2.356, A1 = 4.712;
function dial(x, y, R, k, pk, o) {   // k 0..1, o: ticks, menor, num, zona, luz
  const L = o.lit, P = (a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r], n = o.n * o.m;
  dot(x, y, R, '#0b0c0f'); arc(x, y, R - 1, 0, 6.29, o.ring || '#3a3f48', 2.4); arc(x, y, R - 4.5, 0, 6.29, '#16191e', 3);
  if (o.zone < 1 && L > .5) arc(x, y, R - 11, A0 + A1 * o.zone, A0 + A1, mix(K, RED, L), 5);
  for (let i = 0; i <= n; i++) { if (i / n > L * 1.02) break; const a = A0 + A1 * i / n, M = i % o.m === 0, c = i / n >= o.zone ? RED : W; line([P(a, R - 8), P(a, R - (M ? o.big : o.big * .55) - 6)], M ? c : mix(K, c, .6), M ? 2.6 : 1.2); }
  o.num.forEach((q, i) => { const f = i / (o.num.length - 1); if (f > L * 1.02) return; const p = P(A0 + A1 * f, R - o.big - o.z * .82 - 3); txt(q, p[0], p[1] + o.z * .36, o.z, f >= o.zone ? RED : W, 'e', 'center'); });
  if (pk != null) { const a = A0 + A1 * cl(pk); poly([P(a, R - 13), P(a - .05, R - 2), P(a + .05, R - 2)], AMB); }
  if (o.mid) o.mid();
  const a = A0 + A1 * cl(k), nz = (w, len, c) => poly([P(a + 1.57, w), P(a, len), P(a - 1.57, w), P(a + 3.14, R * .2)], c); if (o.nk > 0) { nz(R * .095, R * .84, mix('#0b0c0f', ACC, .34 * o.nk)); nz(R * .052, R * .82, mix('#0b0c0f', ACC, o.nk)); nz(R * .015, R * .8, mix('#0b0c0f', '#ffffff', .75 * o.nk)); } dot(x, y, R * .13, '#22262c'); arc(x, y, R * .13, 0, 6.29, '#4b515b', 1.4);
}
function ponteiros(s) {
  const b = S.boot, bo = b < BOOT, w = sweep(b), L = bo ? eo(seg(b, .05, .6)) : 1, sh = troca(s), nk = bo ? seg(b, .3, .5) : 1, k = bo ? seg(b, 2.1, 2.7) : 1, g = bo ? 'N' : marcha(s);
  dial(110, 121, 108, bo ? w : s.rpm / MAXR, bo ? null : s.pkR / MAXR, {n: 7, m: 5, big: 15, z: 25, num: [0, 1, 2, 3, 4, 5, 6, 7], zone: 6 / 7, lit: L, nk, ring: sh ? (blink() ? RED : '#4a0d0d') : null, mid() { txt('x1000 rpm', 110, 84, 14, mix('#0b0c0f', DIM, k), 'e', 'center'); txt(bo ? 0 : ou(s.spd), 110, 200, s.spd >= 99.5 ? 37 : 46, mix('#0b0c0f', W, k), 'e', 'center'); txt('km/h', 110, 218, 14, mix('#0b0c0f', DIM, k), 'e', 'center'); }});
  const tc = nivel(0); dial(270, 50, 48, bo ? w : ((s.ect ?? 50) - 50) / 80, bo ? null : (S.pk[3] - 50) / 80, {n: 4, m: 4, big: 8, z: 14, num: ['50', '', '90', '', '130'], zone: .75, lit: L, nk, ring: tc, mid() { txt(bo ? '' : ou(s.ect) + (s.ect == null ? '' : '°'), 270, 88, 17, tc || W, 'e', 'center'); }});
  dial(270, 190, 48, bo ? w : s.load / 100, bo ? null : S.pk[2] / 100, {n: 4, m: 5, big: 8, z: 14, num: ['0', '', '50', '', '100'], zone: 2, lit: L, nk, mid() { txt(bo ? '' : ou(s.loadT), 270, 228, 17, W, 'e', 'center'); }});
  if (k > 0) { txt('água', 226, 112, 13, mix(K, DIM, k), 'e', 'left'); txt('carga', 226, 138, 13, mix(K, DIM, k), 'e', 'left'); box(266, 101, 44, 38, sh ? (blink() ? RED : W) : TILE, 5); txt(g, 288, 133, 37, sh ? (blink() ? W : K) : ACC, 'e', 'center'); }
  if (s.pico) tagPico(2, 4, 'e');
}
const ESTILOS = [{id: 'pista', n: 'Pista', f: pista, a: 's', x: 'Painel de carro de corrida. Luzes de troca no topo, conta-giros em curva, marcha no centro e cronômetro de 0 a 100.'}, {id: 'injecao', n: 'Injeção', f: injecao, a: 'c', d: 'Tela de quem acerta motor. O ponto anda sobre o mapa conforme rotação e carga, com registro correndo embaixo.'}, {id: 'ponteiros', n: 'Ponteiros', f: ponteiros, a: 'e', d: 'Trio de manômetros esportivos. Os ponteiros varrem a escala na partida, e o triângulo âmbar guarda o pico.'}];
