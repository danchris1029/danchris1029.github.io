// Zapjaw skin for Popcade: draws a Popcade Game in a flat, hand-drawn 2003 web game look.
// Same entry point as Popcade's own renderer: ZapjawRender.render(ctx, game, opts).
(function (root) {
  'use strict';
  const TITLE = '"Arial Black", Impact, sans-serif';
  const BODY = 'Verdana, Tahoma, sans-serif';
  function rgb(h) {
    let s = String(h || '#ff7a1a').replace('#', '');
    if (s.length === 3) s = s.split('').map(c => c + c).join('');
    const n = parseInt(s.slice(0, 6), 16);
    return isNaN(n) ? [255, 122, 26] : [n >> 16, (n >> 8) & 255, n & 255];
  }
  function tone(h, f) { const [r, g, b] = rgb(h); const m = c => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')'; }
  // ---------- backgrounds: flat bands and dither patterns ----------
  function checker(g, W, H, a, b, s) { g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; for (let y = 0; y < H; y += s) for (let x = ((y / s) % 2) * s; x < W; x += s * 2) g.fillRect(x, y, s, s); }
  function background(g, spec, W, H, f) {
    const [kind, c1, c2] = String(spec || 'sky').split(':');
    switch (kind) {
      case 'sunburst': {
        const a = c1 || '#ffcc00', b = c2 || '#ff6600';
        g.fillStyle = b; g.fillRect(0, 0, W, H);
        g.save(); g.translate(W / 2, H * 0.45); g.rotate(f / 900);
        const R = Math.hypot(W, H); g.fillStyle = a;
        for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, i * Math.PI / 6, (i + 0.5) * Math.PI / 6); g.closePath(); g.fill(); }
        g.restore(); return;
      }
      case 'night': {
        g.fillStyle = '#000033'; g.fillRect(0, 0, W, H); g.fillStyle = '#000066'; g.fillRect(0, H * 0.5, W, H * 0.5);
        for (let i = 0; i < 50; i++) { g.fillStyle = (i + (f >> 4)) % 7 ? '#ffffff' : '#ffff99'; g.fillRect((i * 97) % W, (i * 53) % (H * 0.7), 2, 2); }
        g.fillStyle = '#ffffcc'; g.fillRect(W * 0.8, H * 0.12, 28, 28); g.fillStyle = '#000033'; g.fillRect(W * 0.8 + 10, H * 0.12 - 4, 24, 24);
        g.fillStyle = '#006600'; g.fillRect(0, H - 50, W, 50); g.fillStyle = '#003300'; for (let x = 0; x < W; x += 16) g.fillRect(x, H - 50, 8, 4);
        return;
      }
      case 'court': {
        g.fillStyle = '#3366cc'; g.fillRect(0, 0, W, H * 0.55); g.fillStyle = '#336fd9'; for (let x = 0; x < W; x += 64) g.fillRect(x, 0, 32, H * 0.55);
        g.fillStyle = '#cc8844'; g.fillRect(0, H * 0.55, W, H * 0.45); g.fillStyle = '#b8773a'; for (let y = H * 0.55 + 12; y < H; y += 24) g.fillRect(0, y, W, 2);
        g.fillStyle = '#ffffff'; g.fillRect(0, H * 0.55 - 2, W, 4); return;
      }
      case 'grass': checker(g, W, H, '#339933', '#2e8b2e', 20); return;
      case 'candy': {
        const a = c1 || '#ff66aa', b = c2 || '#ffe0ee'; g.fillStyle = b; g.fillRect(0, 0, W, H); g.fillStyle = a;
        const off = Math.floor(f / 2) % 64; for (let x = -H - 64; x < W + 64; x += 64) { g.beginPath(); g.moveTo(x + off, 0); g.lineTo(x + off + 24, 0); g.lineTo(x + off + 24 + H, H); g.lineTo(x + off + H, H); g.closePath(); g.fill(); }
        return;
      }
      case 'ocean': {
        g.fillStyle = '#66ccff'; g.fillRect(0, 0, W, H * 0.45); g.fillStyle = '#0066cc'; g.fillRect(0, H * 0.45, W, H * 0.55);
        g.fillStyle = '#3399ff'; for (let r = 0; r < 6; r++) for (let x = ((f >> 2) + r * 20) % 48 - 48; x < W; x += 48) g.fillRect(x, H * 0.5 + r * 38, 20, 3);
        return;
      }
      case 'arcade': {
        g.fillStyle = '#000022'; g.fillRect(0, 0, W, H); g.fillStyle = '#003366';
        const hz = Math.floor(H * 0.55), sp = (f >> 1) % 24; for (let y = hz + sp; y < H; y += 24) g.fillRect(0, y, W, 2);
        for (let x = 0; x <= W; x += 64) { g.fillRect(x, hz, 2, H - hz); }
        for (let i = 0; i < 30; i++) { g.fillStyle = '#6699ff'; g.fillRect((i * 131) % W, (i * 71) % hz, 2, 2); }
        return;
      }
      case 'plain': g.fillStyle = c1 || '#ffffff'; g.fillRect(0, 0, W, H); return;
      default: {
        g.fillStyle = c1 || '#66ccff'; g.fillRect(0, 0, W, H); g.fillStyle = c2 || '#99ddff'; g.fillRect(0, H * 0.45, W, H * 0.55);
        g.fillStyle = '#ffffff';
        for (let i = 0; i < 4; i++) { const x = ((i * 190 + (f >> 2)) % (W + 160)) - 80, y = 40 + (i * 47) % (H * 0.3); g.fillRect(x, y, 70, 14); g.fillRect(x + 14, y - 10, 40, 10); }
        g.fillStyle = '#33aa33'; g.fillRect(0, H - 40, W, 40); g.fillStyle = '#228822'; for (let x = 0; x < W; x += 12) g.fillRect(x, H - 40, 6, 3);
      }
    }
  }
  // ---------- shapes: flat colour, hard black outline, a small square highlight ----------
  function path(g, e) {
    const w = e.w, h = e.h, r = e.r; g.beginPath();
    switch (e.shape) {
      case 'circle': case 'ring': g.arc(0, 0, r, 0, Math.PI * 2); break;
      case 'pill': case 'round': { const rr = e.shape === 'pill' ? Math.min(w, h) / 2 : (e.radius ?? Math.min(w, h) / 5); g.roundRect(-w / 2, -h / 2, w, h, rr); break; }
      case 'star': { const n = e.points || 5; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * 0.48 : r; i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); break; }
      case 'triangle': g.moveTo(0, -h / 2); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.closePath(); break;
      case 'diamond': g.moveTo(0, -h / 2); g.lineTo(w / 2, 0); g.lineTo(0, h / 2); g.lineTo(-w / 2, 0); g.closePath(); break;
      case 'heart': { const s = r / 16; g.moveTo(0, 14 * s); g.bezierCurveTo(-26 * s, -2 * s, -14 * s, -22 * s, 0, -10 * s); g.bezierCurveTo(14 * s, -22 * s, 26 * s, -2 * s, 0, 14 * s); g.closePath(); break; }
      default: g.rect(-w / 2, -h / 2, w, h);
    }
  }
  function flat(g, e, color) {
    if (e.shape === 'ring') { g.lineWidth = (e.thickness || Math.max(6, e.r * 0.25)) + 4; g.strokeStyle = '#000'; path(g, e); g.stroke(); g.lineWidth -= 4; g.strokeStyle = color; path(g, e); g.stroke(); return; }
    if (e.shadow !== false) { g.save(); g.translate(3, 3); path(g, e); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); g.restore(); }
    path(g, e); g.fillStyle = color; g.fill();
    if (e.color2) { g.save(); path(g, e); g.clip(); g.fillStyle = e.color2; g.fillRect(-e.w / 2, 0, e.w, e.h / 2); g.restore(); }
    g.lineWidth = 2; g.lineJoin = 'miter'; g.strokeStyle = e.outline || '#000000'; g.stroke();
    if (e.gloss !== false && e.w >= 12 && e.h >= 12) { const s = Math.max(2, Math.round(Math.min(e.w, e.h) / 7)); g.fillStyle = tone(color, 0.6); g.fillRect(-e.w / 4 - s / 2, -e.h / 4 - s / 2, s, s); }
  }
  function face(g, e) {
    const s = Math.min(e.w, e.h) / 40; g.fillStyle = '#ffffff';
    g.fillRect(-11 * s, -8 * s, 8 * s, 9 * s); g.fillRect(3 * s, -8 * s, 8 * s, 9 * s);
    g.fillStyle = '#000000'; g.fillRect(-7 * s, -5 * s, 4 * s, 5 * s); g.fillRect(7 * s, -5 * s, 4 * s, 5 * s); g.fillRect(-5 * s, 6 * s, 10 * s, 2.5 * s);
  }
  function text(g, t, x, y, size, o) {
    o = o || {}; g.font = (o.bold === false ? '' : 'bold ') + size + 'px ' + (o.font || BODY); g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
    const d = Math.max(1, Math.round(size / 14)); g.fillStyle = o.outline || '#000000';
    for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d], [d, d], [d * 2, d * 2]]) g.fillText(t, x + dx, y + dy);
    g.fillStyle = o.color || '#ffffff'; g.fillText(t, x, y);
  }
  function sprite(g, e) { const px = e.px; e.rows.forEach((row, y) => [...row].forEach((ch, x) => { const c = e.palette[ch]; if (c && ch !== '.') { g.fillStyle = c; g.fillRect(-e.w / 2 + x * px, -e.h / 2 + y * px, px, px); } })); }
  function button(g, e, hov) {
    const w = e.w, h = e.h, c = hov ? tone(e.color, 0.2) : e.color;
    g.fillStyle = '#000'; g.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
    g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = tone(c, 0.55); g.fillRect(-w / 2, -h / 2, w, 3); g.fillRect(-w / 2, -h / 2, 3, h);
    g.fillStyle = tone(c, -0.45); g.fillRect(-w / 2, h / 2 - 3, w, 3); g.fillRect(w / 2 - 3, -h / 2, 3, h);
    g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(-w / 2 - 0.5, -h / 2 - 0.5, w + 1, h + 1);
    text(g, String(e.button), 0, 1, Math.min(22, h * 0.45), { font: TITLE });
  }
  function render(g, game, opts) {
    opts = opts || {}; const W = game.W, H = game.H, f = game.frame;
    g.save(); g.imageSmoothingEnabled = false;
    if (game.shakeUntil > f) g.translate(((f * 7) % 9) - 4, ((f * 5) % 9) - 4);
    background(g, game.sceneData.background, W, H, f);
    const ents = game.ents.filter(e => !e.hidden).sort((a, b) => a.z - b.z || a.id - b.id);
    for (const e of ents) {
      g.save(); g.translate(Math.round(e.x), Math.round(e.y));
      if (e.rot) g.rotate(Math.round(e.rot / 15) * 15 * Math.PI / 180);
      if (e.scale !== 1) g.scale(e.scale, e.scale);
      g.globalAlpha = Math.max(0, Math.min(1, e.alpha));
      if (e.flash > 0 && e.flash % 4 < 2) g.globalAlpha *= 0.3;
      if (e.button) button(g, e, opts.hover === e);
      else if (e.shape === 'text') { const t = game.template(e.text, e, null); if (e.style === 'title') text(g, t, 0, 0, e.size, { font: TITLE, color: e.color, outline: e.outline, align: e.align }); else text(g, t, 0, 0, Math.min(e.size, 22), { color: e.color, outline: e.outline, align: e.align }); }
      else if (e.shape === 'sprite') sprite(g, e);
      else { flat(g, e, e.color); if (e.face) face(g, e); }
      g.restore();
    }
    if (game.aim && game.aim.dx !== undefined) {
      const e = game.ents.find(x => x.id === game.aim.id);
      if (e) { const len = Math.hypot(game.aim.dx, game.aim.dy); g.fillStyle = len > 150 ? '#ff0000' : len > 80 ? '#ffcc00' : '#33ff33';
        for (let i = 1; i <= 8; i++) g.fillRect(Math.round(e.x + game.aim.dx * 1.2 * i / 8) - 2, Math.round(e.y + game.aim.dy * 1.2 * i / 8) - 2, 5, 5); }
    }
    for (const p of game.fx) { g.globalAlpha = Math.max(0, p.life / p.max); if (p.kind === 'spark') { g.fillStyle = p.color; g.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4); } else text(g, p.text, p.x, p.y, 20, { font: TITLE, color: '#ffff00' }); }
    g.globalAlpha = 1;
    const hud = game.hud();
    if (hud.length) { g.font = 'bold 13px ' + BODY; let x = 8; for (const item of hud) { const w = g.measureText(item).width + 16; g.fillStyle = '#000'; g.fillRect(x, 8, w, 22); g.fillStyle = '#000080'; g.fillRect(x + 1, 9, w - 2, 20); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffff00'; g.fillText(item, x + 8, 19); x += w + 6; } }
    g.restore();
  }
  root.ZapjawRender = { render, background, tone };
})(typeof self !== 'undefined' ? self : this);
