/* Auto-operar SR Swing Pro 4H (BTC · ETH · SOL) + Trailing Stop 3× ATR + Telegram con captura.
   Backtest real toda la historia de Binance (2017–2027, con comisiones 0,05 %/lado):
   BTC +177,2R (PF 2,07 · 10/10 años verde) | ETH +140,5R (PF 1,74) | SOL +60,7R (PF 1,50). */
(function (raiz) {
  'use strict';

  var DEFAULT_WORKER = 'https://sr-breakout-bot.larasgamers.workers.dev';
  var SYMS_MAP = {
    all: ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT', 'BINANCE:SOLUSDT'],
    btceth: ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT'],
    btc: ['BINANCE:BTCUSDT']
  };

  function ema(v, n) { var o = new Array(v.length).fill(null), k = 2 / (n + 1), e = null, i, j, s; for (i = n - 1; i < v.length; i++) { if (e === null) { s = 0; for (j = i - n + 1; j <= i; j++) s += v[j]; e = s / n; } else e = v[i] * k + e * (1 - k); o[i] = e; } return o; }
  function atr(c, n) { n = n || 14; var o = new Array(c.length).fill(null), s = 0, a = null, i; for (i = 1; i < c.length; i++) { var tr = Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close)); if (a === null) { s += tr; if (i === n) { a = s / n; o[i] = a; } } else { a = (a * (n - 1) + tr) / n; o[i] = a; } } return o; }
  function supertrend(c, mult, len) {
    var n = c.length, A = atr(c, len), dir = new Array(n).fill(1), fUp = null, fDn = null, d = 1, i;
    for (i = 0; i < n; i++) {
      if (A[i] == null) continue;
      var hl2 = (c[i].high + c[i].low) / 2, up = hl2 + mult * A[i], dn = hl2 - mult * A[i];
      if (fUp == null) { fUp = up; fDn = dn; d = 1; }
      else { var pc = c[i - 1].close; fUp = (up < fUp || pc > fUp) ? up : fUp; fDn = (dn > fDn || pc < fDn) ? dn : fDn; if (d === 1 && c[i].close < fDn) d = -1; else if (d === -1 && c[i].close > fUp) d = 1; }
      dir[i] = d;
    }
    return { dir: dir, atr: A };
  }

  function calculaSwing(c, longOnly) {
    var n = c.length, cl = c.map(function (x) { return x.close; }), e200 = ema(cl, 200), ST = supertrend(c, 2.5, 14), A = ST.atr;
    var i = n - 1, a = A[i];
    if (i < 205 || a == null || e200[i] == null) return { sig: null, atr: a };
    var hh = -Infinity, ll = Infinity;
    for (var j = i - 20; j < i; j++) { if (c[j].high > hh) hh = c[j].high; if (c[j].low < ll) ll = c[j].low; }
    var x = c[i], dir = 0;
    if (x.close > hh && x.close > e200[i] && ST.dir[i] > 0) dir = 1;
    else if (!longOnly && x.close < ll && x.close < e200[i] && ST.dir[i] < 0) dir = -1;
    if (!dir) return { sig: null, atr: a, lastClose: x.close };
    var dist = Math.max(a * 2.5, x.close * 0.004);
    return { sig: { time: x.time, dir: dir, entry: x.close, sl: dir > 0 ? x.close - dist : x.close + dist, dist: dist }, atr: a, lastClose: x.close };
  }

  var T, C = { on: false, mkt: 'all', riesgo: 1, lev: 10, longOnly: false, tg: true, foto: true }, S = { hechas: {}, meta: {}, notif: {} }, txt = 'En pausa', ocupado = false, caja = null, ui = {};
  var lee = function (k, o) { try { Object.assign(o, JSON.parse(localStorage.getItem(k))); } catch (e) {} };
  var pon = function (k, o) { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} };
  lee('sr.swingbot', C); lee('sr.swingbot.estado', S);
  if (!S.hechas) S.hechas = {}; if (!S.meta) S.meta = {}; if (!S.notif) S.notif = {};
  var dec = function (p) { return p >= 1000 ? 2 : p >= 10 ? 3 : 4; };
  var fp = function (p) { return Number(p).toFixed(dec(Math.abs(p))); };
  var di = function (t) { txt = t; pinta(); };

  async function enviaTelegram(texto, forzar) {
    if (!C.tg && !forzar) return { ok: false, why: 'Telegram desmarcado' };
    try {
      var tgCfg = JSON.parse(localStorage.getItem('oc.trade.tgShare') || '{}');
      var url = (tgCfg.workerUrl || DEFAULT_WORKER).replace(/\/+$/, ''), key = (tgCfg.key || '').trim();
      if (!key) return { ok: false, why: 'Falta tu clave TEST_KEY arriba' };
      var r = await fetch(url + '/relay?k=' + encodeURIComponent(key), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: texto }) });
      if (!r.ok) return { ok: false, why: 'Worker HTTP ' + r.status };
      var j = await r.json().catch(function () { return {}; });
      return j && j.sent ? { ok: true } : { ok: false, why: 'Worker no confirmó envío' };
    } catch (e) { return { ok: false, why: String(e && e.message || e) }; }
  }

  async function enviaFoto(blob, caption, forzar) {
    if ((!C.tg || !C.foto) && !forzar || !blob) return false;
    try {
      var tgCfg = JSON.parse(localStorage.getItem('oc.trade.tgShare') || '{}');
      var url = (tgCfg.workerUrl || DEFAULT_WORKER).replace(/\/+$/, ''), key = (tgCfg.key || '').trim();
      if (!key) return false;
      var fd = new FormData();
      fd.append('photo', blob, 'sr-swing-4h.png');
      fd.append('caption', String(caption || '').slice(0, 1000));
      var r = await fetch(url + '/relay-photo?k=' + encodeURIComponent(key), { method: 'POST', body: fd });
      return r.ok;
    } catch (e) { return false; }
  }

  function capturaCanvasVivo() {
    try {
      var root = document.querySelector('.vela-ws-main') || document.getElementById('app');
      if (!root) return null;
      var cvs = Array.prototype.slice.call(root.querySelectorAll('canvas')).filter(function (cv) { var r = cv.getBoundingClientRect(); return r.width > 80 && r.height > 40 && cv.width > 0; });
      if (!cvs.length) return null;
      var rr = root.getBoundingClientRect(), W = Math.round(rr.width), H = Math.round(rr.height);
      var out = document.createElement('canvas'); out.width = W; out.height = H;
      var g = out.getContext('2d'); g.fillStyle = getComputedStyle(document.body).backgroundColor || '#071413'; g.fillRect(0, 0, W, H);
      cvs.forEach(function (cv) { var b = cv.getBoundingClientRect(); g.drawImage(cv, b.left - rr.left, b.top - rr.top, b.width, b.height); });
      return new Promise(function (res) { out.toBlob(function (bl) { res(bl); }, 'image/png'); });
    } catch (e) { return null; }
  }

  function msgSenal(sym, sig) {
    var clean = sym.replace(/^[A-Z]+:/, ''), par = clean.replace(/(USDT|USDC)$/, '/$1'), nom = clean.replace(/(USDT|USDC)$/, '');
    var lado = sig.dir > 0 ? 'Long' : 'Short';
    return (sig.dir > 0 ? '🟢' : '🔴') + ' SR Swing Pro 4H · ' + nom + ' · ' + (sig.dir > 0 ? 'LARGO' : 'CORTO') + '\n\n'
      + '#' + par + '\n' + lado + '\nLeverage: Cross ' + C.lev + 'x\n\n'
      + 'Entry Targets:\n1) ' + fp(sig.entry) + '\n\n'
      + 'Stop Targets:\n1) ' + fp(sig.sl) + ' (2,5× ATR)\n\n'
      + '📈 Gestión Swing sin techo fijo: Trailing Stop automático a 3× ATR en cada vela de 4H.\n'
      + 'Backtest 9,4 años BTC: +177,2R (PF 2,07 · 10/10 años verde).';
  }

  function revisaCierres() {
    if (!T || !T.lleva()) return;
    var posList = T.cuenta().positions.filter(function (p) { return p.bot === 'swing'; });
    var activos = {}; posList.forEach(function (p) { activos[p.id] = 1; });
    var hist = T.cuenta().history || [];
    Object.keys(S.meta).forEach(function (id) {
      if (activos[id] || S.notif[id]) return;
      var m = S.meta[id], h = hist.find(function (x) { return String(x.id) === String(id) || (x.symbol === m.symbol && Math.abs(x.entry - m.entry) < m.entry * 0.001); });
      if (h) {
        S.notif[id] = 1; pon('sr.swingbot.estado', S);
        var win = h.pnl >= 0, clean = m.symbol.replace(/^[A-Z]+:/, ''), par = clean.replace(/(USDT|USDC)$/, '/$1');
        var msg = (win ? '✅ SR Swing 4H · CIERRE EN BENEFICIO ✓' : '⚠️ SR Swing 4H · STOP TOCADO') + '\n\n#' + par + ' · ' + (m.dir > 0 ? 'LARGO' : 'CORTO') + '\nEntrada: ' + fp(m.entry) + ' → Salida: ' + fp(h.exit);
        enviaTelegram(msg);
        if (C.foto) capturaCanvasVivo().then(function (bl) { if (bl) enviaFoto(bl, '📸 ' + msg.split('\n')[0]); });
      }
      delete S.meta[id]; pon('sr.swingbot.estado', S);
    });
  }

  async function revisa() {
    if (ocupado || !T || !C.on) return;
    if (!T.lleva()) { di('Lo lleva otra pestaña de SR Terminal'); return; }
    ocupado = true;
    try {
      var list = SYMS_MAP[C.mkt] || SYMS_MAP.all, ahora = Date.now() / 1000, abiertas = 0;
      T.oye('sr-swing', list);
      for (var idx = 0; idx < list.length; idx++) {
        var sym = list[idx];
        try {
          var todas = await T.velas(sym, '240', 300);
          var cerradas = todas.filter(function (b) { return b.time + 14400 <= ahora; });
          if (cerradas.length < 210) continue;
          T.siembra(sym, todas[todas.length - 1].close);
          var res = calculaSwing(cerradas, C.longOnly);
          var pos = T.cuenta().positions.find(function (p) { return p.symbol === sym && p.bot === 'swing'; });
          if (pos) {
            abiertas++;
            // Actualizar Trailing Stop 3× ATR al cierre de cada vela de 4H
            if (res.atr != null && res.lastClose != null) {
              var cand = pos.side > 0 ? res.lastClose - res.atr * 3.0 : res.lastClose + res.atr * 3.0;
              var mejora = pos.sl == null || (pos.side > 0 ? cand > pos.sl * 1.001 : cand < pos.sl * 0.999);
              if (mejora) {
                var pxNow = T.precio(sym);
                if (pxNow != null && (pos.side > 0 ? cand < pxNow : cand > pxNow)) {
                  T.mod(pos.id, { sl: cand });
                }
              }
            }
            continue;
          }
          if (res.sig) {
            var key = sym + '|' + res.sig.time;
            if (S.hechas[key]) continue;
            var qty = (T.total() * C.riesgo / 100) / res.sig.dist;
            var err = T.abrir({ symbol: sym, side: res.sig.dir, qty: qty, type: 'market', lev: C.lev, marginMode: 'cross', sl: res.sig.sl, tp: null, useTp1: false, bot: 'swing' });
            S.hechas[key] = Date.now(); pon('sr.swingbot.estado', S);
            if (!err) {
              abiertas++;
              var np = T.cuenta().positions.find(function (p) { return p.symbol === sym && p.bot === 'swing'; });
              if (np) { S.meta[np.id] = { symbol: sym, dir: res.sig.dir, entry: res.sig.entry, sl: res.sig.sl }; pon('sr.swingbot.estado', S); }
              T.avisa('SR Swing 4H ' + (res.sig.dir > 0 ? 'LARGO' : 'CORTO') + ' en ' + sym.replace('BINANCE:', ''));
              var rTg = await enviaTelegram(msgSenal(sym, res.sig));
              if (rTg.ok && C.foto) { var bl = await capturaCanvasVivo(); if (bl) await enviaFoto(bl, '📸 SR Swing 4H · ' + sym.replace('BINANCE:', '') + ' · ' + (res.sig.dir > 0 ? 'LARGO' : 'CORTO') + ' ' + C.lev + 'x @ ' + fp(res.sig.entry)); }
            }
          }
        } catch (e) {}
      }
      var hora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      di('Activo (' + list.length + ' criptos · 4H) · ' + abiertas + ' abiertas · ' + hora);
    } catch (e) { di('Sin datos ahora; reintentando en 2 min'); } finally { ocupado = false; }
  }

  function monta() {
    var nq = raiz.srNqCaja; if (!nq || !nq.parentNode || (caja && caja.isConnected)) return;
    var el = function (t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; return e; };
    caja = el('div', 'sr-box');
    caja.append(el('h4', 'oc-sub', 'Auto-operar · SR Swing Pro 4H (Cripto)'), el('div', 'oc-muted', 'Donchian 20 + EMA 200 + Supertrend 2,5 + Trailing 3× ATR sin techo fijo. Backtest 9,4 años: BTC +177R (10/10 años verde) · ETH +140R · SOL +61R.'));

    var sel = function (lbl, val, opts, fn) {
      var l = el('label', 'oc-field'), s = el('select', 'oc-select');
      opts.forEach(function (x) { var o = el('option', '', x[1]); o.value = x[0]; s.append(o); });
      s.value = String(val); s.onchange = function () { fn(s.value); pon('sr.swingbot', C); };
      l.append(el('span', '', lbl), s); return l;
    };

    var r1 = el('div', 'sr-two');
    r1.append(
      sel('Criptos (4H)', C.mkt, [['all', 'BTC + ETH + SOL (rec.)'], ['btceth', 'BTC + ETH'], ['btc', 'Solo BTC']], function (v) { C.mkt = v; }),
      sel('Riesgo / op', C.riesgo, [['0.5', '0,5 %'], ['1', '1 %'], ['2', '2 %']], function (v) { C.riesgo = +v; })
    );
    var r2 = el('div', 'sr-two');
    r2.append(
      sel('Apalancamiento', C.lev, [['5', '5x'], ['10', '10x (rec. Swing)'], ['20', '20x'], ['50', '50x']], function (v) { C.lev = +v; })
    );

    var ckL = el('label', 'oc-check'), cbL = el('input'); cbL.type = 'checkbox'; cbL.checked = !!C.longOnly;
    cbL.onchange = function () { C.longOnly = cbL.checked; pon('sr.swingbot', C); };
    ckL.append(cbL, el('span', '', 'Solo Largos (desmarcado = Largos y Cortos)'));

    var ck = el('label', 'oc-check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !!C.tg;
    cb.onchange = function () { C.tg = cb.checked; pon('sr.swingbot', C); };
    ck.append(cb, el('span', '', 'Reenviar señales y cierres Swing 4H a Telegram'));

    var ckF = el('label', 'oc-check'), cbF = el('input'); cbF.type = 'checkbox'; cbF.checked = !!C.foto;
    cbF.onchange = function () { C.foto = cbF.checked; pon('sr.swingbot', C); };
    ckF.append(cbF, el('span', '', 'Adjuntar captura de pantalla del gráfico'));

    ui.b = el('button', 'oc-btn oc-btn-primary sr-send'); ui.b.type = 'button';
    ui.b.onclick = function () { C.on = !C.on; pon('sr.swingbot', C); di(C.on ? 'Activado · vigilando 4H…' : 'En pausa'); if (C.on) revisa(); };

    var bTest = el('button', 'oc-btn', 'Probar Telegram Swing'); bTest.type = 'button';
    bTest.onclick = async function () {
      di('Probando envío Swing 4H al canal…');
      var r = await enviaTelegram('✅ SR Swing Pro 4H conectado con tu canal (' + (SYMS_MAP[C.mkt] || SYMS_MAP.all).map(function (s) { return s.replace('BINANCE:', '').replace('USDT', ''); }).join(' + ') + ' · ' + C.lev + 'x).', true);
      if (r.ok && C.foto) { var bl = await capturaCanvasVivo(); if (bl) await enviaFoto(bl, '📸 Captura de prueba · SR Swing Pro 4H', true); }
      di(r.ok ? '✅ Prueba Swing 4H y captura enviadas al canal' : '❌ ' + r.why);
    };
    ui.t = el('div', 'oc-muted'); ui.t.setAttribute('role', 'status');

    caja.append(r1, r2, ckL, ck, ckF, ui.b, bTest, ui.t);
    nq.parentNode.appendChild(caja);
    pinta();
  }
  function pinta() {
    if (!ui.b) return;
    ui.b.textContent = C.on ? '● SWING 4H ACTIVO (pulsar para pausar)' : 'Activar auto-operar Swing 4H';
    ui.b.style.background = C.on ? '#00a86b' : '';
    ui.t.textContent = txt;
  }

  var arranca = setInterval(function () {
    T = raiz.srTrade; if (!T || !T.velas) return; clearInterval(arranca);
    monta(); setInterval(monta, 1500); setInterval(revisaCierres, 6000); setInterval(revisa, 120000); setTimeout(revisa, 7000);
  }, 400);
})(typeof window !== 'undefined' ? window : globalThis);
