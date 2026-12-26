'use strict';
const $ = id => document.getElementById(id), DEMO = 'demo' in document.documentElement.dataset;
const br = (x, d = 0) => x == null ? '--' : x.toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
const cls = (e, s) => { if (e.className !== s) e.className = s; };
const el = (tag, txt, c) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (c) e.className = c; return e; };
const level = s => s === 4 ? 'bad' : s === 3 ? 'warn' : '';
let D = null, page = 0, lastOk = 0, trace = [], filled = false, rec = null, recT = 0;

const CORES = [['Vermelho', '#ff2b2b'], ['Laranja', '#ff7a1a'], ['Amarelo', '#ffe11a'], ['Verde', '#35f08a'], ['Azul', '#2aa5ff'], ['Rosa', '#ff4fa3']];
const cv = $('cv'); let est = 0, cor = 0, pico = false, last = 0, acc = 0, booted = false, hiT = 0, loT = 0, known = '', mapT = -9e9;
try { const e = +localStorage.getItem('estilo'); if (ESTILOS[e]) est = e; } catch {}
G = cv.getContext('2d');


const ENG = [['Borboleta', 'thr', '%', 1], ['Carga do motor', 'load', '%', 0], ['Rotação', 'rpm', 'rpm', 0], ['Pressão do coletor', 'map', 'kPa', 0],
  ['Ar admitido', 'air', 'kg/h', 1], ['Avanço da ignição', 'adv', '°', 1], ['Correção curta', 'stft', '%', 1], ['Correção longa', 'ltft', '%', 1],
  ['Ar da admissão', 'iat', '°C', 0], ['Consumo', 'lph', 'L/h', 2], ['Etanol estimado pela ECU', 'alc', '%', 0], ['Ventoinha', 'fan', '', -1], ['Ar-condicionado', 'ac', '', -1]];
for (const [n, k, u] of ENG) { const d = el('div'), dd = el('dd'), b = el('b'); b.id = 'e_' + k; dd.append(b, ' ', el('i', u)); d.append(el('dt', n), dd); $('eng').append(d); }
for (let i = 1; i < 5; i++) { const p = el('p', i + 'º '), b = el('b'); b.id = 'j' + i; p.append(b, ' ms'); $('inj').append(p); }

const CHECKS = ['Temperatura do motor', 'Bateria e alternador', 'Mistura de combustível', 'Sonda antes do catalisador', 'Catalisador', 'Corpo de borboleta', 'Marcha lenta', 'Injetores', 'Códigos de falha'];
const STX = ['Sem leitura', 'Aguardando', 'Normal', 'Atenção', 'Problema'];
const HELP = [
  ['', 'Motor aquecendo.', 'Dentro da faixa.', 'Acima do normal. Reduza o ritmo e observe.', 'Superaquecendo. Pare em local seguro e desligue o motor. Não abra o reservatório quente.'],
  ['', 'Avaliando após a partida.', 'Tensão adequada.', 'Tensão fora do ideal. Teste a bateria e o alternador.', 'Tensão crítica. O carro pode não religar.'],
  ['', 'Precisa do motor quente. Após abastecer, espera 30 km de reaprendizado.', 'Correções dentro de ±10%.', 'A central está corrigindo bastante a mistura.', 'Correção acima de 20%. Leve para verificar entrada de ar, bicos, pressão e sonda.'],
  ['', 'Precisa de 30 s com o motor quente.', 'Alternando entre rica e pobre, como deve.', 'Oscilando pouco ou devagar. Pode ser sonda, chicote ou escapamento.', ''],
  ['', 'Precisa de 30 s com o motor quente.', 'Sem sinal de desgaste nesta janela.', 'A segunda sonda acompanha a primeira. É um indício, não uma confirmação.', ''],
  ['', 'Fique parado, motor quente e ar desligado, por 20 s.', 'Abertura em marcha lenta perto da referência (cerca de 14%).', 'Abertura em marcha lenta fora do comum. Pode ser sujeira ou falta de adaptação.', ''],
  ['', 'Fique parado, motor quente e ar desligado, por 20 s.', 'Rotação estável.', 'Rotação oscilando ou fora de 600 a 1.050 rpm.', ''],
  ['', 'Avaliado em marcha lenta.', 'Comando parecido nos quatro cilindros.', 'Um cilindro recebe comando diferente dos outros.', ''],
  ['', 'Consultando a central.', 'Nenhum código guardado.', 'Há código pendente, ainda não confirmado.', 'Há falha registrada. Veja abaixo.']];
