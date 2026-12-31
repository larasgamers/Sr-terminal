// Precios reales: Binance futuros y spot (solo datos públicos, sin claves).
export const FA = 'https://fapi.binance.com', SA = 'https://data-api.binance.vision';
const WF = 'wss://fstream.binance.com/market/stream?streams=', WP = 'wss://fstream.binance.com/public/stream?streams=', WS = 'wss://data-stream.binance.vision/stream?streams=';
export const M = { f: new Map(), s: new Map(), listo: false, eur: 0, red: 'conectando' };
const GR = new Set(['BTC', 'ETH']);
const NOM = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', XRP: 'XRP', BNB: 'BNB', DOGE: 'Dogecoin', ADA: 'Cardano', AVAX: 'Avalanche', LINK: 'Chainlink', DOT: 'Polkadot', LTC: 'Litecoin', BCH: 'Bitcoin Cash', TRX: 'Tron', TON: 'Toncoin', SUI: 'Sui', NEAR: 'Near', APT: 'Aptos', ARB: 'Arbitrum', OP: 'Optimism', ATOM: 'Cosmos', UNI: 'Uniswap', AAVE: 'Aave', HYPE: 'Hyperliquid', PEPE: 'Pepe', SHIB: 'Shiba Inu', WLD: 'Worldcoin', FIL: 'Filecoin', XLM: 'Stellar', HBAR: 'Hedera', ICP: 'Internet Computer', INJ: 'Injective', TAO: 'Bittensor', XAU: 'Oro', XAG: 'Plata', XPT: 'Platino', XPD: 'Paladio', COPPER: 'Cobre', CL: 'Petróleo WTI', BZ: 'Petróleo Brent', NATGAS: 'Gas natural', TSLA: 'Tesla', NVDA: 'Nvidia', AAPL: 'Apple', AMZN: 'Amazon', GOOGL: 'Alphabet', META: 'Meta', MSFT: 'Microsoft', COIN: 'Coinbase', MSTR: 'Strategy', PLTR: 'Palantir', HOOD: 'Robinhood', INTC: 'Intel', AMD: 'AMD', QQQ: 'Nasdaq 100 (QQQ)', SPY: 'S&P 500 (SPY)', EUR: 'Euro', PAXG: 'Oro (PAX Gold)', USDC: 'USD Coin' };
export const nombre = b => NOM[b] || b;
const j = async (u, n = 2) => { for (let i = 0; ; i++) try { const c = new AbortController(), k = setTimeout(() => c.abort(), 15000); const r = await fetch(u, { signal: c.signal }); clearTimeout(k); if (!r.ok) throw Error(r.status); return await r.json(); } catch (e) { if (i >= n) throw e; await new Promise(r => setTimeout(r, 800 * (i + 1))); } };
export { j as json };
const oy = {}; export const oye = (e, f) => (oy[e] ||= []).push(f); const da = (e, ...a) => (oy[e] || []).forEach(f => f(...a));
const cat = x => { const u = x.underlyingType, b = x.baseAsset; if (['QQQ', 'SPY', 'IWM', 'DIA', 'EWY', 'EWJ', 'SOXX', 'SMH', 'TQQQ', 'SQQQ', 'XYZ100', 'KORU', 'SOXL'].includes(b)) return 'Índices'; if (/EQUITY/.test(u)) return 'Acciones'; if (u === 'COMMODITY') return 'Materias primas'; if (u === 'FX') return 'Divisas'; if (u === 'INDEX') return x.contractType === 'TRADIFI_PERPETUAL' ? 'Índices' : 'Cripto'; return ['QQQ', 'SPY'].includes(b) ? 'Índices' : 'Cripto'; };

