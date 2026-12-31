// Motor de la cuenta de práctica: carteras, órdenes, posiciones, liquidación, funding y bots. Sin DOM ni red.
export const FEE = { f: { mk: .0002, tk: .0006 }, s: { mk: .0008, tk: .001 } };
export const SLIP = .0001;
const MAX = 1500, EPS = 1e-12;
let uid = 0;
const id = () => Date.now().toString(36) + (++uid).toString(36);
const put = (a, x) => { a.unshift(x); if (a.length > MAX) a.length = MAX; };

export function nueva(ini = 10000) {
  return { v: 1, w: ini, spot: { USDT: { t: ini, c: 1 } }, dep: ini * 2, pos: [], ord: [], bots: [], dca: [], oh: [], th: [], ph: [], tx: [], lev: {}, mode: {}, eq: [], last: 0, born: Date.now() };
}

export class Motor {
  constructor(st, px, spec) { this.S = st; this.px = px; this.spec = spec; this.on = () => {}; }
  // ---------- consultas
  mmr(s) { return this.spec('f', s).mmr; }
  p(m, s, alt) { const v = this.px(m, s); return v > 0 ? v : alt; }
  levOf(s, side) { const l = this.S.lev[s]; return l ? l[side > 0 ? 0 : 1] : Math.min(10, this.spec('f', s).mxl); }
  modeOf(s) { return this.S.mode[s] || 'cross'; }
  margin(p) { return p.iso ? p.mg : p.e * p.q / p.lev; }
  upnl(p, px) { return p.side * ((px || this.p('f', p.s, p.e)) - p.e) * p.q; }
  roe(p, px) { return this.upnl(p, px) / (p.e * p.q / p.lev) * 100; }
  reserva(o) { return o.m === 'f' && o.act === 'open' ? o.ref * o.q * (1 / o.lev + FEE.f.tk) : 0; }
  cruz() {
    const S = this.S; let iso = 0, u = 0, im = 0, mm = 0;
    for (const p of S.pos) if (p.iso) iso += p.mg; else { const x = this.p('f', p.s, p.e); u += this.upnl(p, x); im += this.margin(p); mm += this.mmr(p.s) * x * p.q; }
    return { iso, u, im, mm, eq: S.w - iso + u };
  }
  futDisp() { const c = this.cruz(); let r = 0; for (const o of this.S.ord) r += this.reserva(o); return Math.max(0, this.S.w - c.iso + Math.min(0, c.u) - c.im - r); }
  futTotal() { let u = 0; for (const p of this.S.pos) u += this.upnl(p); return this.S.w + u; }
  usado() { let x = 0; for (const p of this.S.pos) x += this.margin(p); for (const o of this.S.ord) x += this.reserva(o); return x; }
  spotDisp(a) {
    let t = this.S.spot[a]?.t || 0;
    for (const o of this.S.ord) if (o.m === 's') { if (a === 'USDT' && o.buy) t -= o.ref * o.q * (1 + FEE.s.tk); else if (a !== 'USDT' && !o.buy && o.s === a + 'USDT') t -= o.q; }
    return Math.max(0, t);
  }
  spotTotal() { let v = 0; for (const a in this.S.spot) v += this.S.spot[a].t * (a === 'USDT' ? 1 : this.p('s', a + 'USDT', this.S.spot[a].c)); return v; }
  botVal(b) { return b.inv + b.cash + b.pos * this.p(b.m, b.s, b.p0); }
  botsTotal() { return this.S.bots.reduce((a, b) => a + (b.end ? 0 : Math.max(0, this.botVal(b))), 0); }
  total() { return this.futTotal() + this.spotTotal() + this.botsTotal(); }
  liq(p) {
    const k = this.mmr(p.s); let x;
    if (p.iso) x = p.side > 0 ? (p.e * p.q - p.mg) / (p.q * (1 - k)) : (p.e * p.q + p.mg) / (p.q * (1 + k));
    else { const c = this.cruz(), y = this.p('f', p.s, p.e), A = c.eq - this.upnl(p, y) - (c.mm - k * y * p.q); x = p.side > 0 ? (p.e * p.q - A) / (p.q * (1 - k)) : (A + p.e * p.q) / (p.q * (1 + k)); }
    return x > 0 && isFinite(x) ? x : 0;
  }
  // ---------- apuntes
  tx(m, tipo, amt, s = '', t = Date.now(), a = 'USDT') { put(this.S.tx, { t, m, tipo, amt, s, a }); }
  hist(o, estado, t, px) { put(this.S.oh, { ...o, estado, tf: t, pf: px }); }
  op(m, s, lado, q, px, fee, pnl, t) { put(this.S.th, { m, s, lado, q, px, fee, pnl, t }); }
  // ---------- futuros
  pone(p, q, px, tasa, t) { const fee = q * px * tasa; this.S.w -= fee; this.tx('f', 'Comisión', -fee, p.s, t); return fee; }
  abre(o, px, tasa, t) {
    const S = this.S, iso = this.modeOf(o.s) === 'iso'; let p = S.pos.find(x => x.s === o.s && x.side === o.side);
    const need = px * o.q / o.lev + px * o.q * tasa;
    if (need > this.futDisp() + 1e-6) return 'Saldo insuficiente';
    if (p) { p.e = (p.e * p.q + px * o.q) / (p.q + o.q); p.q += o.q; if (p.iso) p.mg += px * o.q / o.lev; }
    else S.pos.unshift(p = { id: id(), s: o.s, side: o.side, q: o.q, e: px, lev: o.lev, iso, mg: iso ? px * o.q / o.lev : 0, t, fee: 0, fund: 0, rl: 0, xq: 0, xv: 0, mx: 0, sl: 0, tp: 0, trail: 0, ext: px });
    p.mx = Math.max(p.mx, p.q); p.tb = t;
    if (o.sl) p.sl = o.sl; if (o.tp) p.tp = o.tp; if (o.trail) { p.trail = o.trail; p.ext = px; }
    const f = this.pone(p, o.q, px, tasa, t); p.fee += f;
    this.op('f', o.s, o.side > 0 ? 'Abrir long' : 'Abrir short', o.q, px, f, 0, t);
    this.on('abre', p, px); return '';
  }
  cierra(p, q, px, tasa, por, t = Date.now()) {
    const S = this.S; q = Math.min(q, p.q); if (!(q > 0)) return;
    const pnl = p.side * (px - p.e) * q, parte = q / p.q, fee = this.pone(p, q, px, tasa, t);
    S.w += pnl; this.tx('f', 'PnL realizado', pnl, p.s, t); p.fee += fee; p.rl += pnl; p.xq += q; p.xv += q * px;
    if (p.iso) p.mg *= 1 - parte; p.q -= q;
    this.op('f', p.s, p.side > 0 ? 'Cerrar long' : 'Cerrar short', q, px, fee, pnl, t);
    if (p.q <= Math.max(EPS, p.mx * 1e-9)) this.fin(p, por, t);
    this.on('cierra', p, px, pnl - fee, por);
  }
  fin(p, por, t) {
    const S = this.S, net = p.rl - p.fee + p.fund; S.pos = S.pos.filter(x => x !== p);
    put(S.ph, { id: p.id, s: p.s, side: p.side, lev: p.lev, iso: p.iso, q: p.xq, e: p.e, x: p.xv / p.xq, pnl: net, bruto: p.rl, fee: p.fee, fund: p.fund, roe: net / (p.e * p.xq / p.lev) * 100, t: p.t, tc: t, por });
    for (const o of S.ord.filter(o => o.m === 'f' && o.act === 'close' && o.s === p.s && o.side === p.side)) { this.hist(o, 'Cancelada', t); S.ord = S.ord.filter(x => x !== o); }
    if (S.w < 0) S.w = 0;
  }
  liquida(p, px, t) {
    const S = this.S;
    if (p.iso) { const mg = p.mg, pn = p.side * (px - p.e) * p.q; S.w -= mg; this.tx('f', 'Liquidación', -mg, p.s, t); p.rl += pn; p.fee += Math.max(0, mg + pn); p.xq += p.q; p.xv += p.q * px; this.op('f', p.s, 'Liquidación', p.q, px, Math.max(0, mg + pn), pn, t); p.q = 0; p.mg = 0; this.fin(p, 'Liquidación', t); this.on('cierra', p, px, -mg, 'Liquidación'); }
    else this.cierra(p, p.q, px, FEE.f.tk, 'Liquidación', t);
  }
  // ---------- spot
  compra(s, q, px, tasa, t, x = {}) {
    const S = this.S, a = s.slice(0, -4), v = q * px, fee = v * tasa;
    if (v + fee > this.spotDisp('USDT') + 1e-6) return 'Saldo insuficiente';
    const b = S.spot[a] || (S.spot[a] = { t: 0, c: 0 }); b.c = (b.c * b.t + v + fee) / (b.t + q); b.t += q; S.spot.USDT.t -= v + fee;
    this.op('s', s, 'Comprar', q, px, fee, 0, t); this.tx('s', 'Compra', -(v + fee), s, t);
    if (x.sl || x.tp) S.ord.unshift({ id: id(), m: 's', s, buy: false, type: 'tpsl', q, sl: x.sl || 0, tp: x.tp || 0, ref: px, t, tb: t });
    this.on('spot', s, 'Compra', q, px); return '';
  }
  vende(s, q, px, tasa, t) {
    const S = this.S, a = s.slice(0, -4), b = S.spot[a]; if (!b || q > b.t + 1e-9) return 'Saldo insuficiente';
    q = Math.min(q, b.t); const v = q * px, fee = v * tasa, pnl = v - fee - b.c * q; b.t -= q; if (b.t * px < 1e-6) delete S.spot[a]; S.spot.USDT.t += v - fee;
    this.op('s', s, 'Vender', q, px, fee, pnl, t); this.tx('s', 'Venta', v - fee, s, t); this.on('spot', s, 'Venta', q, px, pnl); return '';
  }
  // ---------- órdenes. type: market | limit | trigger ; px = límite (0 = a mercado)
  manda(o, fill) {
    const S = this.S, t = Date.now(), ult = this.p(o.m, o.s, 0); if (!ult) return 'Todavía no hay precio de ' + o.s;
    if (!(o.q > 0)) return 'Pon una cantidad';
    o = { id: id(), t, lev: 1, ...o };
    const buy = o.m === 's' ? o.buy : (o.side > 0) === (o.act === 'open'), sp = this.spec(o.m, o.s);
    if (o.m === 'f' && o.act === 'close') { const p = S.pos.find(x => x.s === o.s && x.side === o.side); if (!p) return 'No tienes esa posición'; if (o.q > p.q) o.q = p.q; }
    else if (o.q * (o.px || ult) < (sp.minv || 0)) return 'El mínimo es ' + sp.minv + ' USDT';
    const base = o.type === 'trigger' ? o.px || o.trg : o.type === 'limit' ? o.px : ult; if (!(base > 0)) return 'Pon el precio';
    if (o.act === 'open' || (o.m === 's' && o.buy)) { const e = this.valida(o.m === 'f' ? o.side : 1, base, o.sl, o.tp); if (e) return e; }
    o.ref = base;
    if (o.type === 'market' || (o.type === 'limit' && (buy ? o.px >= ult : o.px <= ult))) { const px = fill || ult * (1 + (buy ? SLIP : -SLIP)); return this.ejecuta(o, o.type === 'limit' ? (buy ? Math.min(px, o.px) : Math.max(px, o.px)) : px, true, t); }
    if (o.type === 'trigger') { if (!(o.trg > 0)) return 'Pon el precio de activación'; o.dir = o.trg >= ult ? 1 : -1; }
    if (o.m === 'f' && o.act === 'open' && this.reserva(o) > this.futDisp() + 1e-6) return 'Saldo insuficiente';
    if (o.m === 's' && (o.buy ? o.ref * o.q * (1 + FEE.s.tk) > this.spotDisp('USDT') + 1e-6 : o.q > this.spotDisp(o.s.slice(0, -4)) + 1e-9)) return 'Saldo insuficiente';
    S.ord.unshift(o); this.on('orden', o); return '';
  }
  valida(side, e, sl, tp) {
    if (sl && side * (e - sl) <= 0) return side > 0 ? 'En un long, el SL va por debajo de la entrada' : 'En un short, el SL va por encima de la entrada';
    if (tp && side * (tp - e) <= 0) return side > 0 ? 'En un long, el TP va por encima de la entrada' : 'En un short, el TP va por debajo de la entrada';
    return '';
  }
  ejecuta(o, px, tk, t) {
    const tasa = FEE[o.m][tk ? 'tk' : 'mk']; let e = '';
    if (o.m === 's') { if (!o.buy && o.type === 'market' && o.q > this.spotDisp(o.s.slice(0, -4)) + 1e-9) return 'Saldo insuficiente'; e = o.buy ? this.compra(o.s, o.q, px, tasa, t, o) : this.vende(o.s, o.q, px, tasa, t); }
    else if (o.act === 'open') e = this.abre(o, px, tasa, t);
    else { const p = this.S.pos.find(x => x.s === o.s && x.side === o.side); if (p) this.cierra(p, o.q, px, tasa, o.type === 'market' ? 'Manual' : 'Orden', t); else e = 'Sin posición'; }
    this.hist(o, e ? 'Rechazada' : 'Ejecutada', t, px); return e;
  }
  cancela(oid) { const o = this.S.ord.find(x => x.id === oid); if (!o) return; this.S.ord = this.S.ord.filter(x => x !== o); this.hist(o, 'Cancelada', Date.now()); }
  // ---------- precio nuevo (vivo: o=h=l=c) o vela de recuperación
  tick(m, s, o, h, l, c, t, vela) {
    const S = this.S; let n = 0; const sale = (x, buy) => x * (1 + (buy ? SLIP : -SLIP));
    for (const r of S.ord.slice()) {
      if (r.m !== m || r.s !== s || (vela && r.t >= t) || r.tb === t || !S.ord.includes(r)) continue;
      const buy = m === 's' ? r.buy : (r.side > 0) === (r.act === 'open'); let px = 0, tk = true;
      if (r.type === 'tpsl') { if (r.sl && l <= r.sl) px = sale(Math.min(o, r.sl), false); else if (r.tp && h >= r.tp) px = sale(vela ? r.tp : c, false); }
      else if (r.type === 'trigger') {
        if (r.dir > 0 ? h >= r.trg : l <= r.trg) {
          if (r.px) { r.type = 'limit'; r.act2 = 'trigger'; n++; if (vela) continue; if (buy ? c > r.px : c < r.px) continue; px = c; }
          else px = sale(vela ? (r.dir > 0 ? Math.max(o, r.trg) : Math.min(o, r.trg)) : c, buy);
        }
      } else if (buy ? l <= r.px : h >= r.px) { px = r.px; tk = false; }
      if (px) { S.ord = S.ord.filter(x => x !== r); this.ejecuta(r, px, tk, t); n++; }
    }
    if (m === 'f') {
      for (const p of S.pos.slice()) {
        if (p.s !== s || (vela && (p.t >= t || p.tb === t)) || !S.pos.includes(p)) continue;
        const L = p.side > 0, malo = L ? l : h, bueno = L ? h : l, lq = this.liq(p), toca = (x, y) => L ? y <= x : y >= x;
        const slA = p.sl && toca(p.sl, malo), lqA = lq && toca(lq, malo);
        if (slA && (!lqA || (L ? p.sl > lq : p.sl < lq)) && !(vela && lqA && toca(lq, o))) { this.cierra(p, p.q, sale(L ? Math.min(o, p.sl) : Math.max(o, p.sl), !L), FEE.f.tk, p.trail && p.slT ? 'Stop móvil' : 'SL', t); n++; continue; }
        if (lqA) { this.liquida(p, vela || p.iso ? lq : c, t); n++; continue; }
        if (p.tp && (L ? bueno >= p.tp : bueno <= p.tp)) { this.cierra(p, p.q, sale(vela ? p.tp : c, !L), FEE.f.tk, 'TP', t); n++; continue; }
        if (p.trail) { p.ext = L ? Math.max(p.ext, h) : Math.min(p.ext, l); const x = p.ext * (1 - p.side * p.trail / 100); if (!p.sl || (L ? x > p.sl : x < p.sl)) { p.sl = x; p.slT = 1; } }
      }
    }
    for (const b of S.bots) if (!b.end && b.m === m && b.s === s && !(vela && b.t >= t)) n += this.rejilla(b, vela ? (c >= o ? [o, l, h, c] : [o, h, l, c]) : [c], t);
    return n;
  }
  funding(s, r, t, px) {
    for (const p of this.S.pos) if (p.s === s && p.t < t && (p.ft || 0) < t) { const a = -p.side * r * p.q * px; p.ft = t; p.fund += a; if (p.iso) p.mg += a; this.S.w += a; this.tx('f', 'Funding', a, s, t); }
    for (const b of this.S.bots) if (!b.end && b.m === 'f' && b.s === s && b.t < t && (b.ft || 0) < t) { b.ft = t; b.cash -= r * b.pos * px; }
  }
  // ---------- rejilla: k = línea vacía; posición = -q·(k-k0)
  creaRejilla(d) {
    const S = this.S, px = this.p(d.m, d.s, 0), n = Math.round(d.n); if (!px) return 'Todavía no hay precio';
    if (!(d.lo > 0 && d.hi > d.lo)) return 'El precio de arriba tiene que ser mayor que el de abajo';
    if (px <= d.lo || px >= d.hi) return 'El precio actual tiene que quedar dentro del rango';
    if (!(n >= 2 && n <= 200)) return 'Entre 2 y 200 rejillas'; if (!(d.inv >= 10)) return 'La inversión mínima es 10 USDT';
    if (d.inv > (d.m === 'f' ? this.futDisp() : this.spotDisp('USDT'))) return 'Saldo insuficiente';
    const st = (d.hi - d.lo) / n, fee = FEE[d.m].mk; if (st / px <= fee * 2) return 'Las rejillas están tan juntas que la comisión se come la ganancia. Pon menos';
    const lev = d.m === 'f' ? d.lev : 1, k = Math.round((px - d.lo) / st), k0 = d.dir > 0 ? n : d.dir < 0 ? 0 : k, mx = d.dir ? n : Math.max(k, n - k), q = d.inv * lev * .95 / (mx * (d.dir > 0 || d.m === 's' ? px : d.hi)), pos = -q * (k - k0);
    const b = { id: id(), m: d.m, s: d.s, dir: d.dir, lo: d.lo, hi: d.hi, n, inv: d.inv, lev, q, k, k0, pos, cash: -pos * px - Math.abs(pos) * px * FEE[d.m].tk, gp: 0, nt: 0, p0: px, t: Date.now(), sb: d.sb || 0, sa: d.sa || 0 };
    if (d.m === 'f') S.w -= d.inv; else S.spot.USDT.t -= d.inv; this.tx(d.m, 'Bot: inversión', -d.inv, d.s); S.bots.unshift(b); return '';
  }
  rejilla(b, path, t) {
    const st = (b.hi - b.lo) / b.n, f = FEE[b.m].mk; let n = 0;
    for (const x of path) {
      while (b.k < b.n && x >= b.lo + st * (b.k + 1)) { b.k++; const L = b.lo + st * b.k; b.pos -= b.q; b.cash += b.q * L * (1 - f); b.nt++; n++; if (b.k <= b.k0) b.gp += b.q * (st - (2 * L - st) * f); }
      while (b.k > 0 && x <= b.lo + st * (b.k - 1)) { b.k--; const L = b.lo + st * b.k; b.pos += b.q; b.cash -= b.q * L * (1 + f); b.nt++; n++; if (b.k >= b.k0) b.gp += b.q * (st - (2 * L + st) * f); }
      const v = b.inv + b.cash + b.pos * x;
      if (b.m === 'f' && v <= this.mmr(b.s) * Math.abs(b.pos) * x) { this.paraRejilla(b, x, 'Liquidación', t); return n + 1; }
      if ((b.sb && x <= b.sb) || (b.sa && x >= b.sa)) { this.paraRejilla(b, x, 'Precio de parada', t); return n + 1; }
    }
    return n;
  }
  paraRejilla(b, px, por = 'Manual', t = Date.now()) {
    const v = por === 'Liquidación' ? 0 : Math.max(0, b.inv + b.cash + b.pos * px - Math.abs(b.pos) * px * FEE[b.m].tk);
    b.end = t; b.por = por; b.fin = v; b.pos = 0; if (b.m === 'f') this.S.w += v; else this.S.spot.USDT.t += v; this.tx(b.m, 'Bot: devolución', v, b.s, t); this.on('bot', b, por);
  }
  // ---------- dinero
  pasa(de, amt) { if (!(amt > 0)) return 'Pon una cantidad'; if (amt > (de === 'f' ? this.futDisp() : this.spotDisp('USDT')) + 1e-9) return 'Saldo insuficiente'; const k = de === 'f' ? -1 : 1; this.S.w += k * amt; this.S.spot.USDT.t -= k * amt; this.tx('s', de === 'f' ? 'Desde Futuros' : 'A Futuros', -k * amt); this.tx('f', de === 'f' ? 'A Spot' : 'Desde Spot', k * amt); return ''; }
  mete(amt) { this.S.spot.USDT.t += amt; this.S.dep += amt; this.tx('s', amt > 0 ? 'Ingreso' : 'Retirada', amt); }
  cambia(de, a, q, pde, pa) {
    if (de === a) return 'Elige dos monedas distintas'; if (!(q > 0)) return 'Pon una cantidad'; if (q > this.spotDisp(de) + 1e-9) return 'Saldo insuficiente'; if (!(pde > 0 && pa > 0)) return 'Todavía no hay precio';
    const S = this.S, v = q * pde * .999, r = v / pa, x = S.spot[de]; const cost = de === 'USDT' ? q : 0; x.t -= q; if (de !== 'USDT' && x.t * pde < 1e-6) delete S.spot[de];
    const y = S.spot[a] || (S.spot[a] = { t: 0, c: 0 }); if (a !== 'USDT') y.c = (y.c * y.t + (cost || q * pde)) / (y.t + r); y.t += r; this.tx('s', 'Convertir', -q, '', Date.now(), de); this.tx('s', 'Convertir', r, '', Date.now(), a); return '';
  }
}
