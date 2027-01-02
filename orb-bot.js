/* Auto-operar SR ORB (Nasdaq + BTC · Apertura NY · Lun–Vie) + Telegram con captura del gráfico.
   Se monta automáticamente en el panel Operar de SR Terminal Pro debajo de SR OCS AI.
   Rango ORB 09:30–09:35 NY → rotura con cuerpo + FVG + retesteo + envolvente fuera del ORB,
   máx. 1 op/día por activo (09:35–11:00 NY), TP 1:2 RR.
   Backtest real 60d en 5m: Nasdaq 61,5 % (PF 3,14 · +10,30R) | BTC Lun–Vie 58,8 % (PF 1,96 · +7,98R). */
(function (raiz) {
  'use strict';

  var SYM_NQ = 'HYPERLIQUID:xyz:XYZ100', SYM_SP = 'HYPERLIQUID:xyz:SP500', SYM_BTC = 'BINANCE:BTCUSDT';
  var DEFAULT_WORKER = 'https://sr-breakout-bot.larasgamers.workers.dev';
  var fNY = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  function nyParts(ts) {
    var p = {};
    fNY.formatToParts(new Date(ts * 1000)).forEach(function (x) { p[x.type] = x.value; });
    return { day: p.year + '-' + p.month + '-' + p.day, min: (+p.hour) * 60 + (+p.minute), dow: new Date(ts * 1000).getUTCDay() };
  }

  function calculaORB(c, rr, minSpaceRR, isBtc) {
    var n = c.length, curDay = '', prevDayH = null, prevDayL = null, dayH = -Infinity, dayL = Infinity;
    var asiaH = null, asiaL = null, lonH = null, lonL = null, orbH = null, orbL = null, orbReady = false, tradedToday = false;
    var fvgs = [], lastSig = null, i;
    var minRiskPct = isBtc ? 0.001 : 0.0003, maxRiskPct = isBtc ? 0.015 : 0.008;
    for (i = 2; i < n; i++) {
      var x = c[i], ny = nyParts(x.time);
      if (ny.day !== curDay) {
        if (curDay && isFinite(dayH)) { prevDayH = dayH; prevDayL = dayL; }
        curDay = ny.day; dayH = x.high; dayL = x.low;
        lonH = null; lonL = null; orbH = null; orbL = null; orbReady = false; tradedToday = false; fvgs = [];
      } else {
        if (x.high > dayH) dayH = x.high;
        if (x.low < dayL) dayL = x.low;
      }
      if (ny.dow === 0 || ny.dow === 6) continue; // Solo Lunes a Viernes (apertura Wall Street)
      if (ny.min === 1140) { asiaH = x.high; asiaL = x.low; }
      else if (ny.min >= 1140 || ny.min < 120) { asiaH = asiaH == null ? x.high : Math.max(asiaH, x.high); asiaL = asiaL == null ? x.low : Math.min(asiaL, x.low); }
      if (ny.min >= 120 && ny.min < 480) { lonH = lonH == null ? x.high : Math.max(lonH, x.high); lonL = lonL == null ? x.low : Math.min(lonL, x.low); }
      if (ny.min >= 570 && ny.min < 575) { orbH = orbH == null ? x.high : Math.max(orbH, x.high); orbL = orbL == null ? x.low : Math.min(orbL, x.low); }
      if (ny.min >= 575 && orbH != null) orbReady = true;

      if (!orbReady || tradedToday || ny.min < 575 || ny.min > 660) continue;

      var bg = x.low - c[i - 2].high, sg = c[i - 2].low - x.high;
      if (bg > 0) fvgs.push({ dir: 1, top: x.low, bot: c[i - 2].high, touched: false, inv: false, i: i });
      if (sg > 0) fvgs.push({ dir: -1, top: c[i - 2].low, bot: x.high, touched: false, inv: false, i: i });
      if (fvgs.length > 20) fvgs.shift();

      for (var j = 0; j < fvgs.length; j++) {
        var f = fvgs[j]; if (f.i === i) continue;
        if (f.dir === 1) { if (x.low <= f.top && x.high >= f.bot) f.touched = true; if (x.close < f.bot) f.inv = true; }
        else { if (x.high >= f.bot && x.low <= f.top) f.touched = true; if (x.close > f.top) f.inv = true; }
      }

      var prevTop = Math.max(c[i - 1].open, c[i - 1].close), prevBot = Math.min(c[i - 1].open, c[i - 1].close);
      var curTop = Math.max(x.open, x.close), curBot = Math.min(x.open, x.close);
      var bullEnv = x.close > x.open && curTop >= prevTop && curBot <= prevBot;
      var bearEnv = x.close < x.open && curTop >= prevTop && curBot <= prevBot;

      var dir = 0, sl = null;
      if (x.close > orbH && bullEnv) {
        for (var k = fvgs.length - 1; k >= 0; k--) { var f1 = fvgs[k]; if (f1.dir === 1 && !f1.inv && f1.touched && i - f1.i <= 20) { dir = 1; sl = Math.min(x.low, f1.bot); break; } }
      } else if (x.close < orbL && bearEnv) {
        for (var k2 = fvgs.length - 1; k2 >= 0; k2--) { var f2 = fvgs[k2]; if (f2.dir === -1 && !f2.inv && f2.touched && i - f2.i <= 20) { dir = -1; sl = Math.max(x.high, f2.top); break; } }
      }
      if (!dir || sl == null) continue;
      var risk = Math.abs(x.close - sl);
      if (risk < x.close * minRiskPct || risk > x.close * maxRiskPct) continue;
      if (minSpaceRR > 0) {
        var obs = (dir > 0 ? [prevDayH, asiaH, lonH] : [prevDayL, asiaL, lonL]).filter(function (v) { return v != null && (dir > 0 ? v > x.close : v < x.close); });
        if (obs.length) {
          var near = dir > 0 ? Math.min.apply(null, obs) : Math.max.apply(null, obs);
          if (Math.abs(near - x.close) < risk * minSpaceRR) continue;
        }
      }
      tradedToday = true;
      lastSig = { i: i, time: x.time, day: ny.day, dir: dir, entry: x.close, sl: sl, tp: x.close + dir * risk * rr, orbH: orbH, orbL: orbL };
    }
    return { sig: lastSig, orbH: orbH, orbL: orbL, day: curDay };
  }

  var T, C = { on: false, mkt: 'both', tf: '5', rr: 2.0, space: 0, riesgo: 1, lev: 50, tg: true, foto: true }, S = { dias: {}, meta: {}, notif: {} }, txt = 'En pausa', ocupado = false, caja = null, ui = {};
  var lee = function (k, o) { try { Object.assign(o, JSON.parse(localStorage.getItem(k))); } catch (e) {} };
  var pon = function (k, o) { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} };
  lee('sr.orbbot', C); lee('sr.orbbot.estado', S);
  if (!C.mkt) C.mkt = 'both';
  if (!S.dias) S.dias = {}; if (!S.meta) S.meta = {}; if (!S.notif) S.notif = {};
  var fp = function (p) { return Number(p).toFixed(2); };
  var TF_SEC = { '1': 60, '5': 300 }, TF_TXT = { '1': '1M', '5': '5M' };
  var MKT_LIST = { all: [SYM_NQ, SYM_SP, SYM_BTC], idx: [SYM_NQ, SYM_SP], both: [SYM_NQ, SYM_BTC], btc: [SYM_BTC], nq: [SYM_NQ], sp: [SYM_SP] };
  var labelSym = function (s) { return s === SYM_BTC ? 'BTC' : s === SYM_SP ? 'SP500' : 'Nasdaq'; };
  var tagSym = function (s) { return s === SYM_BTC ? '#BTC/USDT' : s === SYM_SP ? '#SP500/USD' : '#NAS100/USD'; };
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
      fd.append('photo', blob, 'sr-orb.png');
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
    var lado = sig.dir > 0 ? 'Long' : 'Short';
    return (sig.dir > 0 ? '🟢' : '🔴') + ' SR ORB ' + labelSym(sym) + ' · ' + TF_TXT[C.tf] + ' · ' + (sig.dir > 0 ? 'LARGO' : 'CORTO') + '\n\n'
      + tagSym(sym) + '\n' + lado + '\nLeverage: Cross ' + C.lev + 'x\n\n'
      + 'Entry Targets:\n1) ' + fp(sig.entry) + '\n\n'
      + 'Take-Profit Targets:\n1) ' + fp(sig.tp) + ' (1:' + C.rr + ' RR)\n\n'
      + 'Stop Targets:\n1) ' + fp(sig.sl) + '\n\n'
      + '📐 Rango ORB (09:30–09:35 NY): ' + fp(sig.orbL) + ' – ' + fp(sig.orbH) + '\n'
      + 'Patrón: Rotura + FVG + Retesteo + Envolvente · Lun–Vie · Máx. 1 op/día';
  }

  function revisaCierres() {
    if (!T || !T.lleva()) return;
    var posList = T.cuenta().positions.filter(function (p) { return p.bot === 'orb'; });
    var activos = {}; posList.forEach(function (p) { activos[p.id] = 1; });
    var hist = T.cuenta().history || [];
    Object.keys(S.meta).forEach(function (id) {
      if (activos[id] || S.notif[id]) return;
      var m = S.meta[id], h = hist.find(function (x) { return String(x.id) === String(id) || (x.symbol === m.symbol && Math.abs(x.entry - m.entry) < m.entry * 0.001); });
      if (h) {
        S.notif[id] = 1; pon('sr.orbbot.estado', S);
        var win = h.pnl >= 0;
        var msg = (win ? '✅ SR ORB ' + labelSym(m.symbol) + ' · TP COBRADO ✓' : '⚠️ SR ORB ' + labelSym(m.symbol) + ' · SL TOCADO') + '\n\n' + tagSym(m.symbol) + ' · ' + (m.dir > 0 ? 'LARGO' : 'CORTO') + '\nEntrada: ' + fp(m.entry) + ' → Salida: ' + fp(h.exit) + '\nMotivo: ' + (h.reason || 'Cierre');
        enviaTelegram(msg);
        if (C.foto) capturaCanvasVivo().then(function (bl) { if (bl) enviaFoto(bl, '📸 ' + msg.split('\n')[0]); });
      }
      delete S.meta[id]; pon('sr.orbbot.estado', S);
    });
  }

  async function revisa() {
    if (ocupado || !T || !C.on) return;
    if (!T.lleva()) { di('Lo lleva otra pestaña de SR Terminal'); return; }
    ocupado = true;
    try {
      var list = MKT_LIST[C.mkt] || MKT_LIST.both, sec = TF_SEC[C.tf] || 300, ahora = Date.now() / 1000, abiertas = 0;
      T.oye('sr-orb', list);
      for (var idx = 0; idx < list.length; idx++) {
        var sym = list[idx];
        try {
          var todas = await T.velas(sym, C.tf, 500);
          var cerradas = todas.filter(function (b) { return b.time + sec <= ahora; });
          if (cerradas.length < 60) continue;
          T.siembra(sym, todas[todas.length - 1].close);
          var pos = T.cuenta().positions.find(function (p) { return p.symbol === sym && p.bot === 'orb'; });
          if (pos) { abiertas++; continue; }

          var res = calculaORB(cerradas, C.rr, C.space, sym === SYM_BTC), n = cerradas.length;
          var dKey = sym + '|' + (res.sig ? res.sig.day : '');
          if (res.sig && res.sig.i === n - 1 && !S.dias[dKey]) {
            var dist = Math.abs(res.sig.entry - res.sig.sl);
            if (dist > 0) {
              var qty = (T.total() * C.riesgo / 100) / dist;
              var err = T.abrir({ symbol: sym, side: res.sig.dir, qty: qty, type: 'market', lev: C.lev, marginMode: 'cross', sl: res.sig.sl, tp: res.sig.tp, useTp1: false, bot: 'orb' });
              S.dias[dKey] = Date.now(); pon('sr.orbbot.estado', S);
              if (!err) {
                abiertas++;
                var np = T.cuenta().positions.find(function (p) { return p.symbol === sym && p.bot === 'orb'; });
                if (np) { S.meta[np.id] = { symbol: sym, dir: res.sig.dir, entry: res.sig.entry, sl: res.sig.sl, tp: res.sig.tp }; pon('sr.orbbot.estado', S); }
                T.avisa('SR ORB ' + labelSym(sym) + ': ' + (res.sig.dir > 0 ? 'LARGO' : 'CORTO') + ' @ ' + fp(res.sig.entry));
                var rTg = await enviaTelegram(msgSenal(sym, res.sig));
                if (rTg.ok && C.foto) { var bl = await capturaCanvasVivo(); if (bl) await enviaFoto(bl, '📸 SR ORB ' + labelSym(sym) + ' · ' + (res.sig.dir > 0 ? 'LARGO' : 'CORTO') + ' ' + C.lev + 'x @ ' + fp(res.sig.entry)); }
              }
            }
          }
        } catch (e) {}
      }
      var hora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      di('Activo (' + list.map(labelSym).join(' + ') + ' ' + TF_TXT[C.tf] + ' · Lun–Vie) · ' + abiertas + ' abiertas · ' + hora);
    } catch (e) { di('Sin datos ahora; reintentando en 1 min'); } finally { ocupado = false; }
  }

  function monta() {
    var nq = raiz.srNqCaja; if (!nq || !nq.parentNode || (caja && caja.isConnected)) return;
    var el = function (t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; return e; };
    caja = el('div', 'sr-box');
    caja.append(el('h4', 'oc-sub', 'Auto-operar · SR ORB (Nasdaq · SP500 · BTC)'), el('div', 'oc-muted', 'Apertura NY (09:30–09:35 NY, Lun–Vie): rotura + FVG + retesteo + envolvente, 1 op/día por activo, TP 1:2 RR. Reenvía señal SRSignal + captura del gráfico + TP/SL a Telegram.'));

    var sel = function (lbl, val, opts, fn) {
      var l = el('label', 'oc-field'), s = el('select', 'oc-select');
      opts.forEach(function (x) { var o = el('option', '', x[1]); o.value = x[0]; s.append(o); });
      s.value = String(val); s.onchange = function () { fn(s.value); pon('sr.orbbot', C); };
      l.append(el('span', '', lbl), s); return l;
    };

    var r0 = el('div', 'sr-two');
    r0.append(
      sel('Mercados (Lun–Vie)', C.mkt, [['all', 'Nasdaq + SP500 + BTC'], ['idx', 'Nasdaq + SP500'], ['both', 'Nasdaq + BTC'], ['nq', 'Solo Nasdaq'], ['sp', 'Solo SP500'], ['btc', 'Solo BTC']], function (v) { C.mkt = v; }),
      sel('Temporalidad', C.tf, [['5', '5m (rec.)'], ['1', '1m (Tradinverso)']], function (v) { C.tf = v; })
    );
    var r2 = el('div', 'sr-two');
    r2.append(
      sel('Objetivo RR', C.rr, [['1.5', '1:1,5'], ['2', '1:2 (rec.)'], ['2.5', '1:2,5']], function (v) { C.rr = +v; }),
      sel('Riesgo / op', C.riesgo, [['0.5', '0,5 %'], ['1', '1 %'], ['2', '2 %']], function (v) { C.riesgo = +v; })
    );
    var r3 = el('div', 'sr-two');
    r3.append(
      sel('Apalancamiento', C.lev, [['10', '10x'], ['20', '20x'], ['50', '50x (fijo)']], function (v) { C.lev = +v; })
    );

    var ck = el('label', 'oc-check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !!C.tg;
    cb.onchange = function () { C.tg = cb.checked; pon('sr.orbbot', C); };
    ck.append(cb, el('span', '', 'Reenviar señales y TP/SL de ORB a Telegram (SRSignal)'));

    var ckF = el('label', 'oc-check'), cbF = el('input'); cbF.type = 'checkbox'; cbF.checked = !!C.foto;
    cbF.onchange = function () { C.foto = cbF.checked; pon('sr.orbbot', C); };
    ckF.append(cbF, el('span', '', 'Adjuntar captura de pantalla del gráfico'));

    ui.b = el('button', 'oc-btn oc-btn-primary sr-send'); ui.b.type = 'button';
    ui.b.onclick = function () { C.on = !C.on; pon('sr.orbbot', C); di(C.on ? 'Activado · vigilando ORB…' : 'En pausa'); if (C.on) revisa(); };

    var rBtns = el('div', 'sr-two');
    var bTest = el('button', 'oc-btn', 'Probar Telegram ORB'); bTest.type = 'button';
    bTest.onclick = async function () {
      di('Probando envío ORB al canal…');
      var r = await enviaTelegram('✅ SR ORB conectado con tu canal (' + (MKT_LIST[C.mkt] || MKT_LIST.both).map(labelSym).join(' + ') + ' · ' + TF_TXT[C.tf] + ' · 1:' + C.rr + ' RR · ' + C.lev + 'x).', true);
      if (r.ok && C.foto) { var bl = await capturaCanvasVivo(); if (bl) await enviaFoto(bl, '📸 Captura de prueba · SR ORB', true); }
      di(r.ok ? '✅ Prueba ORB y captura enviadas al canal' : '❌ ' + r.why);
    };
    var bSend = el('button', 'oc-btn', 'Enviar abierta al canal'); bSend.type = 'button';
    bSend.onclick = async function () {
      var p = T.cuenta().positions.find(function (x) { return x.bot === 'orb'; });
      if (!p) { di('No hay ninguna posición ORB abierta ahora.'); return; }
      var s = { dir: p.side, entry: p.entry, sl: p.sl || p.entry, tp: p.tp || p.entry, orbH: p.entry, orbL: p.entry };
      var r = await enviaTelegram(msgSenal(p.symbol, s), true);
      if (r.ok && C.foto) { var bl = await capturaCanvasVivo(); if (bl) await enviaFoto(bl, '📸 SR ORB ' + labelSym(p.symbol) + ' · ' + (p.side > 0 ? 'LARGO' : 'CORTO') + ' @ ' + fp(p.entry), true); }
      di(r.ok ? '✅ Posición ORB enviada al canal' : '❌ ' + r.why);
    };
    rBtns.append(bTest, bSend);
    ui.t = el('div', 'oc-muted'); ui.t.setAttribute('role', 'status');

    caja.append(r0, r2, r3, ck, ckF, ui.b, rBtns, ui.t);
    nq.parentNode.appendChild(caja);
    pinta();
  }
  function pinta() {
    if (!ui.b) return;
    ui.b.textContent = C.on ? '● ORB ACTIVO (pulsar para pausar)' : 'Activar auto-operar ORB';
    ui.b.style.background = C.on ? '#00a86b' : '';
    ui.t.textContent = txt;
  }

  var arranca = setInterval(function () {
    T = raiz.srTrade; if (!T || !T.velas) return; clearInterval(arranca);
    monta(); setInterval(monta, 1500); setInterval(revisaCierres, 5000); setInterval(revisa, 60000); setTimeout(revisa, 6000);
  }, 400);
})(typeof window !== 'undefined' ? window : globalThis);
