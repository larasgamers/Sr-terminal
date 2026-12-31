import { createChart, CandlestickSeries, BarSeries, LineSeries, AreaSeries, HistogramSeries, LineStyle } from './lwc.mjs';
import { velas, sel, oye } from './datos.js';
const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, GU = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
export const cfg = Object.assign({ tipo: 'velas', ind: ['ema20', 'ema50'], log: false }, LS('srx.graf', {}));
let ch, box, cv, cx, B = [], main, vol, ex = {}, lineas = [], tick = .01, gen = 0, cargando = false, fin = false, drag = null, tool = '', tmp = null, dib = LS('srx.dib', {}), sx = -1, col = { up: '#1fc7a0', dn: '#ff5a66' };
export const graf = { alMover: null, etq: null, alSalir: null };
let puesto = false; const nfp = {}, fp = p => { const d = dec(tick); return (nfp[d] ||= new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' })).format(p); };
const dec = t => Math.max(0, Math.min(10, Math.round(-Math.log10(t) + .3)));
const ema = (a, n) => { const k = 2 / (n + 1), o = []; let e; a.forEach((x, i) => { e = i ? x.close * k + e * (1 - k) : x.close; if (i >= n - 1) o.push({ time: x.time, value: e }); }); return o; };
const boll = (a, n = 20) => { const u = [], m = [], d = []; for (let i = n - 1; i < a.length; i++) { let s = 0, q = 0; for (let j = i - n + 1; j <= i; j++) s += a[j].close; s /= n; for (let j = i - n + 1; j <= i; j++) q += (a[j].close - s) ** 2; q = Math.sqrt(q / n) * 2; const t = a[i].time; u.push({ time: t, value: s + q }); m.push({ time: t, value: s }); d.push({ time: t, value: s - q }); } return [u, m, d]; };
const rsi = (a, n = 14) => { const o = []; let g = 0, p = 0; for (let i = 1; i < a.length; i++) { const d = a[i].close - a[i - 1].close, u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= n) { g += u / n; p += w / n; } else { g = (g * (n - 1) + u) / n; p = (p * (n - 1) + w) / n; } if (i >= n) o.push({ time: a[i].time, value: p ? 100 - 100 / (1 + g / p) : 100 }); } return o; };
const macd = a => { const e = (v, n) => { const k = 2 / (n + 1); let x = v[0]; return v.map((y, i) => x = i ? y * k + x * (1 - k) : y); }, c = a.map(x => x.close), f = e(c, 12), s = e(c, 26), m = f.map((x, i) => x - s[i]), g = e(m, 9), z = v => v.map((y, i) => ({ time: a[i].time, value: y })).slice(34); return [z(m), z(g), z(m.map((x, i) => x - g[i]))]; };
const st = (a, n = 10, k = 3) => { const o = []; let at = 0, U = 0, D = 0, d = 1; a.forEach((x, i) => { const pc = i ? a[i - 1].close : x.close, tr = Math.max(x.high - x.low, Math.abs(x.high - pc), Math.abs(x.low - pc)); at = i < n ? at + tr / n : (at * (n - 1) + tr) / n; if (i < n) return; const m = (x.high + x.low) / 2, u = m + k * at, l = m - k * at; U = !U || u < U || pc > U ? u : U; D = !D || l > D || pc < D ? l : D; d = x.close > U && d < 0 ? 1 : x.close < D && d > 0 ? -1 : d; o.push({ time: x.time, value: d > 0 ? D : U, color: d > 0 ? col.up : col.dn }); }); return o; };
export const INDS = { ema20: 'EMA 20', ema50: 'EMA 50', ema200: 'EMA 200', boll: 'Bandas de Bollinger', st: 'SuperTrend 10·3', rsi: 'RSI 14', macd: 'MACD 12·26·9' };

export function crea(el, colores) {
  Object.assign(col, colores); if (ch) try { ch.remove(); } catch (e) { } main = vol = null; ex = {}; lineas = []; drag = tmp = null; tool = ''; B = []; box = el;
  ch = createChart(el, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: '#8d95a6', fontFamily: 'Montserrat Variable,Montserrat,sans-serif', fontSize: 11, panes: { separatorColor: '#1e2430' } }, grid: { vertLines: { color: '#161b25' }, horzLines: { color: '#161b25' } }, rightPriceScale: { borderColor: '#1e2430' }, timeScale: { borderColor: '#1e2430', timeVisible: true, rightOffset: 8 }, crosshair: { mode: 0 }, localization: { locale: 'es-ES', priceFormatter: p => fp(p), timeFormatter: t => new Date(t * 1000).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) } });
  ch.timeScale().applyOptions({ tickMarkFormatter: (t, k) => { const d = new Date(t * 1000); return k === 0 ? String(d.getFullYear()) : k === 1 ? d.toLocaleDateString('es-ES', { month: 'short' }) : k === 2 ? String(d.getDate()) : d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); } });
  cv = document.createElement('canvas'); cv.className = 'dib'; el.append(cv); cx = cv.getContext('2d'); serie();
  ch.timeScale().subscribeVisibleLogicalRangeChange(r => { if (r && r.from < 60) mas(); });
  ch.subscribeCrosshairMove(p => { const i = p.time ? B.findIndex(b => b.time === p.time) : -1; graf.etq && graf.etq(B[i < 0 ? B.length - 1 : i], B[(i < 0 ? B.length - 1 : i) - 1]); });
  el.addEventListener('pointerdown', baja, true); if (puesto) return; puesto = true; addEventListener('pointermove', mueve); addEventListener('pointerup', sube); addEventListener('pointercancel', () => { drag = null; libre(true); });
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return; if (e.key === 'Escape') pinta(''); if ((e.key === 'Delete' || e.key === 'Backspace') && sx >= 0) { (dib[clave()] || []).splice(sx, 1); sx = -1; GU('srx.dib', dib); } });
  let f = ''; const bucle = () => { requestAnimationFrame(bucle); if (!B.length || !box.offsetWidth) return; const k = [ch.timeScale().getVisibleLogicalRange()?.from, ch.timeScale().getVisibleLogicalRange()?.to, main.coordinateToPrice(0), main.coordinateToPrice(100), box.offsetWidth, box.offsetHeight, sx, tool, JSON.stringify(tmp), (dib[clave()] || []).length, drag && drag.p, JSON.stringify((dib[clave()] || [])[sx] || 0)].join(); if (k !== f) { f = k; dibuja(); } }; bucle();
}
function serie() {
  if (main) ch.removeSeries(main); const f = { priceFormat: { type: 'price', precision: dec(tick), minMove: tick }, autoscaleInfoProvider: o => { const a = o(); if (a && a.priceRange) { let { minValue: x, maxValue: y } = a.priceRange; const h = (y - x) * .7, x0 = x, y0 = y; for (const l of lineas) if (l.o.mueve || l.o.f) { if (l.o.px < x0 && l.o.px > x0 - h) x = Math.min(x, l.o.px); if (l.o.px > y0 && l.o.px < y0 + h) y = Math.max(y, l.o.px); } a.priceRange = { minValue: x, maxValue: y }; } return a; } }, T = cfg.tipo;
  main = T === 'linea' ? ch.addSeries(LineSeries, { ...f, color: '#ffb020', lineWidth: 2 }) : T === 'area' ? ch.addSeries(AreaSeries, { ...f, lineColor: '#ffb020', topColor: '#ffb02044', bottomColor: '#ffb02000', lineWidth: 2 }) : T === 'barras' ? ch.addSeries(BarSeries, { ...f, upColor: col.up, downColor: col.dn }) : ch.addSeries(CandlestickSeries, { ...f, upColor: T === 'huecas' ? 'transparent' : col.up, downColor: col.dn, borderUpColor: col.up, borderDownColor: col.dn, wickUpColor: col.up, wickDownColor: col.dn });
  if (!vol) { vol = ch.addSeries(HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }); ch.priceScale('vol').applyOptions({ scaleMargins: { top: .84, bottom: 0 } }); }
  ch.priceScale('right').applyOptions({ mode: cfg.log ? 1 : 0, scaleMargins: { top: .08, bottom: .2 } }); const L = lineas.map(l => l.o); lineas = []; ponLineas(L);
}
const val = b => cfg.tipo === 'linea' || cfg.tipo === 'area' ? { time: b.time, value: b.close } : b, vv = b => ({ time: b.time, value: b.vol, color: (b.close >= b.open ? col.up : col.dn) + '55' });
function inds() {
  const q = new Set(cfg.ind); for (const k in ex) if (!q.has(k)) { ex[k].forEach(s => ch.removeSeries(s)); delete ex[k]; }
  const o = { lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, lineWidth: 1 }, L = (c, p = 0, z = {}) => ch.addSeries(LineSeries, { ...o, color: c, ...z }, p); let pane = 1;
  for (const k of Object.keys(INDS)) { if (!q.has(k)) continue; const P = k === 'rsi' || k === 'macd' ? pane++ : 0; if (!ex[k]) { ex[k] = k === 'ema20' ? [L('#ffb020')] : k === 'ema50' ? [L('#5aa9ff')] : k === 'ema200' ? [L('#c58bff')] : k === 'boll' ? [L('#6f7b91'), L('#6f7b9188'), L('#6f7b91')] : k === 'st' ? [L('#fff', 0, { lineWidth: 2 })] : k === 'rsi' ? [L('#c58bff', P, { lastValueVisible: true })] : [L('#5aa9ff', P), L('#ffb020', P), ch.addSeries(HistogramSeries, { ...o, color: '#6f7b9188' }, P)]; if (k === 'rsi') for (const y of [30, 70]) ex[k][0].createPriceLine({ price: y, color: '#3b4456', lineWidth: 1, lineStyle: 2, axisLabelVisible: false }); if (P) ch.panes()[P]?.setHeight(90); } }
  datosInd();
}
function datosInd() { if (!B.length) return; for (const k in ex) { const d = k.startsWith('ema') ? [ema(B, +k.slice(3))] : k === 'boll' ? boll(B) : k === 'st' ? [st(B)] : k === 'rsi' ? [rsi(B)] : macd(B); ex[k].forEach((s, i) => s.setData(d[i])); } }
export async function abre(m, s, tf, tk) {
  const g = ++gen; tick = tk; B = []; fin = false; sx = -1; tmp = null; main.setData([]); vol.setData([]); for (const k in ex) ex[k].forEach(x => x.setData([])); box.classList.add('carga'); main.applyOptions({ priceFormat: { type: 'price', precision: dec(tk), minMove: tk } });
  try { const v = await velas(m, s, tf); if (g !== gen) return; B = v; todo(); ch.priceScale('right').applyOptions({ autoScale: true }); encuadra(); graf.etq && graf.etq(B.at(-1), B.at(-2)); box.classList.remove('carga', 'fallo'); }
  catch (e) { if (g === gen) { box.classList.remove('carga'); box.classList.add('fallo'); setTimeout(() => g === gen && abre(m, s, tf, tk), 5000); } }
}
let oculto = false; export function encuadra(si) { if (si && !oculto) return; oculto = !box.offsetWidth; if (oculto || !B.length) return; const w = box.offsetWidth < 600, n = Math.min(B.length, w ? 60 : 130); ch.timeScale().setVisibleLogicalRange({ from: B.length - n, to: B.length + (w ? 4 : 8) }); }
function todo() { main.setData(B.map(val)); vol.setData(B.map(vv)); inds(); }
async function mas() { if (cargando || fin || !B.length) return; cargando = true; const g = gen; try { const v = await velas(sel.m, sel.s, sel.tf, B[0].time * 1000 - 1); if (g !== gen) return; if (v.length < 2) fin = true; else { B = v.concat(B); todo(); } } catch (e) { } finally { cargando = false; } }
let ti = 0; oye('vela', b => { const u = B.at(-1); if (!box?.isConnected || !u || b.time < u.time) return; if (b.time === u.time) B[B.length - 1] = b; else { if (b.time - u.time > 2 * (u.time - B.at(-2)?.time || 60)) return abre(sel.m, sel.s, sel.tf, tick); B.push(b); } main.update(val(b)); vol.update(vv(b)); if (Date.now() - ti > 1000) { ti = Date.now(); datosInd(); graf.etq && graf.etq(B.at(-1), B.at(-2)); } });
export function ajusta(k, v) { cfg[k] = v; GU('srx.graf', cfg); if (k === 'ind') return inds(); serie(); if (B.length) { main.setData(B.map(val)); } }
export function colores(c) { Object.assign(col, c); serie(); if (B.length) todo(); }
export const foto = () => ch.takeScreenshot(); export const alFinal = () => ch.timeScale().scrollToRealTime();
// ---------- líneas de operaciones: {id, px, c, t, mueve}
export function ponLineas(L) {
  if (drag && drag.l) return; const n = new Map(L.map(x => [x.id, x])); lineas = lineas.filter(l => { if (n.has(l.o.id)) return true; try { main.removePriceLine(l.l); } catch (e) { } return false; });
  for (const o of L) { const v = lineas.find(l => l.o.id === o.id), op = { price: o.px, color: o.c, title: o.t, lineWidth: 1, lineStyle: o.f ? LineStyle.Solid : LineStyle.Dashed, axisLabelVisible: true }; if (v) { if (v.o.px !== o.px || v.o.t !== o.t || v.o.c !== o.c) v.l.applyOptions(op); v.o = o; } else lineas.push({ o, l: main.createPriceLine(op) }); }
}
// ---------- dibujos
const clave = () => sel.m + sel.s, TFS = () => B.length > 1 ? B.at(-1).time - B.at(-2).time : 60;
const xT = t => { const T = ch.timeScale(); let a = 0, b = B.length - 1; if (!B.length) return 0; let i; if (t >= B[b].time) i = b + (t - B[b].time) / TFS(); else if (t <= B[0].time) i = (t - B[0].time) / TFS(); else { while (b - a > 1) { const m = a + b >> 1; B[m].time <= t ? a = m : b = m; } i = a + (t - B[a].time) / (B[b].time - B[a].time); } const f = Math.floor(i), x = T.logicalToCoordinate(f); return x === null ? 0 : x + (i - f) * T.options().barSpacing; };
const tX = x => { const i = ch.timeScale().coordinateToLogical(x), u = B.length - 1; return i < 0 ? B[0].time + i * TFS() : i > u ? B[u].time + Math.round(i - u) * TFS() : B[Math.round(i)].time; };
const yP = p => main.priceToCoordinate(p) ?? -999;
const lugar = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const punto = (x, y) => ({ t: tX(x), p: main.coordinateToPrice(y) });
const FIB = [0, .236, .382, .5, .618, .786, 1];
function dibuja() {
  const r = devicePixelRatio || 1, W = box.offsetWidth, H = box.offsetHeight; if (cv.width !== W * r || cv.height !== H * r) { cv.width = W * r; cv.height = H * r; } cx.setTransform(r, 0, 0, r, 0, 0); cx.clearRect(0, 0, W, H); const ph = ch.panes()[0].getHeight(), pw = W - ch.priceScale('right').width(); cx.save(); cx.beginPath(); cx.rect(0, 0, pw, ph); cx.clip(); cx.font = '600 11px Montserrat Variable,sans-serif';
  const L = (dib[clave()] || []).concat(tmp && tmp.a.length > 1 ? [tmp] : []);
  L.forEach((d, i) => {
    const P = d.a.map(q => [xT(q.t), yP(q.p)]), [a, b] = P; cx.strokeStyle = '#5aa9ff'; cx.fillStyle = '#5aa9ff'; cx.lineWidth = i === sx ? 2.5 : 1.5;
    const ln = (x, y, z, w) => { cx.beginPath(); cx.moveTo(x, y); cx.lineTo(z, w); cx.stroke(); };
    if (d.k === 'hor') { ln(0, a[1], pw, a[1]); cx.fillText(fp(d.a[0].p), 6, a[1] - 4); }
    else if (!b) return;
    else if (d.k === 'lin') ln(...a, ...b);
    else if (d.k === 'ray') { const k = 4000 / (Math.abs(b[0] - a[0]) + 1); ln(...a, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); }
    else if (d.k === 'rec') { cx.globalAlpha = .15; cx.fillRect(...a, b[0] - a[0], b[1] - a[1]); cx.globalAlpha = 1; cx.strokeRect(...a, b[0] - a[0], b[1] - a[1]); }
    else if (d.k === 'fib') { const x = Math.min(a[0], b[0]), z = Math.max(a[0], b[0]) + 60; for (const f of FIB) { const p = d.a[1].p + (d.a[0].p - d.a[1].p) * f, y = yP(p); cx.strokeStyle = cx.fillStyle = f === .618 ? '#ffb020' : '#5aa9ff'; cx.lineWidth = 1; ln(x, y, z, y); cx.fillText(String(f).replace('.', ',') + '  ' + fp(p), x + 4, y - 3); } }
    else if (d.k === 'med') { const s = d.a[1].p >= d.a[0].p, c = s ? col.up : col.dn; cx.fillStyle = c; cx.globalAlpha = .16; cx.fillRect(...a, b[0] - a[0], b[1] - a[1]); cx.globalAlpha = 1; const t = `${((d.a[1].p / d.a[0].p - 1) * 100).toFixed(2).replace('.', ',')} %   ${fp(d.a[1].p - d.a[0].p)}   ${Math.round(Math.abs(d.a[1].t - d.a[0].t) / TFS())} velas`; cx.fillText(t, Math.min(a[0], b[0]) + 6, s ? b[1] - 6 : b[1] + 14); }
    if (i === sx) for (const q of P) { cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(d.k === 'hor' ? pw / 2 : q[0], q[1], 5, 0, 7); cx.fill(); }
  }); cx.restore();
}
const cerca = (x, y) => { const L = dib[clave()] || []; for (let i = L.length - 1; i >= 0; i--) { const d = L[i], [a, b] = d.a.map(q => [xT(q.t), yP(q.p)]); if (d.k === 'hor') { if (Math.abs(y - a[1]) < 7) return i; continue; } if (d.k === 'rec' || d.k === 'fib') { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); if (x > x0 - 6 && x < x1 + 6 && y > y0 - 6 && y < y1 + 6 && (Math.min(Math.abs(x - x0), Math.abs(x - x1), Math.abs(y - y0), Math.abs(y - y1)) < 7)) return i; continue; } const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(d.k === 'ray' ? 1e3 : 1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(a[0] + u * dx - x, a[1] + u * dy - y) < 8) return i; } return -1; };
const libre = v => ch.applyOptions({ handleScroll: v, handleScale: v });
export function pinta(t) { if (t === 'borra') { if (sx >= 0) (dib[clave()] || []).splice(sx, 1); else delete dib[clave()]; sx = -1; GU('srx.dib', dib); t = ''; } tool = t; tmp = null; box.classList.toggle('lapiz', !!t); graf.alSalir && graf.alSalir(t); }
function baja(e) {
  if (e.button || !B.length || !box.contains(e.target)) return; const [x, y] = lugar(e); if (y > ch.panes()[0].getHeight()) return; const pw = box.offsetWidth - ch.priceScale('right').width();
  if (tool) { if (x > pw) return; const q = punto(x, y); libre(false); if (tool === 'hor') { (dib[clave()] ||= []).push({ k: 'hor', a: [q] }); GU('srx.dib', dib); pinta(''); libre(true); } else if (tmp && tmp.fijo) { tmp.a[1] = q; acaba(); } else { tmp = { k: tool, a: [q, q], x, y }; } e.stopPropagation(); return; }
  const tol = e.pointerType === 'touch' ? 14 : 6, l = lineas.filter(l => l.o.mueve).map(l => [Math.abs(yP(l.o.px) - y), l]).sort((a, b) => a[0] - b[0])[0];
  if (l && l[0] < tol) { drag = { l: l[1], p: l[1].o.px }; libre(false); e.stopPropagation(); return; }
  if (x > pw) return; const i = cerca(x, y); if (i >= 0) { const d = dib[clave()][i], h = i === sx ? d.a.findIndex(q => Math.hypot(xT(q.t) - x, yP(q.p) - y) < 14) : -1; sx = i; drag = { d, h, x, y, o: d.a.map(q => [xT(q.t), yP(q.p)]) }; libre(false); e.stopPropagation(); } else sx = -1;
}
function acaba() { const { k, a } = tmp; if (k !== 'med') { (dib[clave()] ||= []).push({ k, a }); GU('srx.dib', dib); pinta(''); } else { tool = ''; box.classList.remove('lapiz'); graf.alSalir && graf.alSalir(''); const t = tmp; setTimeout(() => { if (tmp === t) tmp = null; }, 6000); t.ok = 1; } libre(true); }
function mueve(e) {
  if (!box.isConnected) return;
  if (!drag && !(tmp && !tmp.ok)) { if (e.pointerType === 'mouse' && box.contains(e.target)) { const y = lugar(e)[1]; box.classList.toggle('agarra', lineas.some(l => l.o.mueve && Math.abs(yP(l.o.px) - y) < 6)); } return; }
  const [x, y] = lugar(e); if (tmp && !tmp.ok) { tmp.a[1] = punto(x, y); return; }
  if (drag.l) { const p = main.coordinateToPrice(y); if (p > 0) { drag.p = Math.round(p / tick) * tick; drag.m = 1; drag.l.l.applyOptions({ price: drag.p, title: drag.l.o.t }); graf.alMover && graf.alMover(drag.l.o, drag.p, false); } }
  else { const D = drag, m = D.o.map(q => [q[0] + x - D.x, q[1] + y - D.y]); D.d.a = D.d.a.map((q, i) => D.h < 0 || D.h === i ? punto(...m[i]) : q); }
}
function sube(e) {
  if (tmp && !tmp.ok) { const [x, y] = lugar(e); if (Math.hypot(x - tmp.x, y - tmp.y) > 8) acaba(); else tmp.fijo = 1; return; }
  if (!drag) return; const d = drag; drag = null; libre(true); if (d.l) { if (d.m) graf.alMover && graf.alMover(d.l.o, d.p, true); } else GU('srx.dib', dib);
}