for (const c of CHECKS) { const li = el('li'); li.append(el('b', c), el('span'), el('p')); $('checks').append(li); }

const DTC = {P0105:'Sensor de pressão do coletor',P0106:'Pressão do coletor fora da faixa',P0107:'Sensor de pressão do coletor, sinal baixo',P0108:'Sensor de pressão do coletor, sinal alto',P0110:'Sensor de temperatura do ar',P0112:'Temperatura do ar, sinal baixo',P0113:'Temperatura do ar, sinal alto',P0115:'Sensor de temperatura do motor',P0116:'Temperatura do motor incoerente',P0117:'Temperatura do motor, sinal baixo',P0118:'Temperatura do motor, sinal alto',P0120:'Sensor da borboleta',P0121:'Sensor da borboleta incoerente',P0122:'Sensor da borboleta, sinal baixo',P0123:'Sensor da borboleta, sinal alto',P0130:'Sonda lambda antes do catalisador',P0131:'Sonda dianteira, tensão baixa',P0132:'Sonda dianteira, tensão alta',P0133:'Sonda dianteira, resposta lenta',P0134:'Sonda dianteira sem atividade',P0135:'Aquecedor da sonda dianteira',P0136:'Sonda depois do catalisador',P0137:'Sonda traseira, tensão baixa',P0138:'Sonda traseira, tensão alta',P0140:'Sonda traseira sem atividade',P0141:'Aquecedor da sonda traseira',P0170:'Ajuste de combustível',P0171:'Mistura pobre',P0172:'Mistura rica',P0201:'Circuito do injetor 1',P0202:'Circuito do injetor 2',P0203:'Circuito do injetor 3',P0204:'Circuito do injetor 4',P0221:'Segundo sensor da borboleta',P0300:'Falhas de combustão em vários cilindros',P0301:'Falha de combustão no cilindro 1',P0302:'Falha de combustão no cilindro 2',P0303:'Falha de combustão no cilindro 3',P0304:'Falha de combustão no cilindro 4',P0325:'Sensor de detonação',P0335:'Sensor de rotação',P0340:'Sensor de fase',P0351:'Bobina de ignição 1',P0352:'Bobina de ignição 2',P0420:'Eficiência baixa do catalisador',P0443:'Válvula do cânister',P0460:'Sensor de nível de combustível',P0480:'Relé da ventoinha 1',P0500:'Sensor de velocidade',P0505:'Controle da marcha lenta',P0560:'Tensão do sistema',P0562:'Tensão do sistema baixa',P0563:'Tensão do sistema alta',P0601:'Memória da central',P0606:'Processador da central'};

function mixText(d) {
  const v = d.v, s = d.st[2];
  if (!d.on || d.trim == null) return '';
  if (d.cut) return 'Injeção cortada na desaceleração';
  if (v.ect < 75) return 'Avaliação começa com o motor quente';
  if (d.learn > 0) return `Reaprendendo o combustível: faltam ${br(Math.ceil(d.learn))} km`;
  const t = d.trim, a = br(Math.abs(t), 0) + '%';
  if (Math.abs(t) <= 10) return 'Mistura equilibrada' + (s === 3 || s === 4 ? ' agora, média ainda alta' : '');
  return t > 0 ? `Tende a pobre: a central aumenta ${a}` : `Tende a rica: a central reduz ${a}`;
}