export async function carga() {
  const [ei, tk, pr, fi] = await Promise.all([j(FA + '/fapi/v1/exchangeInfo'), j(FA + '/fapi/v1/ticker/24hr'), j(FA + '/fapi/v1/premiumIndex'), j(FA + '/fapi/v1/fundingInfo').catch(() => [])]);
  for (const x of ei.symbols) {
    if (x.quoteAsset !== 'USDT' || x.status !== 'TRADING' || !/PERPETUAL/.test(x.contractType)) continue;
    const g = t => x.filters.find(f => f.filterType === t) || {}, tr = x.contractType === 'TRADIFI_PERPETUAL', c = cat(x);
    M.f.set(x.symbol, { m: 'f', s: x.symbol, base: x.baseAsset, tick: +g('PRICE_FILTER').tickSize || 1e-4, step: +g('LOT_SIZE').stepSize || .001, minv: 5, cat: c, sub: x.underlyingSubType || [], tr, alta: x.onboardDate, mxl: GR.has(x.baseAsset) ? 200 : tr ? 50 : 75, mmr: GR.has(x.baseAsset) ? .004 : .01, fh: 8, px: 0, op: 0, hi: 0, lo: 0, v: 0, vb: 0 });
  }
  for (const t of tk) { const x = M.f.get(t.symbol); if (x) Object.assign(x, { px: +t.lastPrice, op: +t.openPrice, hi: +t.highPrice, lo: +t.lowPrice, v: +t.quoteVolume, vb: +t.volume }); }
  for (const t of pr) { const x = M.f.get(t.symbol); if (x) Object.assign(x, { mk: +t.markPrice, ix: +t.indexPrice, fr: +t.lastFundingRate, nf: t.nextFundingTime }); }
  for (const t of fi) { const x = M.f.get(t.symbol); if (x) x.fh = t.fundingIntervalHours; }
  for (const [k, x] of M.f) if (!x.px) M.f.delete(k);
  try {
    for (const t of await j(SA + '/api/v3/ticker/24hr?type=MINI')) {
      if (!t.symbol.endsWith('USDT') || !(+t.quoteVolume > 0)) continue; const px = +t.lastPrice, b = t.symbol.slice(0, -4); if (b === 'EUR') M.eur = px;
      const d = 10 ** Math.max(-2, Math.min(8, 4 - Math.floor(Math.log10(px)))); M.s.set(t.symbol, { m: 's', s: t.symbol, base: b, tick: 1 / d, step: px > 1000 ? 1e-5 : px > 1 ? 1e-3 : 1, minv: 5, cat: 'Cripto', sub: M.f.get(t.symbol)?.sub || [], px, op: +t.openPrice, hi: +t.highPrice, lo: +t.lowPrice, v: +t.quoteVolume, vb: +t.volume });
    }
  } catch (e) { console.warn('spot', e); }
  M.listo = true;
}
export async function finura(s) { const x = M.s.get(s); if (!x || x.ok) return; try { const i = (await j(SA + '/api/v3/exchangeInfo?symbol=' + s)).symbols[0], g = t => i.filters.find(f => f.filterType === t) || {}; x.tick = +g('PRICE_FILTER').tickSize || x.tick; x.step = +g('LOT_SIZE').stepSize || x.step; x.minv = +(g('NOTIONAL').minNotional || 5); x.ok = true; da('finura', s); } catch (e) { } }

