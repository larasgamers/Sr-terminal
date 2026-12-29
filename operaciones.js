/* Cuadro de operaciones abajo del gráfico: posiciones, órdenes e historial con ROE y USDT.
   Se arrastra por el borde de arriba para agrandarlo o achicarlo, y se pliega. Dinero simulado (window.srTrade). */
(function () {
  'use strict';
  var MOV = Math.min(screen.width, screen.height) < 700, T, R, cab, cuerpo, tabs = {}, total, plg, filas = {}, firma = '', ed = null, sube = false, hubo = null, C = { abierto: !MOV, alto: MOV ? 262 : 210, tab: 'pos' };
  try { Object.assign(C, JSON.parse(localStorage.getItem('sr.operaciones'))); } catch (e) {}
  var graba = function () { try { localStorage.setItem('sr.operaciones', JSON.stringify(C)); } catch (e) {} };
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  var bot = function (t, f, c, a) { var b = el('button', c || '', t); b.type = 'button'; b.onclick = f; if (a) b.setAttribute('aria-label', a); return b; };
  var num = function (v, d) { return v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var pr = function (p) { if (p == null) return '—'; var a = Math.abs(p); return num(p, a >= 1000 ? 2 : a >= 1 ? 4 : 6); };
  var sg = function (v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d); };
  var can = function (q) { return q.toLocaleString('es-ES', { maximumFractionDigits: q >= 100 ? 2 : 5 }); };
  var lee = function (s) { s = String(s).replace(/[\s$]/g, ''); if (!s) return null; if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, ''); var v = parseFloat(s); return isFinite(v) && v > 0 ? v : NaN; };
  var nom = function (s) { return s.replace(/^[A-Z]+:/, '').replace(/^xyz:/, '').replace('XYZ100', 'NASDAQ 100'); };
  var pon = function (e, t, c) { if (e.textContent !== t) e.textContent = t; if (c != null && e.className !== c) e.className = c; };
  var col = function (v) { return v > 0 ? 'g' : v < 0 ? 'r' : ''; };
  var css = '#sro{position:absolute;z-index:5;display:flex;flex-direction:column;box-sizing:border-box;background:#071a18;border-top:1px solid #17403a;color:#d9e8e5;font:500 13px/1.3 "Montserrat Variable",Montserrat,system-ui,sans-serif;font-variant-numeric:tabular-nums}#sro[hidden],#sro [hidden]{display:none!important}'
    + '#sro .asa{position:absolute;top:-7px;left:0;right:0;height:14px;cursor:ns-resize;touch-action:none;z-index:1}#sro .asa::after{content:"";position:absolute;left:50%;top:8px;width:44px;height:4px;margin-left:-22px;border-radius:2px;background:#2f6a61}#sro .asa:hover::after,#sro .asa:focus-visible::after{background:#5be0c4}'
    + '#sro .cab{display:flex;align-items:stretch;gap:2px;flex:0 0 38px;height:38px;padding:4px 8px 0;box-sizing:border-box;-webkit-user-select:none;user-select:none}#sro button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}#sro button:focus-visible,#sro input:focus-visible,#sro .asa:focus-visible{outline:2px solid #5be0c4;outline-offset:-2px}'
    + '#sro .tab{border:0;background:none;color:#9dbbb5;font-weight:600;padding:0 10px;border-bottom:2px solid transparent;white-space:nowrap}#sro .tab[aria-selected=true]{color:#fff;border-color:#1fc69b}#sro .tot{margin-left:auto;align-self:center;white-space:nowrap;font-weight:600;overflow:hidden;text-overflow:ellipsis}#sro .plg{border:0;background:none;min-width:40px;font-size:15px;color:#9dbbb5}'
    + '#sro .cpo{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;border-top:1px solid #12322d}#sro .g{color:#3fd8a8}#sro .r{color:#ff8088}#sro .m{color:#9dbbb5}#sro .vac{padding:18px 14px;color:#9dbbb5}'
    + '#sro table{width:100%;border-collapse:collapse;min-width:980px}#sro th{position:sticky;top:0;background:#071a18;z-index:1;font-size:12px;font-weight:500;color:#9dbbb5;text-align:right;padding:7px 10px;white-space:nowrap}#sro td{text-align:right;padding:7px 10px;white-space:nowrap;border-top:1px solid #0f2b27;vertical-align:middle}#sro th:first-child,#sro td:first-child{text-align:left;padding-left:14px}#sro tr:hover>td{background:#0a2320}#sro td small{display:block;font-size:12px;color:#9dbbb5}#sro td small.g{color:#3fd8a8}#sro td small.r{color:#ff8088}#sro td b{font-weight:650}'
    + '#sro .sim{border:0;background:none;padding:0;font-weight:700;color:#fff}#sro .sim:hover{text-decoration:underline}#sro .lad{display:inline-block;margin-left:7px;padding:1px 6px;border-radius:4px;font-size:11.5px;font-weight:700}#sro .L{background:#0f4a3b;color:#7ff0cf}#sro .S{background:#54222a;color:#ffb3b8}'
    + '#sro .ac{display:inline-flex;gap:6px}#sro .b{border:1px solid #21504a;background:#0c2724;border-radius:7px;min-height:30px;padding:0 10px;white-space:nowrap}#sro .b:hover{border-color:#3a8377}#sro .b.x{color:#ff9aa0;border-color:#6b3038}#sro .b.si{background:#c2323e;border-color:#c2323e;color:#fff}#sro .b.ok{background:#1c9c86;border-color:#1c9c86;color:#fff}'
    + '#sro .edi{display:flex;flex-wrap:wrap;gap:8px;align-items:end;justify-content:flex-end;padding:8px 0 4px}#sro .edi label{display:grid;gap:3px;font-size:12px;color:#9dbbb5;text-align:left}#sro .edi input{width:128px;box-sizing:border-box;min-height:32px;padding:0 9px;border:1px solid #21504a;border-radius:7px;background:#041111;color:#fff;font:600 16px/1 inherit;font-family:inherit}#sro .err{flex:1 1 100%;color:#ffb3b8;text-align:right}'
    + '#sro .tj{padding:10px 12px;border-bottom:1px solid #12322d}#sro .t1{display:flex;justify-content:space-between;align-items:center;gap:8px}#sro .t1 .big{text-align:right;font-weight:700;font-size:15px;line-height:1.25}#sro .t1 .big small{display:block;font-size:13px}#sro .t3{display:grid;grid-template-columns:repeat(3,1fr);gap:7px 10px;margin:9px 0}#sro .t3 div{min-width:0}#sro .t3 small{display:block;font-size:11.5px;color:#9dbbb5}#sro .t3 span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#sro .t3 div:nth-child(3n){text-align:right}#sro .tj .ac{display:flex}#sro .tj .b{flex:1;min-height:40px;padding:0 6px}#sro .tj .edi{justify-content:stretch}#sro .tj .edi label{flex:1 1 40%}#sro.mv .tab{padding:0 8px}#sro.mv .cab{padding-left:4px;padding-right:2px}#sro .tj .edi input{width:100%;min-height:40px}#sro .tj .err{text-align:left}'
    + '.vela-ws-main{box-sizing:border-box;padding-bottom:calc(var(--srb,0px) + var(--sro,0px))!important}'
    + 'html[data-oc-theme=light] #sro,html[data-oc-theme=light] #sro th{background:#f3f8f7;color:#12302c;border-color:#c9dcd8}html[data-oc-theme=light] #sro td,html[data-oc-theme=light] #sro .cpo,html[data-oc-theme=light] #sro .tj{border-color:#d6e4e1}html[data-oc-theme=light] #sro tr:hover>td{background:#e6f0ee}html[data-oc-theme=light] #sro .sim,html[data-oc-theme=light] #sro .tab[aria-selected=true]{color:#0d2b27}html[data-oc-theme=light] #sro .m,html[data-oc-theme=light] #sro small:not(.g):not(.r),html[data-oc-theme=light] #sro th,html[data-oc-theme=light] #sro .tab,html[data-oc-theme=light] #sro .vac,html[data-oc-theme=light] #sro .edi label{color:#4c6963}html[data-oc-theme=light] #sro .g{color:#0b7d66!important}html[data-oc-theme=light] #sro .r{color:#c02432!important}html[data-oc-theme=light] #sro .b:not(.si):not(.ok){background:#fff;border-color:#bdd3ce}html[data-oc-theme=light] #sro .b.x:not(.si),html[data-oc-theme=light] #sro .err{color:#b3202d}html[data-oc-theme=light] #sro input{background:#fff;color:#12302c}html[data-oc-theme=light] #sro .L{background:#cdeee4;color:#0a5a48}html[data-oc-theme=light] #sro .S{background:#f8d7da;color:#8d1c28}';

  var principal = function () { return document.querySelector('.vela-ws-main'); };
  function tope() { var m = principal().getBoundingClientRect(), b = document.getElementById('srb'); return Math.max(110, (m.height - (b ? b.offsetHeight : 0)) * (MOV ? .62 : .7)); }
  function mide() {
    var a = document.getElementById('app'), m = principal(); if (!a || !m || !R) return;
    var A = a.getBoundingClientRect(), M = m.getBoundingClientRect(), v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--srb')) || 0, vacio = !MOV && !sube && C.tab === 'pos' && !T.cuenta().positions.length, h = R.hidden ? 0 : C.abierto ? Math.min(vacio ? 92 : C.alto, tope()) : 38;
    R.style.left = M.left - A.left + 'px'; R.style.width = M.width + 'px'; R.style.bottom = A.bottom - M.bottom + v + 'px'; R.style.height = h + 'px';
    cuerpo.hidden = !C.abierto; plg.textContent = C.abierto ? '▾' : '▴'; plg.setAttribute('aria-label', C.abierto ? 'Plegar operaciones' : 'Desplegar operaciones'); plg.setAttribute('aria-expanded', C.abierto);
    document.documentElement.style.setProperty('--sro', h + 'px');
  }
  function abre(si) { C.abierto = si; if (C.alto < 110) C.alto = MOV ? 262 : 210; graba(); firma = ''; mide(); pinta(); }
  function arrastra(asa) {
    var y0, h0, mueve = false;
    asa.addEventListener('pointerdown', function (e) { y0 = e.clientY; h0 = R.offsetHeight; mueve = sube = true; asa.setPointerCapture(e.pointerId); e.preventDefault(); });
    asa.addEventListener('pointermove', function (e) { if (!mueve) return; var h = h0 + y0 - e.clientY; if (h < 80) { if (C.abierto) { C.abierto = false; mide(); } } else { var nv = !C.abierto; C.abierto = true; C.alto = Math.max(110, Math.min(tope(), h)); mide(); if (nv) { firma = ''; pinta(); } } });
    ['pointerup', 'pointercancel'].forEach(function (k) { asa.addEventListener(k, function () { mueve = sube = false; graba(); mide(); }); });
    asa.addEventListener('keydown', function (e) { var d = e.key === 'ArrowUp' ? 30 : e.key === 'ArrowDown' ? -30 : 0; if (!d) return; e.preventDefault(); if (!C.abierto) return d > 0 && abre(true); if (C.alto + d < 110) return abre(false); C.alto = Math.min(tope(), C.alto + d); graba(); mide(); });
  }
  var ver = function (s) { try { if (T.simbolo() !== s) window.__ws.chart.setMarket({ symbol: s }); } catch (e) {} };
  function lado(p) { return el('span', 'lad ' + (p.side > 0 ? 'L' : 'S'), (p.side > 0 ? 'Long ' : 'Short ') + p.lev + 'x'); }
  var modo = function (p) { return p.marginMode === 'cross' ? 'Cruzado' : 'Aislado'; };
  var obj = function (p) { return p.tps ? p.tps[p.tpDone || 0] : p.tp; };

  // cerrar pide un segundo toque
  function bCerrar(id) { var b = bot('Cerrar', function () { if (!b.dataset.si) { b.dataset.si = 1; b.textContent = '¿Seguro?'; b.classList.add('si'); setTimeout(function () { delete b.dataset.si; b.textContent = 'Cerrar'; b.classList.remove('si'); }, 3000); return; } var e = T.cerrar(id); if (e) T.avisa(e); firma = ''; pinta(); }, 'b x'); return b; }
  function editor(p, k) {
    var d = el('div', 'edi'), err = el('div', 'err'); err.hidden = true; err.setAttribute('role', 'alert'); var mal = function (t) { err.textContent = t; err.hidden = false; }, fin = function () { ed = null; firma = ''; pinta(); };
    if (k === 'pa') { [25, 50, 75].forEach(function (r) { d.append(bot('Cerrar ' + r + ' %', function () { var e = T.parcial(p.id, r / 100); if (e) return mal(e); fin(); }, 'b')); }); }
    else {
      var c = function (t, v) { var l = el('label', '', t), i = el('input'); i.type = 'text'; i.inputMode = 'decimal'; i.value = v ? pr(v) : ''; i.placeholder = 'Sin poner'; l.append(i); d.append(l); l.i = i; return i; }, tp = c('Objetivo (TP)', obj(p)), sl = c('Stop (SL)', p.sl), t0 = tp.value, s0 = sl.value;
      var ok = bot('Guardar', function () { var a = lee(tp.value), b = lee(sl.value), m = {}, q = T.cuenta().positions.find(function (x) { return x.id === p.id; }); if (!q) return fin(); if (a !== a || b !== b) return mal('Escribe un precio válido, o deja el hueco vacío para quitarlo.'); if (sl.value !== s0) m.sl = b; if (tp.value !== t0) { if (q.tps) { m.tps = null; m.tp1 = null; } m.tp = a; } var e = Object.keys(m).length ? T.mod(p.id, m) : null; if (e) return mal(e); fin(); }, 'b ok');
      [tp, sl].forEach(function (i) { i.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') ok.click(); if (e.key === 'Escape') fin(); }; }); d.append(ok);
    }
    d.append(bot('Cancelar', fin, 'b'), err); return d;
  }
  function acciones(p) { var a = el('div', 'ac'), t = function (k) { ed = ed && ed.id === p.id && ed.k === k ? null : { id: p.id, k: k }; firma = ''; pinta(); }; a.append(bot('TP / SL', function () { t('ts'); }, 'b'), bot('Parcial', function () { t('pa'); }, 'b'), bCerrar(p.id)); return a; }

  function tablaPos(L) {
    filas = {};
    if (MOV) return L.map(function (p) {
      var c = el('div', 'tj'), a = el('div', 't1'), i = el('div'), g = el('div', 'big'), pl = el('span'), ro = el('small'), t = el('div', 't3'), f = filas[p.id] = { pl: pl, ro: ro };
      i.append(bot(nom(p.symbol), function () { ver(p.symbol); }, 'sim'), lado(p)); g.append(pl, ro); a.append(i, g);
      [['va', 'Tamaño (USDT)'], ['ma', 'Margen (USDT)'], ['li', 'Liquidación'], ['en', 'Entrada'], ['ac', 'Precio actual'], ['tp', 'Objetivo (TP)'], ['sl', 'Stop (SL)'], ['mo', 'Modo']].forEach(function (x) { var d = el('div'); d.append(el('small', '', x[1])); f[x[0]] = el('span'); d.append(f[x[0]]); t.append(d); });
      c.append(a, t, acciones(p)); if (ed && ed.id === p.id) c.append(editor(p, ed.k)); return c;
    });
    var tb = el('table'), h = el('tr'), b = el('tbody'), th = el('thead'); ['Moneda', 'Tamaño', 'Entrada', 'Precio actual', 'Liquidación', 'Margen (USDT)', 'P/L (ROE)', 'TP / SL', ''].forEach(function (x) { h.append(el('th', '', x)); }); th.append(h); tb.append(th, b);
    L.forEach(function (p) {
      var r = el('tr'), f = filas[p.id] = {}, td = function (k, s) { var d = el('td'), x = el(k === 'pl' ? 'b' : 'span'); d.append(x); if (k) f[k] = x; if (s) { f[s] = el('small'); d.append(f[s]); } r.append(d); return d; };
      var d = el('td'); d.append(bot(nom(p.symbol), function () { ver(p.symbol); }, 'sim'), lado(p), el('small', '', modo(p) + (p.bot === 'nq' ? ' · bot Nasdaq' : ''))); r.append(d);
      td('va', 'ca'); td('en'); td('ac'); td('li'); td('ma'); td('pl', 'ro'); td('tp', 'sl'); d = el('td'); d.append(acciones(p)); r.append(d); b.append(r);
      if (ed && ed.id === p.id) { var e = el('tr'), x = el('td'); x.colSpan = 9; x.append(editor(p, ed.k)); e.append(x); b.append(e); }
    }); return [tb];
  }
  function actualiza(L) {
    L.forEach(function (p) {
      var f = filas[p.id]; if (!f) return; var x = T.precio(p.symbol), u = T.pnl(p), m = T.margen(p), r = m ? u / m * 100 : 0, o = obj(p);
      pon(f.va, num(p.qty * (x || p.entry), 2) + (MOV ? '' : ' USDT')); pon(f.en, pr(p.entry)); pon(f.ac, pr(x)); pon(f.li, pr(p.liq)); pon(f.ma, num(m, 2));
      pon(f.pl, sg(u, 2) + ' USDT', col(u)); pon(f.ro, sg(r, 2) + ' %', col(u));
      if (f.mo) pon(f.mo, p.bot === 'nq' ? 'Bot Nasdaq' : modo(p)); if (f.ca) pon(f.ca, can(p.qty)); if (f.tp) { pon(f.tp, (MOV ? '' : 'TP ') + pr(o) + (p.tps ? ' (' + ((p.tpDone || 0) + 1) + ' de 4)' : '')); pon(f.sl, (MOV ? '' : 'SL ') + pr(p.sl)); }
    });
  }
  function lista(cols, filasT) {
    var tb = el('table'), th = el('thead'), h = el('tr'), b = el('tbody'); if (MOV) tb.style.minWidth = '620px'; cols.forEach(function (x) { h.append(el('th', '', x)); }); th.append(h);
    filasT.forEach(function (f) { var r = el('tr'); f.forEach(function (x) { var d = el('td'); if (x && x.nodeType) d.append(x); else if (Array.isArray(x)) d.append(el('span', x[1], x[0])); else d.textContent = x; r.append(d); }); b.append(r); }); tb.append(th, b); return [tb];
  }
  var mon = function (o) { var s = el('span'); s.append(bot(nom(o.symbol), function () { ver(o.symbol); }, 'sim'), lado(o)); return s; };
  var hora = function (t) { return new Date(t).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  function pinta() {
    var c = T.cuenta(), P = c.positions, O = c.orders, H = c.history, hay = P.length + O.length > 0, oc = MOV && !hay && !C.abierto;
    var est = C.tab + !P.length; if (R.hidden !== oc || hubo !== est) { R.hidden = oc; hubo = est; mide(); } if (oc) return;
    pon(tabs.pos, MOV ? 'Abiertas ' + P.length : 'Posiciones (' + P.length + ')'); pon(tabs.ord, MOV ? 'Órdenes ' + O.length : 'Órdenes (' + O.length + ')'); pon(tabs.his, 'Historial'); Object.keys(tabs).forEach(function (k) { tabs[k].setAttribute('aria-selected', C.tab === k); });
    var u = 0, m = 0; P.forEach(function (p) { u += T.pnl(p); m += T.margen(p); });
    pon(total, P.length ? MOV ? sg(u, Math.abs(u) >= 100 ? 0 : 2) + ' $' : 'P/L abierto ' + sg(u, 2) + ' USDT (' + sg(m ? u / m * 100 : 0, 1) + ' %)' : MOV ? '' : 'Libre ' + num(T.libre(), 2) + ' USDT', 'tot ' + (P.length ? col(u) : 'm'));
    if (!C.abierto) return;
    var f = C.tab + '|' + (C.tab === 'pos' ? P.map(function (p) { return p.id; }).join() + '|' + (ed ? ed.id + ed.k : '') : C.tab === 'ord' ? O.map(function (o) { return o.id + o.price + o.sl + o.tp; }).join() : (H[0] || {}).id + H.length);
    if (f !== firma) {
      firma = f; var s = cuerpo.scrollTop, n, vac = function (t) { return [el('div', 'vac', t)]; };
      if (C.tab === 'pos') n = P.length ? tablaPos(P) : vac('No tienes operaciones abiertas. Cuando abras una, la verás aquí con su ROE en vivo.');
      else if (C.tab === 'ord') n = O.length ? lista(['Moneda', 'Precio', 'Tamaño (USDT)', 'Stop', 'Objetivo', ''], O.map(function (o) { return [mon(o), pr(o.price), num(o.qty * o.price, 2), pr(o.sl), pr(obj(o)), bot('Anular', function () { T.cancelar(o.id); firma = ''; pinta(); }, 'b x')]; })) : vac('No tienes órdenes esperando.');
      else n = H.length ? lista(['Moneda', 'Entrada', 'Salida', 'P/L (USDT)', 'ROE', 'Motivo', 'Cierre'], H.slice(0, 60).map(function (h) { var g = h.qty * h.entry / (h.lev || 1), r = g ? h.pnl / g * 100 : 0; return [mon(h), pr(h.entry), pr(h.exit), [sg(h.pnl, 2), col(h.pnl)], [sg(r, 2) + ' %', col(h.pnl)], h.reason, hora(h.closed)]; })) : vac('Todavía no has cerrado ninguna operación.');
      cuerpo.replaceChildren.apply(cuerpo, n); cuerpo.scrollTop = s;
    }
    if (C.tab === 'pos') actualiza(P);
  }
  function monta() {
    document.head.append(el('style', '', css)); R = el('section'); R.id = 'sro'; if (MOV) R.className = 'mv'; R.setAttribute('aria-label', 'Operaciones');
    var asa = el('div', 'asa'); asa.tabIndex = 0; asa.setAttribute('role', 'separator'); asa.setAttribute('aria-orientation', 'horizontal'); asa.setAttribute('aria-label', 'Cambiar el alto del cuadro'); arrastra(asa);
    cab = el('div', 'cab'); cab.setAttribute('role', 'tablist'); ['pos', 'ord', 'his'].forEach(function (k) { tabs[k] = bot('', function () { ed = null; C.tab = k; if (!C.abierto) return abre(true); graba(); cuerpo.scrollTop = 0; pinta(); }, 'tab'); tabs[k].setAttribute('role', 'tab'); cab.append(tabs[k]); });
    total = el('span', 'tot'); plg = bot('▾', function () { abre(!C.abierto); }, 'plg'); cab.append(total, plg); cuerpo = el('div', 'cpo'); R.append(asa, cab, cuerpo);
    ['touchstart', 'wheel', 'keydown', 'pointerdown'].forEach(function (e) { R.addEventListener(e, function (x) { x.stopPropagation(); }, { passive: true }); });
    document.getElementById('app').append(R); if (window.ResizeObserver) { var o = new ResizeObserver(mide); o.observe(principal()); var b = document.getElementById('srb'); if (b) o.observe(b); } addEventListener('resize', mide);
  }
  var it = setInterval(function () {
    if (!window.srTrade || !window.srTrade.libre || document.getElementById('oc-splash') || !principal() || (MOV && !document.getElementById('srb'))) return; clearInterval(it); T = window.srTrade;
    monta(); mide(); pinta(); setInterval(function () { if (!document.hidden) pinta(); }, 400); setInterval(mide, 2000);
  }, 250);
})();
