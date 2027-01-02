/* Auto-operar SR OCS AI (Español) + Reenvío a Telegram (formato SRSignal / Cornix).
   Se monta automáticamente en el panel Operar de SR Terminal Pro debajo de Nasdaq 1H.
   Opera con dinero simulado (window.srTrade) y reenvía al canal de Telegram usando
   el mismo relay/TEST_KEY ya configurado en SR Terminal Pro (oc.trade.tgShare). */
(function (raiz) {
  'use strict';

  function ema(v, n) { var o = new Array(v.length).fill(null), k = 2 / (n + 1), e = null, i, j, s; for (i = n - 1; i < v.length; i++) { if (e === null) { s = 0; for (j = i - n + 1; j <= i; j++) s += v[j]; e = s / n; } else e = v[i] * k + e * (1 - k); o[i] = e; } return o; }
  function emaN(v, n) { var o = new Array(v.length).fill(null), k = 2 / (n + 1), e = null, cnt = 0, s = 0, i; for (i = 0; i < v.length; i++) { var x = v[i]; if (x == null) continue; if (e === null) { s += x; cnt++; if (cnt === n) { e = s / n; o[i] = e; } } else { e = x * k + e * (1 - k); o[i] = e; } } return o; }
  function sma(v, n) { var o = new Array(v.length).fill(null), s = 0, i; for (i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
  function wma(v, n) { var o = new Array(v.length).fill(null), den = n * (n + 1) / 2, i, j; for (i = n - 1; i < v.length; i++) { var s = 0, ok = true; for (j = 0; j < n; j++) { var x = v[i - j]; if (x == null) { ok = false; break; } s += x * (n - j); } if (ok) o[i] = s / den; } return o; }
  function hma(v, n) { var h = Math.max(1, Math.round(n / 2)), sq = Math.max(1, Math.round(Math.sqrt(n))), w1 = wma(v, h), w2 = wma(v, n), d = v.map(function (_, i) { return w1[i] != null && w2[i] != null ? 2 * w1[i] - w2[i] : null; }); return wma(d, sq); }
  function rsi(v, n) { n = n || 14; var o = new Array(v.length).fill(null), g = 0, l = 0, i; for (i = 1; i < v.length; i++) { var d = v[i] - v[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= n) { g += u; l += w; if (i === n) { g /= n; l /= n; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } } return o; }
  function atr(c, n) { n = n || 14; var o = new Array(c.length).fill(null), s = 0, a = null, i; for (i = 1; i < c.length; i++) { var tr = Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close)); if (a === null) { s += tr; if (i === n) { a = s / n; o[i] = a; } } else { a = (a * (n - 1) + tr) / n; o[i] = a; } } return o; }
  function macd(cl) { var a = ema(cl, 12), b = ema(cl, 26), m = cl.map(function (_, i) { return a[i] != null && b[i] != null ? a[i] - b[i] : null; }), s = emaN(m, 9); return { h: m.map(function (x, i) { return x != null && s[i] != null ? x - s[i] : null; }) }; }
  function vwapD(c) { var o = [], k = null, pv = 0, vv = 0, i; for (i = 0; i < c.length; i++) { var x = c[i], d = Math.floor(x.time / 86400); if (d !== k) { k = d; pv = 0; vv = 0; } var tp = (x.high + x.low + x.close) / 3; pv += tp * (x.volume || 0); vv += (x.volume || 0); o.push(vv > 0 ? pv / vv : tp); } return o; }
  function supertrend(c, mult, len) {
    var n = c.length, A = atr(c, len), dir = new Array(n).fill(1), fUp = null, fDn = null, d = 1, i;
    for (i = 0; i < n; i++) {
      if (A[i] == null) continue;
      var hl2 = (c[i].high + c[i].low) / 2, up = hl2 + mult * A[i], dn = hl2 - mult * A[i];
      if (fUp == null) { fUp = up; fDn = dn; d = 1; }
      else {
        var pc = c[i - 1].close;
        fUp = (up < fUp || pc > fUp) ? up : fUp;
        fDn = (dn > fDn || pc < fDn) ? dn : fDn;
        if (d === 1 && c[i].close < fDn) d = -1;
        else if (d === -1 && c[i].close > fUp) d = 1;
      }
      dir[i] = d;
    }
    return { dir: dir };
  }
  function dmi(c, n) {
    n = n || 14; var len = c.length, diP = new Array(len).fill(null), diM = new Array(len).fill(null), adx = new Array(len).fill(null), sTR = 0, sP = 0, sM = 0, sDX = 0, dxCnt = 0, aDX = null, i;
    for (i = 1; i < len; i++) {
      var tr = Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close));
      var up = c[i].high - c[i - 1].high, dn = c[i - 1].low - c[i].low, dmP = (up > dn && up > 0) ? up : 0, dmM = (dn > up && dn > 0) ? dn : 0;
      if (i <= n) { sTR += tr; sP += dmP; sM += dmM; if (i === n) { var p = sTR > 0 ? 100 * sP / sTR : 0, m = sTR > 0 ? 100 * sM / sTR : 0; diP[i] = p; diM[i] = m; sDX += (p + m) > 0 ? 100 * Math.abs(p - m) / (p + m) : 0; dxCnt++; } }
      else { sTR = sTR - sTR / n + tr; sP = sP - sP / n + dmP; sM = sM - sM / n + dmM; var p2 = sTR > 0 ? 100 * sP / sTR : 0, m2 = sTR > 0 ? 100 * sM / sTR : 0; diP[i] = p2; diM[i] = m2; var dx2 = (p2 + m2) > 0 ? 100 * Math.abs(p2 - m2) / (p2 + m2) : 0; if (aDX == null) { sDX += dx2; dxCnt++; if (dxCnt === n) { aDX = sDX / n; adx[i] = aDX; } } else { aDX = (aDX * (n - 1) + dx2) / n; adx[i] = aDX; } }
    }
    return { diP: diP, diM: diM, adx: adx };
  }

  function calculaOCS(c, sens) {
    var n = c.length, cl = c.map(function (x) { return x.close; }), A = atr(c, 14), eF = ema(cl, 9), eM = ema(cl, 21), eS = ema(cl, 50), hm = hma(cl, 16), R = rsi(cl, 14), M = macd(cl), DM = dmi(c, 14), ST = supertrend(c, 2.0, 14), VW = vwapD(c), vols = c.map(function (x) { return x.volume || 0; }), VS = sma(vols, 20), hasVol = vols.some(function (v) { return v > 0; });
    var raw = new Array(n).fill(0), cloudBull = new Array(n).fill(true), i, j;
    for (i = 0; i < n; i++) {
      if (A[i] == null || eS[i] == null || R[i] == null || M.h[i] == null) continue;
      var x = c[i], cb = ST.dir[i] > 0; cloudBull[i] = cb;
      var sTr = (eF[i] > eM[i] ? 10 : -10) + (eM[i] > eS[i] ? 10 : -10) + (hm[i] != null ? (x.close > hm[i] ? 5 : -5) : 0);
      var sMo = (R[i] > 52 ? 8 : R[i] < 48 ? -8 : 0) + (R[i - 1] != null && R[i] > R[i - 1] ? 4 : -4) + (M.h[i] > 0 ? 4 : -4) + (M.h[i - 1] != null && M.h[i] > M.h[i - 1] ? 4 : -4);
      var ad = DM.adx[i] || 0, dp = DM.diP[i] || 0, dm = DM.diM[i] || 0, sDm = ad >= 16 ? (dp > dm ? 15 : -15) : (dp > dm ? 6 : -6);
      var sSt = cb ? 15 : -15, volUp = !hasVol || (VS[i] != null && vols[i] >= VS[i] * 0.95), sVl = (x.close > VW[i] ? 6 : -6) + (volUp ? (x.close >= x.open ? 4 : -4) : 0);
      var hh = -Infinity, ll = Infinity; for (j = Math.max(0, i - 10); j < i; j++) { if (c[j].high > hh) hh = c[j].high; if (c[j].low < ll) ll = c[j].low; }
      var sSc = x.close > (hh + ll) / 2 ? 10 : -10, rg = Math.max(x.high - x.low, 1e-12), br = Math.abs(x.close - x.open) / rg, sCd = br >= 0.45 ? (x.close > x.open ? 5 : -5) : 0;
      raw[i] = sTr + sMo + sDm + sSt + sVl + sSc + sCd;
    }
    var score = ema(raw, 2), thPre = sens === 'high' ? 38 : sens === 'low' ? 58 : 48, thTrig = sens === 'high' ? 48 : sens === 'low' ? 68 : 58;
    var state = 0, dir = 0, trigPx = null, pendStart = 0, tr = null, lastExit = -100, tR = [0.75, 1.4, 2.1, 3.0, 4.0];
    for (i = 50; i < n; i++) {
      var x2 = c[i], a = A[i], sc = score[i] || 0, sc1 = score[i - 1] || 0; if (a == null) continue;
      if (state === 2 && tr && i > tr.i) {
        if (tr.dir > 0 ? x2.low <= tr.sl : x2.high >= tr.sl) { tr = null; state = 0; dir = 0; lastExit = i; }
        else {
          for (var k = tr.hits; k < 5; k++) { if (tr.dir > 0 ? x2.high >= tr.tp[k] : x2.low <= tr.tp[k]) { tr.hits = k + 1; if (k === 0) tr.sl = tr.entry; } else break; }
          if (tr.hits >= 5) { tr = null; state = 0; dir = 0; lastExit = i; }
          else if (tr.hits >= 2) { var cand = tr.dir > 0 ? x2.close - a * 1.5 : x2.close + a * 1.5; tr.sl = tr.dir > 0 ? Math.max(tr.sl, cand) : Math.min(tr.sl, cand); }
        }
      }
      if (state === 1) {
        var exp = (i - pendStart) > 6, inv = (dir > 0 && sc < 10) || (dir < 0 && sc > -10);
        var hit = (dir > 0 && x2.close >= trigPx && sc >= thPre) || (dir < 0 && x2.close <= trigPx && sc <= -thPre);
        if (hit) {
          var dist = Math.max(a * 1.6, x2.close * 0.0005), sl0 = dir > 0 ? x2.close - dist : x2.close + dist;
          tr = { i: i, time: x2.time, dir: dir, entry: x2.close, sl0: sl0, sl: sl0, tp: tR.map(function (r) { return x2.close + dir * r * dist; }), hits: 0, score: sc };
          state = 2;
        } else if (exp || inv) { state = 0; dir = 0; trigPx = null; }
      }
      if (state === 0 && (i - lastExit) >= 3) {
        var wL = sc >= thPre && sc1 < thPre && cloudBull[i], wS = sc <= -thPre && sc1 > -thPre && !cloudBull[i];
        if (wL || wS) {
          dir = wL ? 1 : -1; trigPx = wL ? x2.high + a * 0.15 : x2.low - a * 0.15; pendStart = i;
          var rg2 = Math.max(x2.high - x2.low, 1e-12), br2 = Math.abs(x2.close - x2.open) / rg2;
          if ((wL && sc >= thTrig && x2.close > x2.open && br2 >= 0.5) || (wS && sc <= -thTrig && x2.close < x2.open && br2 >= 0.5)) {
            var dist2 = Math.max(a * 1.6, x2.close * 0.0005), sl2 = dir > 0 ? x2.close - dist2 : x2.close + dist2;
            tr = { i: i, time: x2.time, dir: dir, entry: x2.close, sl0: sl2, sl: sl2, tp: tR.map(function (r) { return x2.close + dir * r * dist2; }), hits: 0, score: sc };
            state = 2;
          } else state = 1;
        }
      }
    }
    return { state: state, open: tr, score: score[n - 1] || 0 };
  }

  var T, C = { on: false, mkt: 'btc', tf: '60', sens: 'med', riesgo: 1, lev: 50, levSet50: true, tg: true, foto: true }, S = { hechas: {}, meta: {}, tpNotif: {} }, txt = 'En pausa', ocupado = false, caja = null, ui = {};
  var lee = function (k, o) { try { Object.assign(o, JSON.parse(localStorage.getItem(k))); } catch (e) {} };
  var pon = function (k, o) { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} };
  lee('sr.ocsbot', C); lee('sr.ocsbot.estado', S);
  if (!C.levSet50) { C.lev = 50; C.levSet50 = true; pon('sr.ocsbot', C); }
  if (C.foto === undefined) { C.foto = true; pon('sr.ocsbot', C); }
  if (!S.meta) S.meta = {}; if (!S.tpNotif) S.tpNotif = {};
  var dec = function (p) { return p >= 1000 ? 2 : p >= 10 ? 3 : p >= 1 ? 4 : 5; };
  var fp = function (p) { return Number(p).toFixed(dec(Math.abs(p))); };
  var SYMS_MAP = { btc: ['BINANCE:BTCUSDT'], btceth: ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT'], top5: ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT', 'BINANCE:SOLUSDT', 'BINANCE:BNBUSDT', 'BINANCE:XRPUSDT'] };
  var TF_SEC = { '5': 300, '15': 900, '60': 3600 };
  var TF_TXT = { '5': '5M', '15': '15M', '60': '1H' };
  var di = function (t) { txt = t; pinta(); };

  var DEFAULT_WORKER = 'https://sr-breakout-bot.larasgamers.workers.dev';
  async function enviaTelegram(texto, forzar) {
    if (!C.tg && !forzar) return { ok: false, why: 'Telegram desmarcado en OCS AI' };
    try {
      var tgCfg = JSON.parse(localStorage.getItem('oc.trade.tgShare') || '{}');
      var url = (tgCfg.workerUrl || DEFAULT_WORKER).replace(/\/+$/, ''), key = (tgCfg.key || '').trim();
      if (!key) return { ok: false, why: 'Falta tu clave TEST_KEY arriba (en Compartir en Telegram)' };
      var r = await fetch(url + '/relay?k=' + encodeURIComponent(key), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: texto }) });
      if (!r.ok) return { ok: false, why: 'Worker HTTP ' + r.status };
      var j = await r.json().catch(function () { return {}; });
      return j && j.sent ? { ok: true } : { ok: false, why: 'El Worker no confirmó envío (revisa TEST_KEY / TG_TOKEN)' };
    } catch (e) { return { ok: false, why: 'Error de red: ' + (e && e.message || e) }; }
  }

  async function enviaFotoTelegram(blob, caption, forzar) {
    if ((!C.tg || !C.foto) && !forzar) return { ok: false };
    if (!blob) return { ok: false, why: 'Sin imagen' };
    try {
      var tgCfg = JSON.parse(localStorage.getItem('oc.trade.tgShare') || '{}');
      var url = (tgCfg.workerUrl || DEFAULT_WORKER).replace(/\/+$/, ''), key = (tgCfg.key || '').trim();
      if (!key) return { ok: false, why: 'Falta TEST_KEY' };
      var fd = new FormData();
      fd.append('photo', blob, 'sr-ocs-signal.png');
      fd.append('caption', String(caption || '').slice(0, 1000));
      var r = await fetch(url + '/relay-photo?k=' + encodeURIComponent(key), { method: 'POST', body: fd });
      if (!r.ok) return { ok: false, why: 'Worker photo HTTP ' + r.status };
      var j = await r.json().catch(function () { return {}; });
      return j && j.sent ? { ok: true } : { ok: false, why: 'No se pudo enviar la captura' };
    } catch (e) { return { ok: false, why: String(e && e.message || e) }; }
  }

  function capturaCanvasVivo() {
    try {
      var root = document.querySelector('.vela-ws-main') || document.getElementById('app');
      if (!root) return null;
      var canvases = Array.prototype.slice.call(root.querySelectorAll('canvas')).filter(function (cv) {
        var r = cv.getBoundingClientRect();
        return r.width > 80 && r.height > 40 && cv.width > 0 && cv.height > 0;
      });
      if (!canvases.length) return null;
      var rr = root.getBoundingClientRect(), W = Math.round(rr.width), H = Math.round(rr.height);
      if (W < 100 || H < 100) return null;
      var out = document.createElement('canvas');
      out.width = W; out.height = H;
      var g = out.getContext('2d');
      g.fillStyle = getComputedStyle(document.body).backgroundColor || '#071413';
      g.fillRect(0, 0, W, H);
      canvases.forEach(function (cv) {
        var b = cv.getBoundingClientRect();
        g.drawImage(cv, b.left - rr.left, b.top - rr.top, b.width, b.height);
      });
      return new Promise(function (res) { out.toBlob(function (bl) { res(bl); }, 'image/png'); });
    } catch (e) { return null; }
  }

  function dibujaTarjetaGrafico(sym, sig, velas) {
    try {
      var list = (velas || []).slice(-90);
      if (list.length < 10) return null;
      var W = 1200, H = 680, cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      var g = cv.getContext('2d');
      g.fillStyle = '#071413'; g.fillRect(0, 0, W, H);
      var padL = 28, padR = 175, padT = 66, padB = 34, cw = W - padL - padR, ch = H - padT - padB;
      var lo = Infinity, hi = -Infinity;
      list.forEach(function (k) { if (k.low < lo) lo = k.low; if (k.high > hi) hi = k.high; });
      if (sig) {
        [sig.entry, sig.sl0].concat(sig.tp || []).forEach(function (v) {
          if (v != null && isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
        });
      }
      var mg = (hi - lo) * 0.08 || 1; lo -= mg; hi += mg;
      var Y = function (p) { return padT + (hi - p) / (hi - lo) * ch; };
      var bw = cw / list.length, X = function (i) { return padL + i * bw + bw * 0.5; };
      g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
      for (var r = 0; r <= 4; r++) { var yy = padT + ch * r / 4; g.beginPath(); g.moveTo(padL, yy); g.lineTo(W - padR, yy); g.stroke(); }
      list.forEach(function (k, i) {
        var up = k.close >= k.open, col = up ? '#1fc69b' : '#f04f5d';
        g.strokeStyle = g.fillStyle = col; g.lineWidth = Math.max(1, bw * 0.14);
        g.beginPath(); g.moveTo(X(i), Y(k.high)); g.lineTo(X(i), Y(k.low)); g.stroke();
        var t = Y(Math.max(k.open, k.close)), b = Y(Math.min(k.open, k.close));
        g.fillRect(X(i) - bw * 0.32, t, Math.max(2, bw * 0.64), Math.max(2, b - t));
      });
      var clean = String(sym || '').replace(/^[A-Z]+:/, '');
      g.font = '700 24px Montserrat, Inter, sans-serif'; g.fillStyle = '#ffffff';
      g.fillText('SR OCS AI · ' + clean + ' · ' + TF_TXT[C.tf] + (sig ? (sig.dir > 0 ? ' · LARGO ' : ' · CORTO ') + C.lev + 'x' : ''), padL, 40);
      if (sig) {
        var hline = function (px, col, txt, dash) {
          if (px == null || !isFinite(px)) return;
          var y = Y(px);
          g.save(); g.strokeStyle = col; g.lineWidth = 2; g.setLineDash(dash || []);
          g.beginPath(); g.moveTo(padL, y); g.lineTo(W - padR, y); g.stroke();
          g.setLineDash([]); g.fillStyle = col; g.fillRect(W - padR + 6, y - 12, padR - 14, 24);
          g.fillStyle = '#ffffff'; g.font = '600 13px monospace'; g.fillText(txt + ' ' + fp(px), W - padR + 12, y + 4);
          g.restore();
        };
        hline(sig.entry, sig.dir > 0 ? '#00c853' : '#ff5722', 'ENT');
        hline(sig.sl0, '#ef5350', 'SL', [6, 4]);
        (sig.tp || []).forEach(function (tp, k) { hline(tp, sig.dir > 0 ? '#42a5f5' : '#f06292', 'T' + (k + 1), [3, 3]); });
      }
      return new Promise(function (res) { cv.toBlob(function (bl) { res(bl); }, 'image/png'); });
    } catch (e) { return null; }
  }

  async function capturaParaSenal(sym, sig, velas) {
    var actual = '';
    try { actual = T && T.simbolo ? String(T.simbolo()) : ''; } catch (e) {}
    if (actual && actual.toUpperCase().indexOf(String(sym || '').replace(/^[A-Z]+:/, '').toUpperCase()) >= 0) {
      var vivo = await capturaCanvasVivo();
      if (vivo) return vivo;
    }
    var card = await dibujaTarjetaGrafico(sym, sig, velas);
    if (card) return card;
    return await capturaCanvasVivo();
  }

  function msgSRSignal(sym, sig) {
    var clean = sym.replace(/^[A-Z]+:/, ''), par = clean.replace(/(USDT|USDC)$/, '/$1'), nom = clean.replace(/(USDT|USDC)$/, '');
    var lado = sig.dir > 0 ? 'Long' : 'Short';
    return (sig.dir > 0 ? '🟢' : '🔴') + ' SR OCS AI · ' + nom + ' ' + TF_TXT[C.tf] + ' · ' + (sig.dir > 0 ? 'LARGO' : 'CORTO') + '\n\n'
      + '#' + par + '\n' + lado + '\nLeverage: Cross ' + C.lev + 'x\n\n'
      + 'Entry Targets:\n1) ' + fp(sig.entry) + '\n\n'
      + 'Take-Profit Targets:\n'
      + '1) ' + fp(sig.tp[0]) + '\n2) ' + fp(sig.tp[1]) + '\n3) ' + fp(sig.tp[2]) + '\n4) ' + fp(sig.tp[3]) + '\n5) ' + fp(sig.tp[4]) + '\n\n'
      + 'Stop Targets:\n1) ' + fp(sig.sl0) + '\n\n'
      + '📊 Puntaje consenso: ' + Math.round(sig.score) + '/100 · Auto-operado por SR Terminal Pro';
  }

  function msgTP(sym, meta, k, px) {
    var clean = sym.replace(/^[A-Z]+:/, ''), par = clean.replace(/(USDT|USDC)$/, '/$1'), nom = clean.replace(/(USDT|USDC)$/, '');
    var pct = ((px - meta.entry) * meta.dir / meta.entry * 100).toFixed(2);
    var extra = k === 1 ? '\n🛡️ Stop movido a Break-Even (' + fp(meta.entry) + ')' : k === 2 ? '\n📈 Stop adaptativo activado' : k >= 4 ? '\n🏆 Objetivo final alcanzado' : '';
    return '✅ SR OCS AI · ' + nom + ' ' + (meta.tf || TF_TXT[C.tf]) + ' · T' + k + ' COBRADO ✓\n\n'
      + '#' + par + ' · ' + (meta.dir > 0 ? 'LARGO' : 'CORTO') + '\n'
      + '🎯 Objetivo T' + k + ' alcanzado en ' + fp(px) + ' (+' + pct + ' %)\n'
      + 'Entrada: ' + fp(meta.entry) + extra;
  }

  function revisaTPs() {
    if (!T || !T.lleva()) return;
    var posList = T.cuenta().positions.filter(function (p) { return p.bot === 'ocs'; });
    var activos = {};
    posList.forEach(function (p) {
      activos[p.id] = 1;
      var meta = S.meta[p.id];
      if (!meta) {
        var tps = (p.tps && p.tps.length) ? p.tps.slice() : (p.tp ? [p.tp] : []);
        meta = S.meta[p.id] = { symbol: p.symbol, dir: p.side, entry: p.entry, tps: tps, tf: TF_TXT[C.tf] };
        pon('sr.ocsbot.estado', S);
      }
      var px = T.precio(p.symbol); if (px == null || !meta.tps || !meta.tps.length) return;
      var prev = S.tpNotif[p.id] || 0, nuevo = prev;
      for (var k = prev; k < meta.tps.length; k++) {
        if (meta.dir > 0 ? px >= meta.tps[k] : px <= meta.tps[k]) nuevo = k + 1; else break;
      }
      if (nuevo > prev) {
        S.tpNotif[p.id] = nuevo; pon('sr.ocsbot.estado', S);
        var hitPx = meta.tps[nuevo - 1];
        var txtTp = msgTP(p.symbol, meta, nuevo, hitPx);
        T.avisa('OCS AI T' + nuevo + ' cobrado en ' + p.symbol.replace('BINANCE:', '') + ' @ ' + fp(hitPx));
        enviaTelegram(txtTp);
        if (C.foto) { capturaParaSenal(p.symbol, { dir: meta.dir, entry: meta.entry, sl0: p.sl || meta.entry, tp: meta.tps }, null).then(function (bl) { if (bl) enviaFotoTelegram(bl, '📸 ' + txtTp.split('\n')[0]); }); }
      }
    });
    // Si una posición de OCS se cerró por último TP en historial, avisar si aún no se envió
    var hist = T.cuenta().history || [];
    Object.keys(S.meta).forEach(function (id) {
      if (activos[id]) return;
      var meta = S.meta[id], prev = S.tpNotif[id] || 0;
      var h = hist.find(function (x) { return String(x.id) === String(id) || (x.symbol === meta.symbol && Math.abs(x.entry - meta.entry) < meta.entry * 0.0005); });
      if (h && meta.tps && meta.tps.length && prev < meta.tps.length && /TP/i.test(String(h.reason || ''))) {
        var kFin = meta.tps.length;
        enviaTelegram(msgTP(meta.symbol, meta, kFin, h.exit || meta.tps[kFin - 1]));
      }
      delete S.meta[id]; delete S.tpNotif[id]; pon('sr.ocsbot.estado', S);
    });
  }

  async function revisa() {
    if (ocupado || !T || !C.on) return;
    if (!T.lleva()) { di('Lo lleva otra pestaña abierta de SR Terminal'); return; }
    ocupado = true;
    try {
      var list = SYMS_MAP[C.mkt] || SYMS_MAP.btceth, sec = TF_SEC[C.tf] || 900, ahora = Date.now() / 1000, abiertas = 0;
      T.oye('sr-ocs', list);
      for (var idx = 0; idx < list.length; idx++) {
        var sym = list[idx];
        try {
          var todas = await T.velas(sym, C.tf, 300);
          var cerradas = todas.filter(function (b) { return b.time + sec <= ahora; });
          if (cerradas.length < 80) continue;
          T.siembra(sym, todas[todas.length - 1].close);
          var res = calculaOCS(cerradas, C.sens), n = cerradas.length;
          var pos = T.cuenta().positions.find(function (p) { return p.symbol === sym && p.bot === 'ocs'; });
          if (pos) { abiertas++; continue; }
          if (res.state === 2 && res.open && res.open.i === n - 1) {
            var key = sym + '|' + C.tf + '|' + res.open.time;
            if (S.hechas[key]) continue;
            var dist = Math.abs(res.open.entry - res.open.sl0);
            if (!(dist > 0)) continue;
            var qty = (T.total() * C.riesgo / 100) / dist;
            var err = T.abrir({ symbol: sym, side: res.open.dir, qty: qty, type: 'market', lev: C.lev, marginMode: 'cross', sl: res.open.sl0, tp1: res.open.tp[0], tps: res.open.tp.slice(0, 4), tp: res.open.tp[3], useTp1: true, bot: 'ocs' });
            S.hechas[key] = Date.now(); pon('sr.ocsbot.estado', S);
            if (!err) {
              abiertas++;
              var nuevaPos = T.cuenta().positions.find(function (p) { return p.symbol === sym && p.bot === 'ocs'; });
              if (nuevaPos) { S.meta[nuevaPos.id] = { symbol: sym, dir: res.open.dir, entry: res.open.entry, tps: res.open.tp.slice(), tf: TF_TXT[C.tf] }; S.tpNotif[nuevaPos.id] = 0; pon('sr.ocsbot.estado', S); }
              T.avisa('OCS AI ' + (res.open.dir > 0 ? 'LARGO' : 'CORTO') + ' en ' + sym.replace('BINANCE:', '') + ' (' + TF_TXT[C.tf] + ')');
              var tgRes = await enviaTelegram(msgSRSignal(sym, res.open));
              if (!tgRes.ok && C.tg) T.avisa('OCS AI Telegram: ' + tgRes.why);
              if (C.foto && C.tg) {
                var blob = await capturaParaSenal(sym, res.open, cerradas);
                if (blob) await enviaFotoTelegram(blob, '📸 SR OCS AI · ' + sym.replace('BINANCE:', '') + ' ' + TF_TXT[C.tf] + ' · ' + (res.open.dir > 0 ? 'LARGO' : 'CORTO') + ' ' + C.lev + 'x @ ' + fp(res.open.entry));
              }
            }
          }
        } catch (e) {}
      }
      var hora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      di('Activo (' + list.length + ' pares · ' + TF_TXT[C.tf] + ') · ' + abiertas + ' abiertas · ' + hora);
    } catch (e) {
      di('Sin datos ahora; reintentando en 1 min');
    } finally { ocupado = false; }
  }

  function monta() {
    var nq = raiz.srNqCaja; if (!nq || !nq.parentNode || (caja && caja.isConnected)) return;
    var el = function (t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; return e; };
    caja = el('div', 'sr-box');
    caja.append(el('h4', 'oc-sub', 'Auto-operar · SR OCS AI (ES)'), el('div', 'oc-muted', 'Opera las señales activadas de SR OCS AI (50 % en T1 + BE, resto hasta T4/T5) y reenvía cada señal al canal de Telegram en formato SRSignal / Cornix usando tu clave TEST_KEY de arriba.'));

    var sel = function (lbl, val, opts, fn) {
      var l = el('label', 'oc-field'), s = el('select', 'oc-select');
      opts.forEach(function (x) { var o = el('option', '', x[1]); o.value = x[0]; s.append(o); });
      s.value = String(val); s.onchange = function () { fn(s.value); pon('sr.ocsbot', C); };
      l.append(el('span', '', lbl), s); return l;
    };

    var row1 = el('div', 'sr-two');
    row1.append(
      sel('Mercados', C.mkt, [['btc', 'Solo BTC'], ['btceth', 'BTC + ETH'], ['top5', 'Top 5 cripto']], function (v) { C.mkt = v; }),
      sel('Temporalidad', C.tf, [['5', '5m (no rec.)'], ['15', '15m'], ['60', '1H (rec.)']], function (v) { C.tf = v; })
    );
    var row2 = el('div', 'sr-two');
    row2.append(
      sel('Sensibilidad', C.sens, [['high', 'Alta'], ['med', 'Media'], ['low', 'Baja (más filtro)']], function (v) { C.sens = v; }),
      sel('Riesgo / op', C.riesgo, [['0.5', '0,5 %'], ['1', '1 %'], ['2', '2 %']], function (v) { C.riesgo = +v; })
    );
    var row3 = el('div', 'sr-two');
    row3.append(
      sel('Apalancamiento', C.lev, [['10', '10x'], ['20', '20x'], ['25', '25x'], ['50', '50x (fijo)'], ['75', '75x'], ['100', '100x']], function (v) { C.lev = +v; })
    );

    var ck = el('label', 'oc-check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !!C.tg;
    cb.onchange = function () { C.tg = cb.checked; pon('sr.ocsbot', C); };
    ck.append(cb, el('span', '', 'Reenviar señales y TPs (T1–T5) al canal de Telegram (SRSignal)'));

    var ckF = el('label', 'oc-check'), cbF = el('input'); cbF.type = 'checkbox'; cbF.checked = !!C.foto;
    cbF.onchange = function () { C.foto = cbF.checked; pon('sr.ocsbot', C); };
    ckF.append(cbF, el('span', '', 'Adjuntar captura de pantalla del gráfico en cada señal'));

    ui.b = el('button', 'oc-btn oc-btn-primary sr-send'); ui.b.type = 'button';
    ui.b.onclick = function () { C.on = !C.on; pon('sr.ocsbot', C); di(C.on ? 'Activado · revisando pares…' : 'En pausa'); if (C.on) revisa(); };
    var rowBtns = el('div', 'sr-two');
    var bTest = el('button', 'oc-btn', 'Probar Telegram OCS'); bTest.type = 'button';
    bTest.onclick = async function () {
      di('Probando envío y captura al canal…');
      var r = await enviaTelegram('✅ SR OCS AI conectado con tu canal de Telegram (Solo BTC · ' + TF_TXT[C.tf] + ' · ' + C.lev + 'x).', true);
      if (r.ok && C.foto) {
        var bl = await capturaCanvasVivo();
        if (bl) await enviaFotoTelegram(bl, '📸 Captura de prueba · SR Terminal Pro (OCS AI)', true);
      }
      di(r.ok ? '✅ Texto y captura de prueba enviados al canal' : '❌ ' + r.why);
    };
    var bResend = el('button', 'oc-btn', 'Enviar abierta al canal'); bResend.type = 'button';
    bResend.onclick = async function () {
      var pos = T.cuenta().positions.find(function (p) { return p.bot === 'ocs'; });
      if (!pos) { di('No hay ninguna posición de OCS AI abierta ahora.'); return; }
      var meta = S.meta[pos.id] || { symbol: pos.symbol, dir: pos.side, entry: pos.entry, tps: (pos.tps && pos.tps.length) ? pos.tps : [pos.tp || pos.entry] };
      var tps = meta.tps.slice(); while (tps.length < 5) tps.push(tps[tps.length - 1]);
      var sig = { dir: pos.side, entry: pos.entry, sl0: pos.sl || pos.entry, tp: tps, score: 60 };
      di('Enviando señal abierta + captura al canal…');
      var r = await enviaTelegram(msgSRSignal(pos.symbol, sig), true);
      if (r.ok && C.foto) {
        var bl = await capturaParaSenal(pos.symbol, sig, null);
        if (bl) await enviaFotoTelegram(bl, '📸 SR OCS AI · ' + pos.symbol.replace('BINANCE:', '') + ' ' + TF_TXT[C.tf] + ' · ' + (pos.side > 0 ? 'LARGO' : 'CORTO') + ' ' + C.lev + 'x @ ' + fp(pos.entry), true);
      }
      di(r.ok ? '✅ Señal abierta y captura enviadas al canal' : '❌ ' + r.why);
    };
    rowBtns.append(bTest, bResend);
    ui.t = el('div', 'oc-muted'); ui.t.setAttribute('role', 'status');

    caja.append(row1, row2, row3, ck, ckF, ui.b, rowBtns, ui.t);
    nq.parentNode.insertBefore(caja, nq.nextSibling);
    pinta();
  }
  function pinta() {
    if (!ui.b) return;
    ui.b.textContent = C.on ? '● OCS AI ACTIVO (pulsar para pausar)' : 'Activar auto-operar OCS AI';
    ui.b.style.background = C.on ? '#00a86b' : '';
    ui.t.textContent = txt;
  }

  var arranca = setInterval(function () {
    T = raiz.srTrade; if (!T || !T.velas) return; clearInterval(arranca);
    monta(); setInterval(monta, 1500); setInterval(revisaTPs, 4000); setInterval(revisa, 60000); setTimeout(revisa, 5000);
  }, 400);
})(typeof window !== 'undefined' ? window : globalThis);
