'use strict';
// Conversa com o leitor ELM327 por Bluetooth: um pedido por vez, sempre esperando o ">".
// Só saem daqui ajustes do próprio leitor e pedidos de LEITURA (01, 03, 07 e 22).
const PERMITIDO = /^(AT(Z|I|E0|L0|S0|H0|AT1|ST32|SP[06]|SH7E0|CRA7E8|D|DPN)|01[0-9A-F]{2}1?|0[37]|22[0-9A-F]{4}1?)$/;
const espera = ms => new Promise(r => setTimeout(r, ms)), limite = (q, ms) => Promise.race([Promise.resolve(q).then(() => true), espera(ms).then(() => false)]);
class Leitor {
  constructor() { this.port = null; this.vivo = false; this.txt = ''; this.fim = null; this.chegou = 0; this.log = []; this.sufixo = false; this.proto = ''; this.versao = ''; this.quedas = 0; this.reinicios = 0; this.bom = -9e9; this.pronto = false; this.falhas = 0; }
  anota(s) { this.log.push(new Date().toLocaleTimeString('pt-BR') + ' ' + s); if (this.log.length > 160) this.log.shift(); }
  async abre(port) {
    this.port = port; if (!await limite(port.open({baudRate: 38400, bufferSize: 4096}), 12000)) throw new Error('demorou para abrir');
    this.vivo = true; this.pronto = false; this.falhas = 0; this.txt = ''; this.anota('Bluetooth aberto'); this.w = port.writable.getWriter(); this.r = port.readable.getReader(); this.le(this.r);
  }
  async le(rd) {
    const dec = new TextDecoder();
    try { for (;;) { const {value, done} = await rd.read(); if (done) break; this.chegou = performance.now(); this.txt += dec.decode(value, {stream: true}).replace(/\0/g, ''); if (this.txt.length > 8192) this.txt = this.txt.slice(-4096);
      const i = this.txt.lastIndexOf('>'); if (i >= 0) { const s = this.txt.slice(0, i), f = this.fim; this.txt = this.txt.slice(i + 1); this.fim = null; f?.(s); } } } catch (e) { this.anota('leitura: ' + e.message); }
    if (rd === this.r) { this.vivo = false; const f = this.fim; this.fim = null; f?.(null); }
  }
  async fecha() {
    const p = this.port; if (!p) return; this.vivo = this.pronto = false; const tenta = async f => { try { await limite(f(), 800); } catch {} };
    await tenta(() => this.r.cancel()); await tenta(() => this.w.abort()); await tenta(() => this.r.releaseLock()); await tenta(() => this.w.releaseLock()); await tenta(() => p.close()); this.port = null; this.anota('Bluetooth fechado');
  }
  async cmd(s, ms) {                                     // texto da resposta, ou null se não veio
    if (!PERMITIDO.test(s)) throw new Error('comando bloqueado: ' + s);
    if (!this.vivo) return null; this.txt = ''; let foi = false;
    const r = await new Promise(ok => { const t = setTimeout(() => { this.fim = null; ok(null); }, ms); this.fim = x => { clearTimeout(t); ok(x); };
      this.w.write(new TextEncoder().encode(s + '\r')).then(() => { foi = true; }, () => { this.vivo = false; const f = this.fim; this.fim = null; f?.(null); }); });
    if (r == null && !foi) this.vivo = false;            // nem conseguiu enviar: o Bluetooth travou
    this.anota(s + ' -> ' + (r == null ? '(sem resposta)' : r.replace(/[\r\n]+/g, ' ').trim())); return r;
  }
  // Espera o silêncio e só segue quando o leitor responde pelo nome. Descarta respostas atrasadas.
  async sincroniza() {
    for (let k = 0; k < 3 && this.vivo; k++) { for (let i = 0; i < 15 && performance.now() - this.chegou < 300; i++) await espera(100); const v = await this.cmd('ATI', 1200); if (v && /ELM|OBD/i.test(v)) { this.versao = (v.match(/(ELM|OBD)[^\r\n]*/i) || [''])[0].trim(); return true; } }
    return false;
  }
  async ajusta() { for (const c of ['ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT1', 'ATST32']) if (await this.cmd(c, 1200) == null) return false; return true; }
  // true = lendo o carro; 'carro' = leitor bem, carro calado; false = leitor não responde
  async prepara(fundo, procura) {
    this.pronto = false; if (!await this.sincroniza()) { if (!this.vivo) return false; fundo = true; }
    if (fundo) { await this.cmd('ATZ', 4000); if (!await this.sincroniza()) return false; } if (!await this.ajusta()) return false;
    const can = async () => { await this.cmd('ATSH7E0', 1000); await this.cmd('ATCRA7E8', 1000); };
    // Primeiro CAN 500k, igual ao Logan medido. Se não for, o leitor procura.
    for (const p of this.proto && this.proto !== '6' ? ['ATSP0'] : procura || !this.proto ? ['ATSP6', 'ATSP0'] : ['ATSP6']) {
      if (p === 'ATSP0') { await this.cmd('ATD', 1500); if (!await this.ajusta()) return false; } if (await this.cmd(p, 1500) == null) return false; if (p === 'ATSP6') await can();
      if (Array.isArray(this.interpreta([1, 0], await this.cmd('0100', p === 'ATSP6' ? 3000 : 15000)))) {
        this.proto = ((await this.cmd('ATDPN', 1200)) || '').replace(/[^0-9A-C]/gi, '').slice(-1); if (p === 'ATSP0' && this.proto === '6') await can();
        this.sufixo = Array.isArray(this.interpreta([1, 0], await this.cmd('01001', 1500))); if (!this.sufixo && !await this.sincroniza()) return false;
        this.pronto = true; this.falhas = 0; this.bom = performance.now(); return true; }
      if (!await this.sincroniza()) return false;
    }
    return 'carro';
  }
  interpreta(q, s) {
    if (s == null) return -2; const hx = x => x.toString(16).padStart(2, '0').toUpperCase(), no = '7F' + hx(q[0]), L = s.toUpperCase().replace(/SEARCHING\.*/g, '').split(/[\r\n]+/).map(x => x.replace(/\s/g, '')).filter(Boolean), pos = [q[0] + 0x40, ...q.slice(1)].map(hx).join('');
    const seg = L.filter(x => /^[0-9A-F]:[0-9A-F]+$/.test(x)); let h = L.find(x => x.startsWith(pos) && /^([0-9A-F]{2})+$/.test(x));
    if (!h && seg.length) { const n = parseInt(L.find(x => /^[0-9A-F]{3}$/.test(x)), 16) * 2; h = seg.map(x => x.slice(2)).join(''); if (!n || seg.some((x, i) => parseInt(x[0], 16) !== i % 16) || !h.startsWith(pos) || h.length < n) return -2; h = h.slice(0, n); }
    if (h) return h.match(/../g).map(x => parseInt(x, 16)); const R = L.filter(x => x.startsWith(no) && x.length >= 6); if (R.length) return R.every(x => x.slice(4, 6) === '78') ? 'aguarde' : -4;
    return L.some(x => x.includes('NODATA')) ? -1 : -2;
  }
  async pede(q, ms) {
    if (!this.pronto) return -3; const s = q.map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
    let t = await this.cmd(s + (this.sufixo && (q[0] === 1 || q[0] === 0x22) ? '1' : ''), Math.max(1500, ms * 4)), r = this.interpreta(q, t); if (r === 'aguarde') { t = await this.cmd(s, 5000); r = this.interpreta(q, t); if (r === 'aguarde') r = -2; }
    if (Array.isArray(r) || r === -4) { this.bom = performance.now(); this.falhas = 0; } else if (r === -2) { this.falhas++; if (t == null && !await this.sincroniza()) this.falhas = 9; }
    return r;
  }
  parado() { return this.pronto && (this.falhas >= 3 || performance.now() - this.bom > 3000); }
}