function draw() {
  const d = D, v = d.v;
  if (filled && cor !== d.cfg.acc && !$('cfg').contains(document.activeElement)) pinta(d.cfg.acc);
  document.querySelector('[data-p="3"]').classList.toggle('flag', d.st.includes(4));
  if (page === 0) {
    const parked = !(v.spd > 5);
    put($('kmlT'), parked ? 'Consumo parado' : 'Consumo agora'); put($('kml'), parked ? br(d.lph, 1) : d.kml >= 60 ? '60+' : br(d.kml, 1)); put($('kml').nextElementSibling, parked ? 'L/h' : 'km/L');
    put($('avg'), br(d.trip.kml, 1)); put($('fuel'), br(v.fuel)); cls($('fuel'), v.fuel != null && v.fuel <= 7 ? 'warn' : ''); put($('range'), d.range == null ? '--' : br(Math.round(d.range / 10) * 10)); put($('mixS'), mixText(d));
  }
  if (page === 1) {
    for (const [, k, , dec] of ENG) { const x = k === 'lph' ? d.lph : v[k]; put($('e_' + k), dec < 0 ? (x == null ? '--' : x ? 'Ligado' : 'Desligado') : br(x, dec)); }
    for (let i = 1; i < 5; i++) put($('j' + i), br(v['inj' + i], 2));
    chart();
  }
  if (page === 2) {
    const t = $('trips'); t.replaceChildren();
    for (const [name, p] of [['Este percurso', d.trip], ['Desde o abastecimento', d.tank]]) {
      const box = el('div'), tb = el('table'); box.append(el('h2', name));
      const h = Math.floor(p.s / 3600), m = Math.floor(p.s / 60) % 60;
      for (const [a, b] of [['Distância', br(p.km, 1) + ' km'], ['Combustível estimado', br(p.l, 2) + ' L'], ['Média', p.kml ? br(p.kml, 1) + ' km/L' : '--'], ['Motor ligado', h ? `${h} h ${m} min` : `${m} min`], ['Custo', d.cfg.price ? (p.l * d.cfg.price).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : 'informe o preço']]) {
        const tr = el('tr'); tr.append(el('td', a), el('td', b)); tb.append(tr); }
      box.append(tb); t.append(box);
    }
    put($('calib'), d.cfg.full ? `Calibração atual: ${br(d.cfg.calib, 3)}. No próximo tanque cheio, informe os litros para afinar o consumo.` : 'Para calibrar o consumo, complete o tanque duas vezes seguidas e registre os litros.');
  }
  if (page === 3) {
    const good = d.st.filter(s => s === 2).length, alert = d.st.filter(s => s > 2).length;
    put($('sum'), !d.on ? 'Ligue a ignição para verificar' : alert ? `${alert} ${alert > 1 ? 'itens pedem' : 'item pede'} atenção` : `${good} de ${CHECKS.length} verificações normais`);
    const val = [v.ect != null && br(v.ect) + ' °C', v.batt != null && br(v.batt, 1) + ' V', d.trim != null && (d.trim > 0 ? '+' : '') + br(d.trim, 0) + '%', '', '', '', '', '', ''];
    [...$('checks').children].forEach((li, i) => { const s = d.st[i]; cls(li, 's' + s); put(li.children[1], STX[s] + (val[i] ? ' · ' + val[i] : '')); put(li.children[2], s ? HELP[i][s] : d.on ? 'Seu carro não informa este dado.' : ''); });
    const box = $('dtc'); box.replaceChildren();
    if (!d.dtc.length) { const li = el('li'); li.append(el('p', d.st[8] === 2 ? 'Nenhum código guardado na central.' : 'Aguardando leitura.')); box.append(li); }
    for (const c of d.dtc) { const li = el('li', null, c.p ? 's3' : 's4'); li.append(el('b', c.c), el('span', c.p ? 'Pendente' : 'Confirmado'), el('p', DTC[c.c] || 'Código sem descrição neste painel. Pesquise pelo código e pelo modelo.')); box.append(li); }
  }
  if (!filled) { filled = true; const f = $('cfg').elements; pinta(d.cfg.acc); f.shift.value = d.cfg.shift; f.tw.value = d.cfg.tw; f.price.value = d.cfg.price || ''; $('refuel').elements.mix.value = d.cfg.mix; }
  put($('info'), `${br(d.hz)} leituras por segundo. Massa de ar ${d.airm ? 'medida pela central' : 'estimada'}.`);
}

