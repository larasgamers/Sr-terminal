/* Auto-operar Nasdaq 1H (solo compras, dinero simulado).
   Bulls Power (13, sobre máximos) cruza 25 hacia arriba → compra al superar el máximo de la sesión anterior
   (4:20–1:54, hora de MetaTrader = Nueva York + 7). Objetivo 3,8×ATR(300), stop 2,8×ATR(150), stop móvil de 70 puntos.
   La orden caduca a las 193 velas. Probado con datos de 2013 a 2023. */
(function (raiz) {
  'use strict';
  var SIM = 'HYPERLIQUID:xyz:XYZ100', H = 3600, PTS = 70, NIVEL = 25, CADUCA = 193;
  var fNY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  // segundos «de reloj» en hora de MetaTrader
  var reloj = function (t) { var p = {}; fNY.formatToParts(new Date(t * 1000)).forEach(function (x) { p[x.type] = +x.value; }); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 1000 + 7 * H; };

  // velas cerradas de 1H → indicadores de cada vela (sin fines de semana ni la hora de cierre diario)
  function calcula(velas) {
    var v = [], i;
    velas.forEach(function (b) { var r = reloj(b.time), d = new Date(r * 1000); if (d.getUTCDay() >= 1 && d.getUTCDay() <= 5 && d.getUTCHours() >= 1) v.push({ t: b.time, r: r, o: +b.open, h: +b.high, l: +b.low, c: +b.close }); });
    var ema = null, prevBP = null, ses = null, altoSes = null, altoAnt = null, trs = [], s150 = 0, s300 = 0;
    for (i = 0; i < v.length; i++) {
      var b = v[i], k = b.r - 260 * 60, dia = Math.floor(k / 86400), dentro = (k - dia * 86400) / 60 < 1294;
      if (dentro) { if (ses !== dia) { altoAnt = altoSes; altoSes = b.h; ses = dia; } else altoSes = Math.max(altoSes, b.h); }
      b.nivel = dentro ? altoAnt : altoSes;
      var pc = i ? v[i - 1].c : null, tr = pc == null ? b.h - b.l : Math.max(b.h - b.l, Math.abs(b.h - pc), Math.abs(b.l - pc));
      trs.push(tr); s150 += tr; s300 += tr; if (i >= 150) s150 -= trs[i - 150]; if (i >= 300) s300 -= trs[i - 300];
      b.a150 = i >= 149 ? s150 / 150 : null; b.a300 = i >= 299 ? s300 / 300 : null;
      ema = ema == null ? b.h : b.h * 2 / 14 + ema * 12 / 14; b.bp = b.h - ema;
      b.senal = i >= 320 && prevBP != null && b.bp > NIVEL && prevBP <= NIVEL; prevBP = b.bp;
    }
    return v;
  }
  // última señal que sigue viva: ni tocada ni caducada
  function viva(v, desde, maxAhora) {
    for (var i = v.length - 1; i >= 0 && v.length - 1 - i < CADUCA; i--) {
      var b = v[i]; if (b.t + H <= desde) return null;
      if (!b.senal || !(b.nivel > b.c)) continue;
      for (var j = i + 1; j < v.length; j++) if (v[j].h >= b.nivel) return null;
      if (maxAhora >= b.nivel) return null;
      return { t: b.t, nivel: b.nivel, sl: b.nivel - 2.8 * b.a150, tp: b.nivel + 3.8 * b.a300, quedan: CADUCA - (v.length - 1 - i) };
    }
    return null;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { calcula: calcula, viva: viva }; return; }

  var T, C = { on: false, riesgo: 1 }, S = { mx: 0, pos: '', hecha: 0, cerrada: 0 }, txt = 'En pausa', ocupado = false, caja = null, ui = {};
  var lee = function (k, o) { try { Object.assign(o, JSON.parse(localStorage.getItem(k))); } catch (e) {} }, pon = function (k, o) { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} };
  lee('sr.nasdaq', C); lee('sr.nasdaq.estado', S);
  var guardaS = function () { pon('sr.nasdaq.estado', S); };
  var n0 = function (x) { return x.toLocaleString('es-ES', { maximumFractionDigits: 1 }); };
  var mia = function () { return T.cuenta().positions.find(function (p) { return p.bot === 'nq'; }); }, orden = function () { return T.cuenta().orders.find(function (o) { return o.bot === 'nq'; }); };
  var di = function (t) { txt = t; pinta(); };

  function sigueStop() {
    var p = mia();
    if (!p) { if (S.pos) { S.pos = ''; S.mx = 0; S.cerrada = Math.floor(Date.now() / 1000); guardaS(); } return; }
    if (S.pos !== p.id) { S.pos = p.id; S.mx = p.entry; guardaS(); }
    var x = T.precio(p.symbol); if (x == null) return;
    if (x > S.mx) { S.mx = x; guardaS(); }
    if (S.mx - p.entry < PTS) return;
    var ns = S.mx - PTS; if (p.sl != null && ns < p.sl + 1) return;
    if (ns >= x) T.cerrar(p.id); else T.mod(p.id, { sl: ns });
  }

  async function revisa() {
    if (ocupado || !T) return;
    if (!T.lleva()) { if (C.on) di('Lo lleva otra pestaña abierta de SR Terminal'); return; }
    if (!C.on) return;
    ocupado = true;
    try {
      T.oye('sr-nasdaq', [SIM]);
      var todas = await T.velas(SIM, '60', 1600), ahora = Date.now() / 1000;
      var cerradas = todas.filter(function (b) { return b.time + H <= ahora; }), abierta = todas.find(function (b) { return b.time + H > ahora; });
      if (cerradas.length < 700) { di('Faltan velas de Nasdaq; lo intento otra vez en un minuto'); return; }
      T.siembra(SIM, todas[todas.length - 1].close);
      var hora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }), p = mia(), o = orden();
      if (p) {
        cerradas.forEach(function (b) { if (b.time * 1000 >= p.opened && b.high > S.mx) S.mx = b.high; }); sigueStop();
        if (o) T.cancelar(o.id);
        di('Compra abierta en ' + n0(p.entry) + ' · stop ' + n0(p.sl) + ' · objetivo ' + n0(p.tp) + ' · ' + hora); return;
      }
      if (T.cuenta().positions.some(function (q) { return q.symbol === SIM; })) { di('Ya tienes otra operación en Nasdaq; espero a que se cierre'); return; }
      var v = calcula(cerradas), g = viva(v, S.cerrada, abierta ? abierta.high : 0), x = T.precio(SIM);
      if (o && (!g || o.senal !== g.t)) { T.cancelar(o.id); o = null; }
      if (!g) { di('Activo · sin señal ahora · última revisión ' + hora); return; }
      if (!o) {
        if (S.hecha === g.t) { di('Orden anulada a mano; espero la siguiente señal · ' + hora); return; }
        if (x == null || x >= g.nivel) { di('Esperando precio de Nasdaq · ' + hora); return; }
        var qty = T.total() * C.riesgo / 100 / (g.nivel - g.sl);
        var e = T.abrir({ symbol: SIM, side: 1, qty: qty, type: 'limit', price: g.nivel, lev: 10, marginMode: 'isolated', sl: g.sl, tp: g.tp, useTp1: false, bot: 'nq', fee: .006, senal: g.t });
        if (e) { di(e); return; }
        S.hecha = g.t; guardaS(); T.avisa('Nasdaq 1H: orden de compra puesta en ' + n0(g.nivel));
      }
      di('Orden de compra en ' + n0(g.nivel) + ' · stop ' + n0(g.sl) + ' · objetivo ' + n0(g.tp) + ' · caduca en ' + g.quedan + ' velas · ' + hora);
    } catch (e) { di('Sin datos de Nasdaq ahora mismo; lo intento otra vez en un minuto'); } finally { ocupado = false; }
  }

  function activa(si) {
    C.on = si; pon('sr.nasdaq', C);
    if (!si) { var o = orden(); if (o) { T.cancelar(o.id); S.hecha = 0; guardaS(); } di(mia() ? 'En pausa · la compra abierta mantiene su stop móvil' : 'En pausa'); }
    else { di('Activado · mirando Nasdaq…'); revisa(); }
  }
  function monta() {
    var c = raiz.srNqCaja; if (!c || c === caja) return; caja = c; c.replaceChildren();
    var el = function (t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; return e; };
    c.append(el('h4', 'oc-sub', 'Auto-operar · Nasdaq 1H'), el('div', 'oc-muted', 'Solo compras: cuando los compradores cogen fuerza, compra al superar el máximo de la sesión anterior. Stop y objetivo por volatilidad y stop móvil de 70 puntos. Va aparte de Breakout y no se comparte en el canal.'));
    var l = el('label', 'oc-field'), s = el('select', 'oc-select'); s.setAttribute('aria-label', 'Riesgo bot Nasdaq');
    [[.5, '0,5 %'], [1, '1 %'], [2, '2 %']].forEach(function (x) { var o = el('option', '', x[1]); o.value = x[0]; s.append(o); });
    s.value = String(C.riesgo); s.onchange = function () { C.riesgo = +s.value; pon('sr.nasdaq', C); var o = orden(); if (o) { T.cancelar(o.id); S.hecha = 0; guardaS(); } revisa(); };
    l.append(el('span', '', 'Riesgo / op'), s);
    ui.b = el('button', 'oc-btn oc-btn-primary sr-send'); ui.b.type = 'button'; ui.b.onclick = function () { activa(!C.on); };
    ui.t = el('div', 'oc-muted'); ui.t.setAttribute('role', 'status'); c.append(l, ui.b, ui.t); pinta();
  }
  function pinta() { if (!ui.b) return; ui.b.textContent = C.on ? '● Nasdaq ACTIVO (pulsar para pausar)' : 'Activar bot de Nasdaq'; ui.b.style.background = C.on ? '#00a86b' : ''; ui.t.textContent = txt; }

  var arranca = setInterval(function () {
    T = raiz.srTrade; if (!T || !T.velas) return; clearInterval(arranca);
    monta(); setInterval(monta, 1500); setInterval(function () { if (T.lleva()) sigueStop(); }, 2000); setInterval(revisa, 60000); setTimeout(revisa, 4000);
  }, 400);
})(typeof window !== 'undefined' ? window : globalThis);