// ---------- sockets que se reconectan solos
class Sock {
  constructor(n, base, f) { this.n = n; this.base = base; this.f = f; this.k = 0; this.ult = 0; setInterval(() => { if (this.st && Date.now() - this.ult > 25000) this.abre(this.st); }, 5000); }
  pon(st) { if (st === this.st) return; this.abre(st); }
  abre(st) {
    this.st = st; this.k++; const k = this.k; try { this.w && this.w.close(); } catch (e) { } this.ult = Date.now(); if (!st) return;
    const w = this.w = new WebSocket(this.base + st);
    w.onmessage = e => { if (k !== this.k) return; this.ult = Date.now(); this.fa = 0; if (M.red !== 'bien') { M.red = 'bien'; da('red'); } let d; try { d = JSON.parse(e.data); } catch (x) { return; } this.f(d.data, d.stream); };
    w.onclose = () => { if (k !== this.k) return; if (this.n === 'gf') { M.red = 'reconectando'; da('red'); } this.fa = (this.fa || 0) + 1; setTimeout(() => k === this.k && this.abre(st), Math.min(15000, 700 * 2 ** this.fa)); };
  }
}
const mini = m => a => { for (const t of a) { const x = M[m].get(t.s); if (!x) continue; x.op = +t.o; x.hi = +t.h; x.lo = +t.l; x.v = +t.q; x.vb = +t.v; pon(x, +t.c); if (m === 's' && t.s === 'EURUSDT') M.eur = +t.c; } da('lista', m); };
const pon = (x, p) => { if (!(p > 0)) return; x.dir = p > x.px ? 1 : p < x.px ? -1 : x.dir || 1; x.px = p; da('px', x, p); };
let gf, gs, sy, bk, ac; export const libro = { b: [], a: [], t: 0 };
export function conecta() {
  gf = new Sock('gf', WF, (d, st) => { if (st[1] === 'm' && st[2] === 'i') mini('f')(d); else { for (const t of d) { const x = M.f.get(t.s); if (x) { x.mk = +t.p; x.ix = +t.i || x.ix; x.fr = +t.r; x.nf = t.T; } } da('mark'); } });
  gs = new Sock('gs', WS, mini('s')); gf.pon('!miniTicker@arr/!markPrice@arr'); gs.pon('!miniTicker@arr');
  ac = [new Sock('af', WF, d => pon(M.f.get(d.s) || {}, +d.p)), new Sock('as', WS, d => pon(M.s.get(d.s) || {}, +d.p))];
}
// símbolos con algo abierto: cada operación del mercado, para no perderse una mecha
export function vigila(f, s) { if (!ac) return; const q = a => [...new Set(a)].filter(x => x !== sel.s).slice(0, 40).sort().map(x => x.toLowerCase() + '@aggTrade').join('/'); ac[0].pon(q(f)); ac[1].pon(q(s)); }
export const sel = { m: '', s: '', tf: '' };
let gen = 0, prof = 0;
export function mira(m, s, tf) {
  if (sel.m === m && sel.s === s && sel.tf === tf) return; const camb = sel.m !== m || sel.s !== s; Object.assign(sel, { m, s, tf }); gen++;
  const l = s.toLowerCase(), g = gen; if (camb) { libro.b = []; libro.a = []; libro.g = null; da('libro'); }
  const f = (d, st) => { if (g !== gen) return; if (d.e === 'aggTrade') { const x = M[m].get(s); if (x) pon(x, +d.p); da('trade', { p: +d.p, q: +d.q, t: d.T, v: d.m }); } else if (d.e === 'kline') { const k = d.k; if (k.i === tf) da('vela', { time: k.t / 1000, open: +k.o, high: +k.h, low: +k.l, close: +k.c, vol: +k.v }); } else if (d.bids || d.b) { libro.b = d.bids || d.b; libro.a = d.asks || d.a; libro.t = Date.now(); da('libro'); } };
  sy && (sy.f = f) ; bk && (bk.f = f); const base = m === 'f' ? WF : WS;
  sy = sy || new Sock('sy', base, f); sy.base = base; sy.abre(`${l}@aggTrade/${l}@kline_${tf}` + (m === 's' ? `/${l}@depth20@100ms` : ''));
  bk = bk || new Sock('bk', WP, f); if (m === 'f') { if (camb) bk.abre(l + '@depth20@100ms'); } else bk.abre('');
  if (m === 's') finura(s);
}
// libro ancho para agrupar precios
export function profundo(si) { prof = si; if (!si) libro.g = null; }
setInterval(async () => { if (!prof || !sel.s || document.hidden) return; const g = gen; try { const d = await j(sel.m === 'f' ? `${FA}/fapi/v1/depth?symbol=${sel.s}&limit=1000` : `${SA}/api/v3/depth?symbol=${sel.s}&limit=1000`, 0); if (g === gen && prof) { libro.g = { b: d.bids, a: d.asks }; da('libro'); } } catch (e) { } }, 2500);
export async function velas(m, s, tf, fin, n = 1000, ini) { const u = (m === 'f' ? FA + '/fapi/v1/klines' : SA + '/api/v3/klines') + `?symbol=${s}&interval=${tf}&limit=${n}` + (fin ? '&endTime=' + fin : '') + (ini ? '&startTime=' + ini : ''); return (await j(u)).map(k => ({ time: k[0] / 1000, open: +k[1], high: +k[2], low: +k[3], close: +k[4], vol: +k[5] })); }
// precio medio al que se llenaría una orden a mercado con el libro que se ve
export function llena(m, s, q, buy) { if (sel.m !== m || sel.s !== s || Date.now() - libro.t > 5000) return 0; let r = q, v = 0, u = 0; for (const [p, c] of buy ? libro.a : libro.b) { const k = Math.min(r, +c); v += k * p; r -= k; u = +p; if (r <= 0) break; } if (!u) return 0; if (r > 0) v += r * u * (1 + (buy ? .0005 : -.0005)); return v / q; }