function chart() {
  const c = $('o2'), r = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight, css = getComputedStyle(document.documentElement);
  if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h);
  x.font = '600 15px "Saira Condensed"'; x.lineWidth = 1; x.strokeStyle = css.getPropertyValue('--line'); x.fillStyle = css.getPropertyValue('--dim');
  const Y = z => h - 4 - z * (h - 8), now = performance.now();
  for (const [z, t] of [[.1, 'pobre'], [.45, '0,45 V'], [.9, 'rica']]) { x.beginPath(); x.moveTo(46, Y(z)); x.lineTo(w, Y(z)); x.stroke(); x.fillText(t, 0, Y(z) + 5); }
  for (const [k, col] of [[2, '--cold'], [1, '--acc']]) { x.beginPath(); x.strokeStyle = css.getPropertyValue(col); x.lineWidth = 2; let pen = false;
    for (const p of trace) { if (p[k] == null) { pen = false; continue; } const px = 46 + (w - 46) * (1 - (now - p[0]) / 20000); if (px < 46) continue; pen ? x.lineTo(px, Y(p[k])) : x.moveTo(px, Y(p[k])); pen = true; } x.stroke(); }
}

function pinta(i) { cor = i; ACC = CORES[i][1]; document.documentElement.style.setProperty('--acc', ACC); [...$('cor').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }
CORES.forEach((c, i) => { const b = el('button'); b.type = 'button'; b.style.background = c[1]; b.setAttribute('aria-label', c[0]); b.onclick = () => pinta(i); $('cor').append(b); });
function estilo(i) { est = i; [...$('abas').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); try { localStorage.setItem('estilo', i); } catch {} }
ESTILOS.forEach((e, i) => { const b = el('button', e.n); b.onclick = () => estilo(i); $('abas').append(b); }); estilo(est);
for (const [e, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['pointerleave', false]]) cv.addEventListener(e, () => pico = v); cv.addEventListener('contextmenu', e => e.preventDefault());

// Leitura nova -> alvo dos ponteiros. Os números mostram sempre a leitura real.
function alimenta(d) {
  const v = d.v, now = performance.now(); if (d.on && !booted) { booted = true; S.boot = 0; } SHIFT = d.cfg.shift; S.on = !!d.on || !bt.ligado(); S.rpmT = v.rpm; S.spd = v.spd; S.thr = v.thr; S.loadT = v.load; S.ect = v.ect; S.batt = v.batt; S.inj = v.inj1; S.corr = d.trim; S.gear = d.gear; S.run = d.run; S.pk = d.pk; S.st = d.st; S.lamV = v.o2a ?? 0;
  const vale = v.rpm > 400 && v.ect >= 60 && v.fsys !== 1; if (!vale || v.o2a > .5) hiT = now; if (!vale || v.o2a < .4) loT = now;
  S.lam = v.o2a == null || !(v.rpm > 400) ? '--' : d.cut ? 'CORTE' : !vale ? 'FRIA' : now - loT > 2500 ? 'RICA' : now - hiT > 2500 ? 'POBRE' : 'OK';
  const k = d.dtc.map(c => c.c).join(); if (k !== known) { const n = d.dtc.find(c => !known.includes(c.c)); known = k; if (n) { S.dtc = [n.c, (DTC[n.c] || 'Veja em Saúde').toUpperCase()]; S.dtcT = 6; } }
  if (d.on && v.rpm != null) { S.log.push([v.rpm / MAXR, (v.thr ?? 0) / 100, v.o2a ?? 0]); if (S.log.length > 160) S.log.shift(); if (v.load != null) { S.trail.push([v.rpm, v.load]); if (S.trail.length > 24) S.trail.shift(); } }
}
function quadro(n) {
  const dt = Math.min(.2, (n - last) / 1000); last = n; acc += dt; requestAnimationFrame(quadro); if (acc < .03) return; const h = acc; acc = 0;
  S.t += h; if (booted) S.boot += h; const f = 1 - Math.exp(-h / .18); S.rpm += ((S.rpmT ?? 0) - S.rpm) * f; S.load += ((S.loadT ?? 0) - S.load) * f;
  if (S.rpm > S.pkR) { S.pkR = S.rpm; S.pkT = 2.5; } else if ((S.pkT -= h) < 0) S.pkR = Math.max(S.rpm, S.pkR - 2600 * h);
  S.hotT = S.st[0] === 4 ? S.hotT + h : 0; S.dtcT = Math.max(0, S.dtcT - h); if (page !== 0) return;
  const w = cv.clientWidth, r = Math.min(2.5, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(w * r * .75); }
  G.setTransform(cv.width / 320, 0, 0, cv.width / 320, 0, 0); box(0, 0, 320, 240, K); if (!booted) S.boot = BOOT; ESTILOS[est].f(vista(pico)); if (S.boot >= BOOT) avisos(ESTILOS[est].a);
}
async function mapa() {   // o mapa muda devagar: um pedido a cada 3 s, só com o estilo aberto
  const n = performance.now(); if (page !== 0 || est !== 1 || n - mapT < 3000) return; mapT = n;
  try { const m = 1 ? bt.mapa() : await (await fetch('/api/map', {signal: AbortSignal.timeout(1200), cache: 'no-store'})).json(); if (Array.isArray(m) && m.length === NX * NY) montaMapa(m.map(Number)); } catch {}
}
$('limpa').onclick = e => { mapT = -9e9; send(e.target, '/api/clearmap', {}, 'Mapa limpo'); };

function status() {
  const m = $('msg'), stale = !D || performance.now() - lastOk > 500; let s = '', c = '';
  if ($('nav').hidden) { m.hidden = true; return; }
  if (stale || !D.on) [s, c] = bt.aviso();
  else if (D.st[0] === 4) { s = 'Motor superaquecendo. Pare em local seguro e desligue.'; c = 'bad'; }
  if (stale && D && D.on) { D = {...D, on: 0, lph: null, kml: null, range: null, trim: null, v: {}, st: D.st.map(() => 0), dtc: [], gear: -1, fora: 1}; alimenta(D); draw(); }
  put(m, s); cls(m, c); m.hidden = !s;
}
function take(d) {
  D = d; lastOk = performance.now(); trace.push([lastOk, d.v.o2a, d.v.o2b]); while (trace.length && lastOk - trace[0][0] > 20500) trace.shift();
  if (rec && lastOk - recT > 1000) { recT = lastOk; if (rec.length < 20000) rec.push([new Date().toLocaleTimeString('pt-BR'), ...Object.values(d.v), d.lph, d.trim].map(x => x == null ? '' : typeof x === 'number' ? String(x).replace('.', ',') : x).join(';')); put($('rec'), `Parar e salvar (${rec.length - 1} s)`); }
  alimenta(d); draw(); mapa();
}
async function post(path, o) {
  bt.post(path, o); return true;
}
async function send(btn, path, o, done) {
  const old = btn.textContent; btn.disabled = true;
  try { await post(path, o); put(btn, done); } catch { put(btn, 'Não salvou. Tente de novo'); }
  setTimeout(() => { put(btn, old); btn.disabled = false; }, 1800);
}
async function loop() {
  for (;;) {
    const n = bt.next(); if (n) take(n);
    await new Promise(r => setTimeout(r, document.hidden ? 1000 : 150));
  }
}
function go(p) { page = p; document.querySelectorAll('.page').forEach((s, i) => s.hidden = i !== p); document.querySelectorAll('nav button').forEach((b, i) => i === p ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); if (D) draw(); }
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.p); });
$('zero').onclick = e => send(e.target, '/api/trip', {}, 'Percurso zerado');
$('refuel').onsubmit = e => { e.preventDefault(); const f = e.target.elements; send(e.submitter || e.target.querySelector('.pri'), '/api/refuel', {l: f.l.value || 0, mix: f.mix.value, full: f.full.checked ? 1 : 0}, 'Registrado'); };
$('cfg').onsubmit = e => { e.preventDefault(); const f = e.target.elements; send(e.submitter || e.target.querySelector('.pri'), '/api/cfg', {acc: cor, bright: D ? D.cfg.bright : 100, shift: f.shift.value, tw: f.tw.value, price: f.price.value || 0}, 'Salvo'); };
$('fs').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
$('rec').onclick = e => {
  if (!rec) { if (!D) return; rec = ['hora;' + Object.keys(D.v).join(';') + ';litros_hora;correcao_total']; e.target.classList.add('live'); return; }
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rec.join('\r\n')], {type: 'text/csv'})); a.download = 'leituras-sandero.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  rec = null; e.target.classList.remove('live'); put(e.target, 'Gravar leituras');
};
// Liga o painel ao leitor: conecta, vigia e religa sozinho.
const bt = (() => {
  const L = new Leitor(), T = $('liga'), B = $('ligaB'), X = $('ligaS'); let M = null, dados = null, fila = [], vez = 0, fase = '', salvo = 0, saveKm = -1, on = false, trava = null, jaLeu = false;
  const diz = t => put(X, t), f = (n, ...a) => M['_' + n](...a), ler = () => { dados = JSON.parse(M.UTF8ToString(f('estado'))); return dados; }, passo = () => M.ccall('passo', null, [], [], {async: true});
  const mostra = v => { T.hidden = !v; document.querySelector('main').hidden = $('nav').hidden = v; }; mostra(true);
  const b64 = u => btoa(String.fromCharCode(...u)), un = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  function guarda() { try { const p = f('guarda'); localStorage.setItem('sandero-bt', b64(M.HEAPU8.slice(p, p + f('tamanho')))); } catch {} salvo = performance.now(); saveKm = dados?.trip.km ?? -1; }
  async function acesa() { try { if (vez && !document.hidden && (!trava || trava.released)) trava = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', acesa); addEventListener('pagehide', () => M && guarda());
  async function apaga() { for (let i = 0; i < 12 && dados.on; i++) { await passo(); ler(); } }        // valor antigo nunca fica na tela
  // Nunca desiste. Cada parada seguida sobe um nível: refaz a conversa, reinicia o leitor, reabre o Bluetooth.
  async function vida(p, eu) {
    let nivel = 0, erros = 0, mudo = 0, desde = 0;
    while (eu === vez) {
      while (fila.length) { fila.shift()(); guarda(); }
      if (!L.vivo) {
        if (L.port) { L.quedas++; await L.fecha(); } await apaga(); fase = jaLeu ? 'religa' : 'abre'; if (!erros) diz('Conectando...');
        try { await L.abre(p); erros = 0; } catch (e) { L.anota('abrir: ' + e.message); await L.fecha(); if (eu !== vez) break; erros++; fase = 'longe'; diz('Não consegui abrir o leitor. Feche outros apps de OBD e chegue perto.'); await espera(Math.min(6000, 1000 + 1000 * erros)); continue; }
      }
      if (!L.pronto) {
        if (!jaLeu) diz('Falando com o carro. Pode levar até 30 segundos.'); const r = await L.prepara(nivel >= 1, mudo % 4 === 3); if (eu !== vez) break;
        if (r === true) { mudo = 0; desde = performance.now(); } else if (r === 'carro') { mudo++; await apaga(); fase = 'carro'; diz('O carro não respondeu. Ligue a ignição.'); await espera(1500); continue; } else { L.anota('leitor nao respondeu'); fase = 'religa'; await apaga(); nivel = 1; await L.fecha(); L.quedas++; await espera(700); continue; }
      }
      await passo(); ler(); if (dados.on) { fase = 'ok'; if (!jaLeu) { jaLeu = true; mostra(false); } } if (nivel && performance.now() - desde > 30000) nivel = 0;
      if (L.parado()) { L.reinicios++; nivel++; L.anota('PAROU DE LER, nivel ' + nivel); fase = 'religa'; L.pronto = false; if (nivel >= 3) { await L.fecha(); nivel = 1; } }
      if (on && !dados.on || performance.now() - salvo > 60000 && dados.trip.km !== saveKm) guarda(); on = dados.on; if (!on) await espera(150);
    }
  }
  async function comeca(p) { const eu = ++vez; await limite(L.fecha(), 4000); if (eu !== vez) return; L.proto = ''; acesa(); vida(p, eu).catch(e => { L.anota('erro: ' + e.message); fase = 'erro'; mostra(true); diz('Algo deu errado. Toque em CONECTAR de novo.'); }); }
  async function escolhe() { let p; try { p = await navigator.serial.requestPort(); } catch (e) { L.anota('escolha: ' + e.name); diz('Nenhum leitor escolhido. Pareie no Bluetooth e toque em CONECTAR.'); return; } diz('Conectando...'); comeca(p); }
  B.onclick = escolhe;
  (async () => {
    if (!('serial' in navigator)) { B.hidden = true; diz(isSecureContext ? 'Abra esta página no Chrome do Android, atualizado.' : 'Abra pelo link que você recebeu, no Chrome.'); return; }
    B.disabled = true; try { M = await Nucleo({pede: (q, ms) => L.pede(q, ms)}); } catch { diz('A página não carregou inteira. Feche e abra de novo.'); return; } f('inicia');
    try { const t = localStorage.getItem('sandero-bt'); if (t) { const u = un(t); if (u.length === f('tamanho')) { M.HEAPU8.set(u, f('espaco')); f('restaura'); } } } catch {}
    ler(); B.disabled = false; try { const ps = await navigator.serial.getPorts(); if (ps.length === 1 && !vez) comeca(ps[0]); } catch {}
  })();
  const info = () => ['Painel Sandero Bluetooth', 'Leitor: ' + (L.versao || '?'), 'Protocolo: ' + (L.proto || '?') + (L.proto === '6' ? ' (CAN 500k)' : ''), 'Leituras/s: ' + br(dados?.hz), 'Parou de ler: ' + L.reinicios + ' vezes', 'Quedas do Bluetooth: ' + L.quedas].join('\n');
  const botao = (t, fn) => { const b = el('button', t); b.type = 'button'; $('limpa').after(b); b.onclick = () => fn(b); };
  botao('Copiar diagnóstico', async b => { try { await navigator.clipboard.writeText(info() + '\n\n' + L.log.join('\n')); put(b, 'Copiado'); } catch { put(b, 'Não copiou'); } setTimeout(() => put(b, 'Copiar diagnóstico'), 1800); }); botao('Trocar leitor', () => { jaLeu = false; mostra(true); escolhe(); });
  const num = (x, a, z) => { x = +x; if (!(x >= a && x <= z)) throw new Error('valor'); return x; };
  return {
    L, info, mapa: () => JSON.parse(M.UTF8ToString(f('mapa'))), ligado: () => fase === 'ok' || fase === 'carro',
    next: () => dados && jaLeu && (fase === 'carro' || performance.now() - L.bom < 1600) ? dados : null,      // só passa leitura fresca
    aviso: () => fase === 'carro' ? ['O carro não respondeu. Ligue a ignição.', ''] : fase === 'longe' ? ['Leitor longe ou usado por outro app. Tentando de novo...', 'bad'] : ['A leitura parou. Religando...', 'bad'],
    post(p, o) { const F = p.endsWith('cfg') ? (a => () => f('ajusta', ...a))([num(o.acc, 0, 5), num(o.shift, 2500, 6200), num(o.tw, 95, 115), num(o.price, 0, 20)]) : p.endsWith('trip') ? () => f('zera') : p.endsWith('clearmap') ? () => f('limpaMapa') : (a => () => f('abastece', ...a))([num(o.l, 0, 60), +(o.full == 1), num(o.mix, 0, 100)]); fila.push(F); }
  };
})();

go(0); setInterval(status, 250); setTimeout(loop, 0); requestAnimationFrame(quadro);
