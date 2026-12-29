/* Barra para operar desde el gráfico en el móvil. Siempre visible, encima del menú de abajo.
   Usa el mismo motor simulado que el panel Operar (window.srTrade). */
(function () {
  'use strict';
  if (Math.min(screen.width, screen.height) >= 700) return;
  var T, S = null, mira = '', cual = 0, hoja = '', msg = '', msgT = 0, espera = 0, base = null;
  var C = { m: 0, lev: 0, sl: 5, tp: 10, usaSl: true, usaTp: false };
  try { Object.assign(C, JSON.parse(localStorage.getItem('sr.barra'))); } catch (e) {}
  var graba = function () { try { localStorage.setItem('sr.barra', JSON.stringify(C)); } catch (e) {} };
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  var dec = function (p) { p = Math.abs(p); return p >= 1000 ? 2 : p >= 1 ? 4 : 6; };
  var num = function (v, d) { return v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var pr = function (p) { return num(p, dec(p)); }, sg = function (v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d); };
  var red = function (p) { return Number(p.toPrecision(8)); };
  // acepta 48.226,88 · 48226,88 · 48226.88
  var lee = function (s) { s = String(s).replace(/[\s$%x]/g, ''); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, ''); var v = parseFloat(s); return isFinite(v) && v > 0 ? v : null; };
  var css = '#srb{position:absolute;left:0;right:0;z-index:6;background:#071a18;border-top:1px solid #17403a;color:#d9e8e5;font:500 13px/1.2 "Montserrat Variable",Montserrat,system-ui,sans-serif;padding:6px max(8px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left));display:grid;gap:6px;touch-action:manipulation;-webkit-user-select:none;user-select:none}'
    + '#srb button{font:inherit;color:inherit;border:1px solid #21504a;background:#0c2724;border-radius:8px;min-height:42px;padding:0 8px;cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap}#srb button:active{filter:brightness(1.35)}#srb button:focus-visible,#srb input:focus-visible{outline:2px solid #5be0c4;outline-offset:1px}'
    + '#srb [hidden]{display:none!important}#srb .f{display:flex;gap:6px;align-items:stretch}#srb .v,#srb .c{flex:1;border:0;font-weight:700;font-size:14px;display:grid;align-content:center;justify-items:center;gap:2px;min-height:46px}#srb .v{background:#d93a45;color:#fff}#srb .c{background:#1c9c86;color:#fff}#srb .v small,#srb .c small{font-weight:600;font-size:12px;font-variant-numeric:tabular-nums}'
    + '#srb .z{flex:0 0 96px;display:grid;align-content:center;justify-items:center;gap:2px;font-size:13px;font-weight:600}#srb .z small{font-size:11px;font-weight:500;color:#9dbbb5}'
    + '#srb .p{flex:1;min-width:0;display:grid;align-content:center;gap:2px;text-align:left;padding:0 2px;border:0;background:none;font-variant-numeric:tabular-nums}#srb .p b{font-size:14px;overflow:hidden;text-overflow:ellipsis}#srb .p small{font-size:11.5px;color:#9dbbb5;overflow:hidden;text-overflow:ellipsis}'
    + '#srb .o{min-width:44px;font-weight:600}#srb .on{border-color:#5be0c4;color:#8ff0dc}#srb .g{color:#3fd8a8}#srb .r{color:#ff8088}#srb .x{color:#ff8088;border-color:#6b3038}'
    + '#srb .h{display:grid;gap:8px;padding:4px 0 2px}#srb .h .f{flex-wrap:wrap}#srb .h .f>button{flex:1}#srb h5{margin:0;font-size:13px;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:8px}#srb h5 button{min-height:32px;border:0;background:none;color:#9dbbb5}'
    + '#srb input[type=text]{font:600 16px/1 inherit;font-family:inherit;color:#fff;background:#041111;border:1px solid #21504a;border-radius:8px;min-height:42px;padding:0 10px;width:100%;box-sizing:border-box;font-variant-numeric:tabular-nums;-webkit-user-select:text;user-select:text}#srb label{flex:1 1 40%;display:grid;gap:4px;font-size:12px;color:#9dbbb5}#srb label.k{display:flex;align-items:center;gap:8px;flex:1 1 40%;color:#d9e8e5;font-size:13px}#srb label.k input{width:20px;height:20px;margin:0;accent-color:#1c9c86}#srb .n{font-size:12px;color:#9dbbb5}#srb .e{font-size:13px;color:#ffb3b8}#srb .s{font-size:13px;color:#8ff0dc}'
    + 'html[data-oc-theme=light] #srb{background:#f3f8f7;color:#12302c;border-color:#c9dcd8}html[data-oc-theme=light] #srb button:not(.v):not(.c){background:#fff;border-color:#bdd3ce}html[data-oc-theme=light] #srb .p{background:none!important}html[data-oc-theme=light] #srb small,html[data-oc-theme=light] #srb .n,html[data-oc-theme=light] #srb label{color:#4c6963}html[data-oc-theme=light] #srb .v small,html[data-oc-theme=light] #srb .c small{color:#fff}html[data-oc-theme=light] #srb .g{color:#0b7d66}html[data-oc-theme=light] #srb .r,html[data-oc-theme=light] #srb .x{color:#c02432}html[data-oc-theme=light] #srb input[type=text]{background:#fff;color:#12302c}html[data-oc-theme=light] #srb .on{color:#0b7d66}'
    + '.vela-ws-main{box-sizing:border-box;padding-bottom:var(--srb,0px)}@media(orientation:landscape){#srb{padding-top:3px;padding-bottom:3px;gap:4px}#srb .v,#srb .c,#srb button{min-height:36px}}';
  var B, filaA, filaP, H, avisa;
  function di(t, mal) { msg = t || ''; clearTimeout(msgT); avisa.textContent = msg; avisa.className = mal ? 'e' : 's'; avisa.hidden = !msg; if (msg) msgT = setTimeout(function () { di(''); }, mal ? 5000 : 2500); mide(); }
  function mide() {
    if (B) B.style.zIndex = hoja ? 9000 : 6;
    var m = document.querySelector('.vela-mobilebar'), b = m ? m.getBoundingClientRect().height : 0; if (!B) return;
    B.style.bottom = b + 'px'; document.documentElement.style.setProperty('--srb', filas() + 'px');
  }
  // las hojas se abren por encima del gráfico; solo las filas fijas le quitan sitio
  function filas() { var h = filaA.offsetHeight + (filaP.hidden ? 0 : filaP.offsetHeight + 6) + 13; return h; }
  var sim = function () { return T.simbolo(); };
  var mias = function () { var s = sim(); return T.cuenta().positions.filter(function (p) { return p.symbol === s; }); };
  var pos = function () { var l = mias(); if (cual >= l.length) cual = 0; return l[cual] || null; };
  var margen = function () { return C.m || Math.max(1, Math.round(T.cuenta().balance * .05)); };
  function manda(lado) {
    if (Date.now() < espera) return; espera = Date.now() + 700; // evita la doble pulsación
    var p = T.precio(sim()); if (p == null) return di('Todavía no hay precio en vivo.', 1);
    var m = margen(), lev = C.lev, tope = 100 - .4 * lev, sl = C.usaSl ? red(p * (1 - lado * C.sl / 100 / lev)) : null, tp = C.usaTp ? red(p * (1 + lado * C.tp / 100 / lev)) : null;
    if (C.usaSl && C.sl >= tope) return di('Con ' + lev + 'x te liquidan antes del stop. Baja el stop o el apalancamiento.', 1);
    var modo = 'isolated'; try { modo = JSON.parse(localStorage.getItem('oc.trade.marginMode')) || modo; } catch (e) {}
    var e = T.abrir({ symbol: sim(), side: lado, qty: m * lev / p, type: 'market', price: p, lev: lev, marginMode: modo, sl: sl, tp: tp, useTp1: false });
    if (e) return di(e, 1); cual = mias().length - 1; cierra(); di((lado > 0 ? 'Compra' : 'Venta') + ' enviada a ' + pr(p) + (sl ? ' · Stop ' + pr(sl) : ' · Sin stop'));
  }
  function cierra() { hoja = ''; H.replaceChildren(); H.hidden = true; mide(); }
  function hojaCon(n, t) { if (hoja === n) { cierra(); pinta(); return null; } hoja = n; H.hidden = false; H.replaceChildren(); var h = el('h5', '', t), x = el('button', '', 'Cerrar ✕'); x.onclick = function () { cierra(); pinta(); }; h.append(x); H.append(h); mide(); return H; }
  var fila = function () { var f = el('div', 'f'); for (var i = 0; i < arguments.length; i++) f.append(arguments[i]); return f; };
  var bot = function (t, f, c) { var b = el('button', c || '', t); b.type = 'button'; b.onclick = f; return b; };
  function campo(t, v, f) { var l = el('label', '', t), i = el('input'); i.type = 'text'; i.inputMode = 'decimal'; i.value = v; i.oninput = function () { f(lee(i.value), i); }; i.onfocus = function () { setTimeout(function () { i.select(); }, 0); }; l.append(i); l.i = i; return l; }
  function ajustes() {
    var h = hojaCon('aj', 'Tamaño de cada entrada'); if (!h) return;
    var n = el('div', 'n'), g = function () { var p = T.precio(sim()), m = margen(), r = C.usaSl ? m * C.sl / 100 : null, com = m * C.lev * T.cuenta().fee / 100 * 2; n.textContent = 'Posición de ' + num(m * C.lev, 0) + ' $. ' + (r == null ? 'Sin stop puedes perder los ' + num(m, 0) + ' $ enteros.' : 'Si salta el stop pierdes unos ' + num(r + com, 2) + ' $ con comisiones' + (p ? ' (a un ' + num(C.sl / C.lev, 2) + ' % de precio).' : '.')); graba(); pinta(); };
    h.append(fila(campo('Margen en $', num(margen(), 0), function (v) { if (v) { C.m = v; g(); } }), campo('Apalancamiento', String(C.lev), function (v) { if (v) { C.lev = Math.max(1, Math.min(125, Math.round(v))); g(); } })));
    var niv = function (t, k, u) { var l = el('label', 'k'), i = el('input'), c; i.type = 'checkbox'; i.checked = C[u]; l.append(i, t); c = campo('% del margen (ROE)', num(C[k], C[k] % 1 ? 1 : 0), function (v) { if (v) { C[k] = v; g(); } }); i.onchange = function () { C[u] = i.checked; g(); }; return fila(l, c); };
    h.append(niv('Poner stop solo', 'sl', 'usaSl'), niv('Poner objetivo solo', 'tp', 'usaTp'), n); g();
  }
  function nivel(k) {
    var p = pos(); if (!p) return; var sl = k === 'sl', h = hojaCon(k, sl ? 'Mover el stop' : 'Mover el objetivo'); if (!h) return;
    var id = p.id, yo = function () { return T.cuenta().positions.find(function (x) { return x.id === id; }); }, act = sl ? p.sl : p.tps ? p.tps[p.tpDone || 0] : p.tp;
    var pon = function (v, t) { var q = yo(); if (!q) { cierra(); return pinta(); } var e = T.mod(id, sl ? { sl: v } : q.tps ? { tps: null, tp1: null, tp: v } : { tp: v }); if (e) return di(e, 1); cierra(); pinta(); di(t || (v == null ? (sl ? 'Stop quitado' : 'Objetivo quitado') : (sl ? 'Stop en ' : 'Objetivo en ') + pr(v))); };
    var roe = function (r) { return red(p.entry * (1 + p.side * r / 100 / p.lev)); };
    if (sl) h.append(fila(bot('En la entrada', function () { pon(p.entry, 'Stop en la entrada'); }), bot('−5 %', function () { pon(roe(-5)); }), bot('−10 %', function () { pon(roe(-10)); }), bot('Asegurar +5 %', function () { pon(roe(5)); })));
    else h.append(fila.apply(null, [5, 10, 20, 50].map(function (r) { return bot('+' + r + ' %', function () { pon(roe(r)); }); })));
    var c = campo('Precio', act ? pr(act) : pr(T.precio(p.symbol) || p.entry), function () {}), paso = function (d) { var v = lee(c.i.value) || T.precio(p.symbol) || p.entry; c.i.value = pr(red(v + d * v * .0005)); };
    c.style.flex = '1 1 30%'; var a = bot('−', function () { paso(-1); }, 'o'), b = bot('+', function () { paso(1); }, 'o'); [a, b].forEach(function (x) { x.style.cssText = 'flex:0 0 46px;align-self:end;font-size:20px'; });
    a.setAttribute('aria-label', 'Bajar el precio'); b.setAttribute('aria-label', 'Subir el precio');
    var ok = bot('Poner', function () { var v = lee(c.i.value); if (!v) return di('Escribe un precio.', 1); pon(v); }, 'on'); ok.style.alignSelf = 'end'; h.append(fila(a, c, b, ok));
    if (act) h.append(bot(sl ? 'Quitar el stop' : 'Quitar el objetivo', function () { pon(null); }, 'x'));
    h.append(el('div', 'n', 'Los % son sobre tu margen a ' + p.lev + 'x. También puedes arrastrar la línea en el gráfico.' + (!sl && p.tps ? ' Esto sustituye tus 4 objetivos por uno.' : '')));
  }
  function parcial() {
    var p = pos(); if (!p) return; var h = hojaCon('pa', 'Cerrar una parte'); if (!h) return; var id = p.id;
    h.append(fila.apply(null, [25, 50, 75].map(function (r) { return bot(r + ' %', function () { if (Date.now() < espera) return; espera = Date.now() + 700; var e = T.parcial(id, r / 100); if (e) return di(e, 1); cierra(); pinta(); di('Cerrado el ' + r + ' %'); }); })));
    h.append(el('div', 'n', 'Se cierra al precio actual. El resto sigue abierto con su stop y su objetivo.'));
  }
  function todo() {
    var p = pos(); if (!p) return; var h = hojaCon('ce', 'Cerrar la operación entera'); if (!h) return; var id = p.id;
    h.append(bot('Cerrar todo ahora', function () { var e = T.cerrar(id); if (e) return di(e, 1); cierra(); pinta(); di('Operación cerrada'); }, 'x'));
  }
  var bV, bC, bZ, pI, bS, bT, bP, bX;
  function monta() {
    document.head.append(el('style', '', css)); B = el('div'); B.id = 'srb'; B.setAttribute('role', 'region'); B.setAttribute('aria-label', 'Operar');
    bV = bot('', function () { manda(-1); }, 'v'); bC = bot('', function () { manda(1); }, 'c'); bZ = bot('', ajustes, 'z');
    [[bV, 'Vender'], [bC, 'Comprar']].forEach(function (x) { x[0].append(el('span', '', x[1]), el('small')); }); bZ.append(el('span'), el('small'));
    filaA = fila(bV, bZ, bC); pI = bot('', function () { if (mias().length > 1) { cual = (cual + 1) % mias().length; cierra(); pinta(); } }, 'p'); pI.append(el('b'), el('small'));
    bS = bot('SL', function () { nivel('sl'); }, 'o'); bT = bot('TP', function () { nivel('tp'); }, 'o'); bP = bot('Parcial', parcial, 'o'); bX = bot('✕', todo, 'o x'); bX.setAttribute('aria-label', 'Cerrar la operación');
    filaP = fila(pI, bS, bT, bP, bX); filaP.hidden = true; H = el('div', 'h'); H.hidden = true; avisa = el('div'); avisa.hidden = true; avisa.setAttribute('role', 'status');
    B.append(avisa, H, filaP, filaA); ['pointerdown', 'touchstart', 'keydown'].forEach(function (e) { B.addEventListener(e, function (x) { x.stopPropagation(); }); });
    document.getElementById('app').append(B); var m = document.querySelector('.vela-mobilebar'); if (m && window.ResizeObserver) new ResizeObserver(mide).observe(m); if (window.ResizeObserver) { var o = new ResizeObserver(mide); o.observe(filaA); } addEventListener('resize', mide);
  }
  var pon = function (e, t) { if (e.textContent !== t) e.textContent = t; };
  function pinta() {
    var s = sim(); if (s !== S) { S = s; cual = 0; T.siguePrecio([s]); if (hoja && hoja !== 'aj') cierra(); }
    var p = T.precio(s), t = p == null ? 'sin precio' : pr(p), q = pos(), ab = !!q;
    pon(bV.lastChild, t); pon(bC.lastChild, t); pon(bZ.firstChild, num(margen(), 0) + ' $ · ' + C.lev + 'x'); pon(bZ.lastChild, C.usaSl ? 'Stop ' + num(C.sl, C.sl % 1 ? 1 : 0) + ' %' : 'Sin stop'); bZ.setAttribute('aria-label', 'Tamaño: ' + bZ.textContent);
    if (filaP.hidden === ab) { filaP.hidden = !ab; if (!ab && hoja && hoja !== 'aj') cierra(); mide(); }
    if (q) { var u = T.pnl(q), r = u / T.margen(q) * 100, n = mias().length; pon(pI.firstChild, sg(u, 2) + ' $ (' + sg(r, 1) + ' %)'); pI.firstChild.className = u > 0 ? 'g' : u < 0 ? 'r' : ''; pon(pI.lastChild, (q.side > 0 ? 'LONG ' : 'SHORT ') + q.lev + 'x · ' + pr(q.entry) + (n > 1 ? ' · ' + (cual + 1) + ' de ' + n + ' ›' : '')); bS.classList.toggle('on', q.sl != null); bT.classList.toggle('on', q.tp != null || !!q.tps); }
  }
  var it = setInterval(function () {
    if (!window.srTrade || !window.srTrade.simbolo || document.getElementById('oc-splash') || !document.querySelector('.vela-ws-main')) return; clearInterval(it); T = window.srTrade;
    if (!C.lev) { try { C.lev = JSON.parse(localStorage.getItem('oc.trade.lev')); } catch (e) {} C.lev = C.lev || 10; }
    monta(); pinta(); mide(); setInterval(function () { if (!document.hidden) pinta(); }, 300);
  }, 250);
})();
