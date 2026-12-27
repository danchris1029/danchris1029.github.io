// Popcade: a small 2D game engine made for language models to write games in.
// A whole game is one JSON file. The same core runs in the browser (with render.js)
// and headless in Node (cli.js), where it reports what happened in words.
(function (root, factory) {
  const P = factory();
  if (typeof module === 'object' && module.exports) module.exports = P; else root.Popcade = P;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = 1;
  const DT = 1 / 60;
  const KEYS = ['left', 'right', 'up', 'down', 'action'];

  // ---------------------------------------------------------------- helpers
  function lev(a, b) {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function suggest(word, options) {
    let best = null, bd = 3;
    for (const o of options) { const d = lev(String(word).toLowerCase(), String(o).toLowerCase()); if (d < bd) { bd = d; best = o; } }
    return best ? ` Did you mean "${best}"?` : ` Known: ${[...options].slice(0, 12).join(', ')}.`;
  }
  function mulberry32(a) {
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const isColor = (s) => typeof s === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s);
  const round2 = (v) => Math.round(v * 100) / 100;

  class PopError extends Error {
    constructor(msg, where) { super(where ? `${where}: ${msg}` : msg); this.where = where; this.detail = msg; }
  }

  // ---------------------------------------------------------------- expressions
  // Tiny safe expression language: numbers, "strings", #colors, names (score, self.x),
  // + - * / %, comparisons, and/or/not, function calls. Never uses eval.
  const FN_NAMES = ['rand', 'randint', 'pick', 'chance', 'abs', 'min', 'max', 'round', 'floor', 'ceil', 'sin', 'cos', 'sqrt', 'clamp', 'count', 'dist', 'str'];
  function tokenizeExpr(src) {
    const t = []; let i = 0; const s = String(src);
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({ k: 'num', v: parseFloat(s.slice(i, j)), p: i }); i = j; continue; }
      if (c === '"' || c === "'") { let j = i + 1; while (j < s.length && s[j] !== c) j++; if (j >= s.length) throw new PopError(`string started at column ${i + 1} has no closing quote`); t.push({ k: 'str', v: s.slice(i + 1, j), p: i }); i = j + 1; continue; }
      if (c === '#') { let j = i + 1; while (j < s.length && /[0-9a-f]/i.test(s[j])) j++; t.push({ k: 'str', v: s.slice(i, j), p: i }); i = j; continue; }
      if (/[A-Za-z_]/.test(c)) { let j = i; while (j < s.length && /[A-Za-z0-9_.]/.test(s[j])) j++; t.push({ k: 'id', v: s.slice(i, j), p: i }); i = j; continue; }
      const two = s.slice(i, i + 2);
      if (['<=', '>=', '==', '!=', '&&', '||'].includes(two)) { t.push({ k: 'op', v: two, p: i }); i += 2; continue; }
      if ('+-*/%<>(),!='.includes(c)) { t.push({ k: 'op', v: c === '=' ? '==' : c, p: i }); i++; continue; }
      throw new PopError(`unexpected character "${c}" at column ${i + 1}`);
    }
    t.push({ k: 'end', p: s.length });
    return t;
  }
  const exprCache = new Map();
  function parseExpr(src) {
    const key = String(src);
    if (exprCache.has(key)) return exprCache.get(key);
    const t = tokenizeExpr(key); let p = 0;
    const peek = () => t[p], next = () => t[p++];
    const isOp = (v) => t[p].k === 'op' && t[p].v === v;
    const isWord = (v) => t[p].k === 'id' && t[p].v.toLowerCase() === v;
    const fail = (msg) => { throw new PopError(`${msg} at column ${peek().p + 1} in "${key}"`); };
    const BIN = [['||', 'or'], ['&&', 'and'], ['==', '!=', '<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
    function level(i) {
      if (i >= BIN.length) return unary();
      let l = level(i + 1);
      for (;;) {
        const ops = BIN[i];
        let op = null;
        if (t[p].k === 'op' && ops.includes(t[p].v)) op = next().v;
        else if (t[p].k === 'id' && ops.includes(t[p].v.toLowerCase())) { op = next().v.toLowerCase() === 'or' ? '||' : '&&'; }
        if (!op) return l;
        l = { k: 'bin', op, l, r: level(i + 1) };
      }
    }
    function unary() {
      if (isOp('-')) { next(); return { k: 'neg', e: unary() }; }
      if (isOp('!') || isWord('not')) { next(); return { k: 'not', e: unary() }; }
      return primary();
    }
    function primary() {
      const x = peek();
      if (x.k === 'num' || x.k === 'str') { next(); return { k: 'lit', v: x.v }; }
      if (isOp('(')) { next(); const e = level(0); if (!isOp(')')) fail('expected ")"'); next(); return e; }
      if (x.k === 'id') {
        next();
        const lw = x.v.toLowerCase();
        if (lw === 'true') return { k: 'lit', v: 1 };
        if (lw === 'false') return { k: 'lit', v: 0 };
        if (isOp('(')) {
          next(); const args = [];
          if (!isOp(')')) { do { if (isOp(',')) next(); args.push(level(0)); } while (isOp(',')); }
          if (!isOp(')')) fail('expected ")" after function arguments');
          next();
          if (!FN_NAMES.includes(lw)) throw new PopError(`unknown function "${x.v}" in "${key}".${suggest(lw, FN_NAMES)}`);
          return { k: 'fn', name: lw, args };
        }
        return { k: 'name', v: x.v };
      }
      fail(x.k === 'end' ? 'expression ends too early' : `unexpected "${x.v}"`);
    }
    const ast = level(0);
    if (peek().k !== 'end') fail(`unexpected "${peek().v}"`);
    exprCache.set(key, ast);
    return ast;
  }
  function evalExpr(ast, env) {
    switch (ast.k) {
      case 'lit': return ast.v;
      case 'neg': return -num(evalExpr(ast.e, env));
      case 'not': return truthy(evalExpr(ast.e, env)) ? 0 : 1;
      case 'name': return env.lookup(ast.v);
      case 'fn': {
        if (ast.name === 'count') return env.count(String(ast.args[0] && ast.args[0].k === 'name' ? ast.args[0].v : evalExpr(ast.args[0], env)));
        const a = ast.args.map(x => evalExpr(x, env));
        const R = env.rand;
        switch (ast.name) {
          case 'rand': return a.length >= 2 ? num(a[0]) + R() * (num(a[1]) - num(a[0])) : R() * (a.length ? num(a[0]) : 1);
          case 'randint': { const lo = Math.ceil(num(a[0])), hi = Math.floor(num(a[1])); return lo + Math.floor(R() * (hi - lo + 1)); }
          case 'pick': return a[Math.floor(R() * a.length)];
          case 'chance': return R() < num(a[0]) ? 1 : 0;
          case 'abs': return Math.abs(num(a[0]));
          case 'min': return Math.min(...a.map(num));
          case 'max': return Math.max(...a.map(num));
          case 'round': return Math.round(num(a[0]));
          case 'floor': return Math.floor(num(a[0]));
          case 'ceil': return Math.ceil(num(a[0]));
          case 'sin': return Math.sin(num(a[0]));
          case 'cos': return Math.cos(num(a[0]));
          case 'sqrt': return Math.sqrt(num(a[0]));
          case 'clamp': return Math.max(num(a[1]), Math.min(num(a[2]), num(a[0])));
          case 'dist': return Math.hypot(num(a[0]) - num(a[2]), num(a[1]) - num(a[3]));
          case 'str': return String(a[0]);
        }
        return 0;
      }
      case 'bin': {
        if (ast.op === '&&') return truthy(evalExpr(ast.l, env)) && truthy(evalExpr(ast.r, env)) ? 1 : 0;
        if (ast.op === '||') return truthy(evalExpr(ast.l, env)) || truthy(evalExpr(ast.r, env)) ? 1 : 0;
        const l = evalExpr(ast.l, env), r = evalExpr(ast.r, env);
        switch (ast.op) {
          case '+': return (typeof l === 'string' || typeof r === 'string') && (isNaN(l) || isNaN(r)) ? String(l) + String(r) : num(l) + num(r);
          case '-': return num(l) - num(r);
          case '*': return num(l) * num(r);
          case '/': return num(r) === 0 ? 0 : num(l) / num(r);
          case '%': return num(r) === 0 ? 0 : num(l) % num(r);
          case '==': return l == r ? 1 : 0; // eslint-disable-line eqeqeq
          case '!=': return l != r ? 1 : 0; // eslint-disable-line eqeqeq
          case '<': return num(l) < num(r) ? 1 : 0;
          case '>': return num(l) > num(r) ? 1 : 0;
          case '<=': return num(l) <= num(r) ? 1 : 0;
          case '>=': return num(l) >= num(r) ? 1 : 0;
        }
      }
    }
    return 0;
  }
  const num = (v) => typeof v === 'number' ? v : (parseFloat(v) || 0);
  const truthy = (v) => typeof v === 'number' ? v !== 0 : !!v && v !== '0';

  // ---------------------------------------------------------------- schema
  const ENTITY_KEYS = ['prefab', 'name', 'shape', 'r', 'w', 'h', 'color', 'color2', 'outline', 'text', 'size', 'font', 'align', 'glyph', 'tags', 'behaviors', 'x', 'y', 'vx', 'vy', 'rot', 'spin', 'scale', 'alpha', 'z', 'data', 'button', 'go', 'do', 'style', 'radius', 'rows', 'palette', 'px', 'hidden', 'points', 'thickness', 'gloss', 'shadow', 'face'];
  const SHAPES = ['circle', 'rect', 'round', 'pill', 'star', 'text', 'sprite', 'ring', 'triangle', 'diamond', 'heart'];
  const BEHAVIORS = {
    keys: ['speed', 'axis', 'accel'],
    pointer: ['axis', 'ease'],
    fall: ['speed'],
    gravity: ['g'],
    friction: ['k'],
    bounce: ['walls', 'restitution', 'floor'],
    clamp: [],
    wrap: [],
    spin: ['speed'],
    pulse: ['amount', 'speed'],
    bob: ['amount', 'speed'],
    lifetime: ['ms'],
    patrol: ['speed', 'min', 'max', 'axis'],
    follow: ['target', 'speed'],
    fling: ['power', 'max', 'once', 'mode'],
    jump: ['speed', 'floor', 'g'],
    shooter: ['prefab', 'key', 'cooldown', 'vy', 'vx', 'dy', 'auto'],
    solid: ['restitution'],
    body: ['restitution'],
    fade: ['ms'],
  };
  const TRIGGERS = ['start', 'every', 'after', 'collide', 'key', 'click', 'release', 'when', 'offscreen', 'fling', 'stop'];
  const ACTIONS = ['go', 'set', 'add', 'spawn', 'destroy', 'sound', 'shake', 'pop', 'float', 'place', 'push', 'stopmove', 'log', 'tag', 'untag', 'hide', 'show', 'flash', 'win', 'lose'];
  const BACKGROUNDS = ['sky', 'sunburst', 'night', 'court', 'grass', 'candy', 'ocean', 'arcade', 'plain'];

  // ---------------------------------------------------------------- check (validator)
  function check(spec) {
    const errors = [], warnings = [];
    const E = (where, msg) => errors.push(`${where}: ${msg}`);
    const Wn = (where, msg) => warnings.push(`${where}: ${msg}`);
    if (typeof spec === 'string') { try { spec = JSON.parse(spec); } catch (e) { return { ok: false, errors: [`The file is not valid JSON: ${e.message}`], warnings }; } }
    if (!spec || typeof spec !== 'object') return { ok: false, errors: ['The game must be a JSON object.'], warnings };
    const TOP = ['popcade', 'title', 'size', 'seed', 'start', 'vars', 'sounds', 'prefabs', 'scenes', 'tests', 'font', 'notes', 'author'];
    for (const k of Object.keys(spec)) if (!TOP.includes(k)) E(k, `unknown top-level key.${suggest(k, TOP)}`);
    if (spec.popcade !== VERSION) Wn('popcade', `set "popcade": ${VERSION} so readers know the format version.`);
    if (!spec.scenes || typeof spec.scenes !== 'object' || !Object.keys(spec.scenes).length) { E('scenes', 'a game needs at least one scene, e.g. "scenes": {"game": {"entities": []}}'); return { ok: false, errors, warnings }; }
    const sceneNames = Object.keys(spec.scenes);
    if (spec.start && !sceneNames.includes(spec.start)) E('start', `no scene called "${spec.start}".${suggest(spec.start, sceneNames)}`);
    if (spec.size && !(Array.isArray(spec.size) && spec.size.length === 2 && spec.size.every(n => n >= 64 && n <= 2000))) E('size', 'use [width, height] in pixels, e.g. [640, 480]');
    const prefabs = spec.prefabs || {};
    const prefabNames = Object.keys(prefabs);
    const tagSet = new Set(prefabNames);
    const sounds = Object.keys(spec.sounds || {});
    const vars = new Set(Object.keys(spec.vars || {}));
    for (const [n, p] of Object.entries(prefabs)) for (const t of (p.tags || [])) tagSet.add(t);
    for (const sc of Object.values(spec.scenes)) for (const e of (sc.entities || [])) { (e.tags || []).forEach(t => tagSet.add(t)); if (e.name) tagSet.add(e.name); }
    const exprOk = (where, v) => { if (typeof v === 'number') return; try { parseExpr(v); } catch (e) { E(where, e.detail || e.message); } };
    function checkEntity(e, where, isPrefab) {
      if (!e || typeof e !== 'object') { E(where, 'must be an object'); return; }
      for (const k of Object.keys(e)) if (!ENTITY_KEYS.includes(k)) E(`${where}.${k}`, `unknown key.${suggest(k, ENTITY_KEYS)}`);
      if (e.prefab && !prefabs[e.prefab]) E(`${where}.prefab`, `no prefab called "${e.prefab}".${suggest(e.prefab, prefabNames)}`);
      const shape = e.shape || (e.prefab && prefabs[e.prefab] && prefabs[e.prefab].shape) || (e.text !== undefined ? 'text' : e.button ? 'pill' : e.rows ? 'sprite' : null);
      if (!shape && !isPrefab) E(where, 'needs a "shape", a "prefab", a "text" or a "button"');
      if (e.shape && !SHAPES.includes(e.shape)) E(`${where}.shape`, `unknown shape "${e.shape}".${suggest(e.shape, SHAPES)}`);
      if (e.shape === 'sprite' && (!Array.isArray(e.rows) || !e.palette)) E(where, 'a sprite needs "rows" (array of strings) and "palette" ({"a": "#ff0000"})');
      for (const k of ['x', 'y', 'vx', 'vy', 'r', 'w', 'h', 'rot', 'spin', 'scale', 'alpha', 'size']) if (e[k] !== undefined && typeof e[k] !== 'number') exprOk(`${where}.${k}`, e[k]);
      if (e.color !== undefined && !isColor(e.color)) exprOk(`${where}.color`, e.color);
      if (e.tags && !Array.isArray(e.tags)) E(`${where}.tags`, 'must be a list of strings');
      if (e.go && !sceneNames.includes(e.go)) E(`${where}.go`, `no scene called "${e.go}".${suggest(e.go, sceneNames)}`);
      if (e.do) checkActions(e.do, `${where}.do`);
      (e.behaviors || []).forEach((b, i) => {
        const bw = `${where}.behaviors[${i}]`;
        if (!b || !b.type) { E(bw, 'each behavior needs a "type", e.g. {"type": "keys", "speed": 300}'); return; }
        if (!BEHAVIORS[b.type]) { E(`${bw}.type`, `unknown behavior "${b.type}".${suggest(b.type, Object.keys(BEHAVIORS))}`); return; }
        for (const k of Object.keys(b)) if (k !== 'type' && !BEHAVIORS[b.type].includes(k)) E(`${bw}.${k}`, `"${b.type}" has no setting "${k}".${suggest(k, BEHAVIORS[b.type])}`);
        if (b.type === 'shooter' && b.prefab && !prefabs[b.prefab]) E(`${bw}.prefab`, `no prefab called "${b.prefab}".${suggest(b.prefab, prefabNames)}`);
        if (b.key && !KEYS.includes(b.key)) E(`${bw}.key`, `keys are ${KEYS.join(', ')}`);
        for (const k of Object.keys(b)) if (k !== 'type' && typeof b[k] === 'string' && !['axis', 'target', 'prefab', 'key', 'mode', 'auto'].includes(k)) exprOk(`${bw}.${k}`, b[k]);
        if (b.type === 'fling' && b.mode && !['pull', 'push'].includes(b.mode)) E(`${bw}.mode`, 'use "pull" (drag back like a slingshot) or "push" (drag toward the target)');
      });
    }
    function checkActions(list, where) {
      if (!Array.isArray(list)) { E(where, 'must be a list of action strings, e.g. ["add score 1", "sound coin"]'); return; }
      list.forEach((a, i) => {
        const w = `${where}[${i}]`;
        if (typeof a !== 'string') { E(w, 'each action is a string'); return; }
        try {
          const act = parseAction(a);
          if (act.verb === 'go' && !sceneNames.includes(act.arg)) E(w, `no scene called "${act.arg}".${suggest(act.arg, sceneNames)}`);
          if (act.verb === 'spawn' && !prefabs[act.arg]) E(w, `no prefab called "${act.arg}".${suggest(act.arg, prefabNames)}`);
          if (act.verb === 'sound' && !sounds.includes(act.arg)) E(w, `no sound called "${act.arg}".${suggest(act.arg, sounds)}`);
          if ((act.verb === 'set' || act.verb === 'add') && !vars.has(act.arg) && !act.arg.includes('.')) Wn(w, `"${act.arg}" is not listed in "vars"; add it there so it starts with a known value.`);
          for (const v of Object.values(act.opts || {})) exprOk(w, v);
          if (act.expr !== undefined) exprOk(w, act.expr);
        } catch (e) { E(w, e.detail || e.message); }
      });
    }
    prefabNames.forEach(n => checkEntity(prefabs[n], `prefabs.${n}`, true));
    for (const [sn, sc] of Object.entries(spec.scenes)) {
      const SK = ['background', 'entities', 'rules', 'hud', 'music', 'color'];
      for (const k of Object.keys(sc)) if (!SK.includes(k)) E(`scenes.${sn}.${k}`, `unknown scene key.${suggest(k, SK)}`);
      if (sc.background && !BACKGROUNDS.includes(String(sc.background).split(':')[0])) E(`scenes.${sn}.background`, `unknown background.${suggest(String(sc.background).split(':')[0], BACKGROUNDS)} Colours go after colons, e.g. "sunburst:#ffcc00:#ff7a00".`);
      (sc.entities || []).forEach((e, i) => checkEntity(e, `scenes.${sn}.entities[${i}]`));
      (sc.hud || []).forEach((h, i) => { if (typeof h !== 'string') E(`scenes.${sn}.hud[${i}]`, 'hud items are strings like "Score: {score}"'); else templateNames(h).forEach(x => exprOk(`scenes.${sn}.hud[${i}]`, x)); });
      (sc.rules || []).forEach((r, i) => {
        const w = `scenes.${sn}.rules[${i}]`;
        const RK = ['on', 'do', 'if', 'once', 'note'];
        for (const k of Object.keys(r)) if (!RK.includes(k)) E(`${w}.${k}`, `unknown rule key.${suggest(k, RK)}`);
        if (!r.on) { E(w, 'needs "on", e.g. "on": "collide player coin"'); return; }
        try {
          const tr = parseTrigger(r.on);
          for (const tg of tr.tags || []) if (!tagSet.has(tg)) E(`${w}.on`, `no prefab, name or tag called "${tg}".${suggest(tg, tagSet)}`);
          if (tr.key && !KEYS.includes(tr.key)) E(`${w}.on`, `keys are ${KEYS.join(', ')}`);
          if (tr.expr) exprOk(`${w}.on`, tr.expr);
        } catch (e) { E(`${w}.on`, e.detail || e.message); }
        if (r.if !== undefined) exprOk(`${w}.if`, r.if);
        checkActions(r.do, `${w}.do`);
      });
    }
    for (const [n, s] of Object.entries(spec.sounds || {})) { try { parseSound(s); } catch (e) { E(`sounds.${n}`, e.message); } }
    (spec.tests || []).forEach((t, i) => {
      const w = `tests[${i}]`;
      if (t.scene && !sceneNames.includes(t.scene)) E(`${w}.scene`, `no scene called "${t.scene}".${suggest(t.scene, sceneNames)}`);
      try { parseScript(t.input || ''); } catch (e) { E(`${w}.input`, e.message); }
      (t.expect || []).forEach((x, j) => exprOk(`${w}.expect[${j}]`, x));
    });
    return { ok: !errors.length, errors, warnings };
  }
  function templateNames(s) { return [...String(s).matchAll(/\{([^}]+)\}/g)].map(m => m[1]); }

  // ---------------------------------------------------------------- rule parsing
  function parseTrigger(on) {
    const s = String(on).trim(), [w, ...rest] = s.split(/\s+/), lw = w.toLowerCase();
    if (!TRIGGERS.includes(lw)) throw new PopError(`unknown trigger "${w}".${suggest(lw, TRIGGERS)} Examples: "start", "every 1000", "collide player coin", "key action", "click button", "when score >= 10".`);
    switch (lw) {
      case 'start': return { kind: 'start' };
      case 'every': case 'after': { const ms = Number(rest[0]); if (!(ms > 0)) throw new PopError(`"${lw}" needs milliseconds, e.g. "${lw} 1000"`); return { kind: lw, ms }; }
      case 'collide': if (rest.length !== 2) throw new PopError('use "collide <tag> <tag>", e.g. "collide player coin"'); return { kind: 'collide', tags: rest };
      case 'key': return { kind: 'key', key: (rest[0] || '').toLowerCase() };
      case 'click': return { kind: 'click', tags: rest.length ? [rest[0]] : [] };
      case 'release': return { kind: 'release' };
      case 'when': if (!rest.length) throw new PopError('use "when <condition>", e.g. "when time <= 0"'); return { kind: 'when', expr: rest.join(' ') };
      case 'offscreen': if (rest.length !== 1) throw new PopError('use "offscreen <tag>"'); return { kind: 'offscreen', tags: rest };
      case 'fling': return { kind: 'fling', tags: rest.length ? [rest[0]] : [] };
      case 'stop': if (rest.length !== 1) throw new PopError('use "stop <tag>" (fires when a moving thing comes to rest)'); return { kind: 'stop', tags: rest };
    }
  }
  // "spawn coin x=rand(20,600) y=-10" -> {verb, arg, opts}
  function parseAction(a) {
    const s = String(a).trim();
    const m = s.match(/^(\w+)\s*(.*)$/);
    if (!m) throw new PopError(`empty action`);
    const verb = m[1].toLowerCase(), rest = m[2].trim();
    if (!ACTIONS.includes(verb)) throw new PopError(`unknown action "${m[1]}".${suggest(verb, ACTIONS)}`);
    const words = splitTop(rest);
    const opts = {}; const plain = [];
    for (const wd of words) { const kv = wd.match(/^([a-z]+)=(.+)$/i); if (kv) opts[kv[1].toLowerCase()] = kv[2]; else plain.push(wd); }
    switch (verb) {
      case 'go': if (!plain[0]) throw new PopError('use "go <scene>"'); return { verb, arg: plain[0] };
      case 'set': case 'add': if (plain.length < 2) throw new PopError(`use "${verb} <name> <value>", e.g. "${verb} score 1"`); return { verb, arg: plain[0], expr: plain.slice(1).join(' ') };
      case 'spawn': if (!plain[0]) throw new PopError('use "spawn <prefab> x=.. y=.."'); return { verb, arg: plain[0], opts };
      case 'destroy': case 'pop': case 'hide': case 'show': case 'stopmove': case 'flash': return { verb, arg: plain[0] || 'self', opts };
      case 'sound': if (!plain[0]) throw new PopError('use "sound <name>"'); return { verb, arg: plain[0] };
      case 'shake': return { verb, expr: plain[0] || '300' };
      case 'float': { const tm = rest.match(/^(["'])(.*?)\1\s*(.*)$/); if (!tm) throw new PopError('use float "text" [self|other], e.g. float "+1" other'); return { verb, text: tm[2], arg: (tm[3] || 'self').trim() || 'self' }; }
      case 'place': return { verb, arg: plain[0] || 'self', opts };
      case 'push': return { verb, arg: plain[0] || 'self', opts };
      case 'tag': case 'untag': return { verb, arg: plain[0] || 'self', tag: plain[1] };
      case 'log': return { verb, text: rest.replace(/^["']|["']$/g, '') };
      case 'win': case 'lose': return { verb, arg: plain[0] };
    }
    return { verb, arg: plain[0], opts };
  }
  function splitTop(s) { // split on spaces outside parentheses and quotes
    const out = []; let cur = '', depth = 0, q = null;
    for (const c of s) {
      if (q) { cur += c; if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if (c === '(') depth++; if (c === ')') depth--;
      if (c === ' ' && depth === 0) { if (cur) out.push(cur); cur = ''; } else cur += c;
    }
    if (cur) out.push(cur);
    return out;
  }
  // "square 880 1320 /80" or {wave, notes, ms}
  function parseSound(s) {
    if (s && typeof s === 'object') return { wave: s.wave || 'square', notes: (s.notes || [440]).map(Number), ms: s.ms || 100, vol: s.vol ?? 40 };
    const parts = String(s).trim().split(/\s+/);
    const waves = ['square', 'sine', 'triangle', 'sawtooth', 'noise'];
    if (!waves.includes(parts[0])) throw new Error(`sound must start with one of ${waves.join(', ')}, e.g. "square 880 1320 /80"`);
    let ms = 100; const notes = [];
    for (const p of parts.slice(1)) { if (p.startsWith('/')) ms = Number(p.slice(1)) || 100; else if (!isNaN(Number(p))) notes.push(Number(p)); else throw new Error(`"${p}" is not a note in Hz or a /length`); }
    return { wave: parts[0], notes: notes.length ? notes : [440], ms, vol: 40 };
  }
  // input scripts for tests and the CLI: "wait 30; hold right 20; press action; click 320 240; drag 100 400 160 300 12"
  function parseScript(src) {
    const steps = [];
    for (const raw of String(src).split(/[;\n]/)) {
      const s = raw.trim(); if (!s) continue;
      const p = s.split(/\s+/), cmd = p[0].toLowerCase(), n = (i) => { const v = Number(p[i]); if (isNaN(v)) throw new Error(`"${s}": expected a number at "${p[i] ?? '(nothing)'}"`); return v; };
      if (cmd === 'wait') steps.push({ cmd, frames: n(1) });
      else if (cmd === 'hold' || cmd === 'press') { if (!KEYS.includes(p[1])) throw new Error(`"${s}": keys are ${KEYS.join(', ')}`); steps.push({ cmd, key: p[1], frames: cmd === 'press' ? 1 : n(2) }); }
      else if (cmd === 'click') steps.push({ cmd, x: n(1), y: n(2) });
      else if (cmd === 'move') steps.push({ cmd, x: n(1), y: n(2) });
      else if (cmd === 'drag') steps.push({ cmd, x: n(1), y: n(2), x2: n(3), y2: n(4), frames: p[5] ? n(5) : 10 });
      else if (cmd === 'seconds') steps.push({ cmd: 'wait', frames: Math.round(n(1) * 60) });
      else throw new Error(`"${s}": steps are wait N, seconds N, hold <key> N, press <key>, click X Y, move X Y, drag X1 Y1 X2 Y2 [frames]`);
    }
    return steps;
  }

  // ---------------------------------------------------------------- the game
  class Game {
    constructor(spec, opts = {}) {
      if (typeof spec === 'string') spec = JSON.parse(spec);
      const res = check(spec);
      if (!res.ok) { const e = new PopError('the game has problems:\n- ' + res.errors.join('\n- ')); e.errors = res.errors; throw e; }
      this.spec = spec;
      this.warnings = res.warnings;
      this.W = (spec.size || [640, 480])[0]; this.H = (spec.size || [640, 480])[1];
      this.rand = mulberry32(opts.seed ?? spec.seed ?? 1);
      this.vars = JSON.parse(JSON.stringify(spec.vars || {}));
      this.frame = 0;
      this.events = [];
      this.onEvent = opts.onEvent || null;
      this.onSound = opts.onSound || null;
      this.keys = Object.fromEntries(KEYS.map(k => [k, false]));
      this.prevKeys = { ...this.keys };
      this.ptr = { x: this.W / 2, y: this.H / 2, down: false, was: false };
      this.nextId = 1;
      this.fx = []; // particles and floating text (visual only, still deterministic)
      this.shakeUntil = 0;
      this.go(spec.start || Object.keys(spec.scenes)[0], true);
    }

    log(type, text, data) {
      const ev = { f: this.frame, type, text, ...data };
      this.events.push(ev);
      if (this.events.length > 5000) this.events.splice(0, 1000);
      if (this.onEvent) this.onEvent(ev);
    }

    // ---- scenes and entities
    go(name, first) {
      if (!this.spec.scenes[name]) throw new PopError(`no scene called "${name}"`);
      this.scene = name;
      this.sceneData = this.spec.scenes[name];
      this.ents = [];
      this.sceneFrame = 0;
      this.timers = (this.sceneData.rules || []).map(() => ({ next: null, fired: false, was: 0 }));
      this.pairs = new Set();
      this.fx = [];
      this.aim = null;
      for (const e of (this.sceneData.entities || [])) this.spawn(e);
      this.log('scene', `${first ? 'starts in' : 'goes to'} scene "${name}"`, { scene: name });
      this.pendingStart = true;
    }
    resolve(def) {
      const base = def.prefab ? this.spec.prefabs[def.prefab] : {};
      return { ...base, ...def, tags: [...(base.tags || []), ...(def.tags || [])], behaviors: [...(base.behaviors || []), ...(def.behaviors || [])] };
    }
    spawn(def, extra = {}, ctxEnt = null) {
      const d = this.resolve(def);
      const env = this.env(ctxEnt, null);
      const ev = (v, dflt) => v === undefined ? dflt : typeof v === 'number' ? v : num(evalExpr(parseExpr(v), env));
      const shape = d.shape || (d.text !== undefined ? 'text' : d.button ? 'pill' : d.rows ? 'sprite' : 'rect');
      const e = {
        id: this.nextId++, name: def.name || def.prefab || (d.button ? 'button' : d.text !== undefined ? 'text' : shape),
        prefab: def.prefab || null, shape, tags: new Set([...(d.tags || [])]),
        x: ev(d.x, this.W / 2), y: ev(d.y, this.H / 2), vx: ev(d.vx, 0), vy: ev(d.vy, 0),
        r: ev(d.r, shape === 'circle' || shape === 'star' || shape === 'ring' || shape === 'heart' ? 20 : undefined),
        w: ev(d.w, undefined), h: ev(d.h, undefined),
        rot: ev(d.rot, 0), spin: ev(d.spin, 0), scale: ev(d.scale, 1), alpha: ev(d.alpha, 1), z: d.z || 0,
        color: d.color === undefined ? (shape === 'text' ? '#ffffff' : '#ff7a1a') : isColor(d.color) ? d.color : String(evalExpr(parseExpr(d.color), env)),
        color2: d.color2, outline: d.outline, text: d.text, size: ev(d.size, 24), font: d.font, align: d.align, style: d.style,
        radius: d.radius, rows: d.rows, palette: d.palette, px: d.px || 4, points: d.points, thickness: d.thickness, gloss: d.gloss, shadow: d.shadow, face: d.face,
        glyph: d.glyph || (def.prefab || d.button || shape || '?')[0], hidden: !!d.hidden,
        button: d.button, goTo: d.go, actions: d.do, behaviors: d.behaviors.map(b => ({ ...b })),
        data: { ...(d.data || {}) }, born: this.frame, dead: false, home: null, flung: false, flash: 0,
      };
      if (e.name) e.tags.add(e.name);
      if (e.prefab) e.tags.add(e.prefab);
      if (e.button) { e.tags.add('button'); if (e.w === undefined) e.w = Math.max(140, String(e.button).length * 18 + 60); if (e.h === undefined) e.h = 54; }
      if (shape === 'sprite') { e.w = Math.max(...e.rows.map(r => r.length)) * e.px; e.h = e.rows.length * e.px; }
      if (shape === 'text') { const len = String(e.text).length; e.w = e.w ?? len * e.size * 0.6; e.h = e.h ?? e.size * 1.2; }
      if (e.r !== undefined && e.w === undefined) { e.w = e.r * 2; e.h = e.r * 2; }
      if (e.w === undefined) e.w = 40; if (e.h === undefined) e.h = e.w;
      if (e.r === undefined) e.r = Math.min(e.w, e.h) / 2;
      for (const [k, v] of Object.entries(extra)) e[k] = v;
      e.home = { x: e.x, y: e.y };
      this.ents.push(e);
      return e;
    }
    byTag(tag) { return this.ents.filter(e => !e.dead && e.tags.has(tag)); }

    // ---- expression environment
    env(self, other) {
      const G = this;
      return {
        rand: this.rand,
        count: (tag) => G.byTag(tag).length,
        lookup(name) {
          const [head, prop] = name.split('.');
          const lh = head.toLowerCase();
          if ((lh === 'self' || lh === 'other') && prop) {
            const e = lh === 'self' ? self : other;
            if (!e) return 0;
            if (prop in e.data) return e.data[prop];
            if (prop === 'speed') return Math.hypot(e.vx, e.vy);
            return e[prop] ?? 0;
          }
          if (lh === 'mouse' && prop) return prop === 'x' ? G.ptr.x : prop === 'y' ? G.ptr.y : G.ptr.down ? 1 : 0;
          if (lh === 'key' && prop) return G.keys[prop] ? 1 : 0;
          if (lh === 'width') return G.W;
          if (lh === 'height') return G.H;
          if (lh === 'frame') return G.frame;
          if (lh === 'seconds') return G.sceneFrame / 60;
          if (lh === 'scene') return G.scene;
          if (head in G.vars) return G.vars[head];
          if (prop) { // "basket.x": the first thing with that name or tag
            const e = G.byTag(head)[0];
            if (!e) return 0;
            if (prop in e.data) return e.data[prop];
            if (prop === 'speed') return Math.hypot(e.vx, e.vy);
            return e[prop] ?? 0;
          }
          return 0;
        },
      };
    }
    ev(expr, self, other) { return typeof expr === 'number' ? expr : evalExpr(parseExpr(expr), this.env(self, other)); }

    // ---- input
    setKey(k, down) { if (KEYS.includes(k)) this.keys[k] = !!down; }
    pointer(x, y, down) { this.ptr.x = x; this.ptr.y = y; if (down !== undefined) this.ptr.down = !!down; }

    // ---- actions
    target(word, self, other) {
      if (!word || word === 'self') return self ? [self] : [];
      if (word === 'other') return other ? [other] : [];
      if (word === 'all') return this.ents.filter(e => !e.dead);
      return this.byTag(word);
    }
    run(actions, self, other) {
      for (const a of actions || []) {
        if (this.switching) return;
        const act = parseAction(a);
        switch (act.verb) {
          case 'go': this.switching = act.arg; return;
          case 'set': case 'add': {
            const v = this.ev(act.expr, self, other);
            const [h, p] = act.arg.split('.');
            if ((h === 'self' || h === 'other') && p) {
              const e = h === 'self' ? self : other; if (!e) break;
              const cur = p in e.data ? e.data : (p in e ? e : e.data);
              cur[p] = act.verb === 'add' ? num(cur[p]) + num(v) : v;
            } else {
              const before = this.vars[act.arg];
              this.vars[act.arg] = act.verb === 'add' ? num(before) + num(v) : v;
              if (before !== this.vars[act.arg]) this.log('var', `${act.arg} ${before ?? '(unset)'} -> ${round2(num(this.vars[act.arg])) === this.vars[act.arg] || typeof this.vars[act.arg] !== 'number' ? this.vars[act.arg] : round2(this.vars[act.arg])}`, { name: act.arg, value: this.vars[act.arg] });
            }
            break;
          }
          case 'spawn': {
            const extra = {};
            const env = this.env(self, other);
            for (const [k, v] of Object.entries(act.opts)) extra[k] = k === 'color' && isColor(v) ? v : evalExpr(parseExpr(v), env);
            const e = this.spawn({ prefab: act.arg }, extra, self);
            if (extra.x !== undefined || extra.y !== undefined) e.home = { x: e.x, y: e.y };
            this.log('spawn', `spawned ${act.arg}#${e.id} at (${Math.round(e.x)}, ${Math.round(e.y)})`, { id: e.id });
            break;
          }
          case 'destroy': for (const e of this.target(act.arg, self, other)) { if (!e.dead) { e.dead = true; this.log('destroy', `${e.name}#${e.id} removed`, { id: e.id }); } } break;
          case 'sound': this.log('sound', `sound ${act.arg}`); if (this.onSound) this.onSound(parseSound(this.spec.sounds[act.arg])); break;
          case 'shake': this.shakeUntil = this.frame + Math.round(num(this.ev(act.expr, self, other)) / 1000 * 60); break;
          case 'pop': for (const e of this.target(act.arg, self, other)) this.burst(e.x, e.y, e.color); break;
          case 'float': for (const e of this.target(act.arg, self, other)) this.fx.push({ kind: 'text', x: e.x, y: e.y - 10, text: this.template(act.text, self, other), life: 50, max: 50, color: '#fff' }); break;
          case 'place': for (const e of this.target(act.arg, self, other)) { e.x = act.opts.x !== undefined ? num(this.ev(act.opts.x, e, other)) : e.home.x; e.y = act.opts.y !== undefined ? num(this.ev(act.opts.y, e, other)) : e.home.y; e.vx = 0; e.vy = 0; e.flung = false; e.rot = 0; } break;
          case 'push': for (const e of this.target(act.arg, self, other)) { if (act.opts.vx !== undefined) e.vx = num(this.ev(act.opts.vx, e, other)); if (act.opts.vy !== undefined) e.vy = num(this.ev(act.opts.vy, e, other)); } break;
          case 'stopmove': for (const e of this.target(act.arg, self, other)) { e.vx = 0; e.vy = 0; } break;
          case 'hide': for (const e of this.target(act.arg, self, other)) e.hidden = true; break;
          case 'show': for (const e of this.target(act.arg, self, other)) e.hidden = false; break;
          case 'flash': for (const e of this.target(act.arg, self, other)) e.flash = 12; break;
          case 'tag': for (const e of this.target(act.arg, self, other)) e.tags.add(act.tag); break;
          case 'untag': for (const e of this.target(act.arg, self, other)) e.tags.delete(act.tag); break;
          case 'log': this.log('note', this.template(act.text, self, other)); break;
          case 'win': case 'lose': this.log(act.verb, act.verb === 'win' ? 'player wins' : 'player loses'); if (act.arg) this.switching = act.arg; break;
        }
      }
    }
    burst(x, y, color) {
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + this.rand() * 0.4, s = 90 + this.rand() * 140; this.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 30, max: 30, color: i % 3 ? color : '#ffffff' }); }
    }
    template(s, self, other) {
      return String(s).replace(/\{([^}]+)\}/g, (_, ex) => {
        const v = this.ev(ex, self, other);
        return typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v);
      });
    }

    // ---- one frame of simulation
    step(n = 1) { for (let i = 0; i < n; i++) this.tick(); }
    tick() {
      const G = this;
      if (this.pendingStart) { this.pendingStart = false; this.rules('start'); this.applySwitch(); }
      const pressed = (k) => this.keys[k] && !this.prevKeys[k];
      const ptrPressed = this.ptr.down && !this.ptr.was, ptrReleased = !this.ptr.down && this.ptr.was;

      // behaviors
      for (const e of this.ents) {
        if (e.dead) continue;
        for (const b of e.behaviors) {
          const P = (k, d) => b[k] === undefined ? d : typeof b[k] === 'number' ? b[k] : num(this.ev(b[k], e));
          switch (b.type) {
            case 'keys': {
              const sp = P('speed', 260), ax = b.axis || 'x';
              let dx = 0, dy = 0;
              if (ax.includes('x')) dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
              if (ax.includes('y')) dy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
              if (dx || ax.includes('x')) e.vx = dx * sp;
              if (dy || ax.includes('y')) e.vy = ax.includes('y') ? dy * sp : e.vy;
              if (dx || dy) e.data.ptrMoved = 0;
              break;
            }
            case 'pointer': {
              if (!this.ptrMovedFrame) break;
              const ease = P('ease', 1), ax = b.axis || 'x';
              if (ax.includes('x')) e.x += (this.ptr.x - e.x) * Math.min(1, ease);
              if (ax.includes('y')) e.y += (this.ptr.y - e.y) * Math.min(1, ease);
              if (b.axis !== 'xy' && !e.behaviors.some(o => o.type === 'keys')) { /* pointer only */ }
              break;
            }
            case 'fall': if (!e.data._fell) { e.vy = P('speed', 150); e.data._fell = 1; } break;
            case 'gravity': if (!e.data.held) e.vy += P('g', 900) * DT; break;
            case 'friction': { const k = P('k', 0.98); e.vx *= k; e.vy *= k; break; }
            case 'spin': e.rot += P('speed', 180) * DT; break;
            case 'patrol': {
              const sp = P('speed', 80), ax = b.axis || 'x', lo = P('min', 0), hi = P('max', ax === 'x' ? this.W : this.H);
              if (!e.data._dir) e.data._dir = 1;
              if (ax === 'x') { e.vx = sp * e.data._dir; if (e.x > hi) e.data._dir = -1; if (e.x < lo) e.data._dir = 1; }
              else { e.vy = sp * e.data._dir; if (e.y > hi) e.data._dir = -1; if (e.y < lo) e.data._dir = 1; }
              break;
            }
            case 'follow': {
              const t = this.byTag(b.target || 'player')[0]; if (!t) break;
              const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 1, sp = P('speed', 80);
              e.vx = dx / d * sp; e.vy = dy / d * sp; break;
            }
            case 'jump': {
              const floor = P('floor', this.H - e.h / 2);
              e.vy += P('g', 1400) * DT;
              const onGround = e.y >= floor - 0.5;
              if (onGround && (pressed('up') || pressed('action'))) { e.vy = -P('speed', 560); this.log('jump', `${e.name}#${e.id} jumps`); }
              break;
            }
            case 'shooter': {
              const key = b.key || 'action', cd = P('cooldown', 300);
              if ((this.keys[key] || b.auto === true || (b.auto === 'pointer' && this.ptr.down)) && this.frame - (e.data._shot ?? -1e9) >= cd / 1000 * 60) {
                e.data._shot = this.frame;
                const s = this.spawn({ prefab: b.prefab }, { x: e.x, y: e.y + P('dy', -e.h / 2) }, e);
                s.vx = P('vx', 0); s.vy = P('vy', -500);
                this.log('spawn', `${e.name}#${e.id} shoots ${b.prefab}#${s.id}`);
              }
              break;
            }
            case 'lifetime': if ((this.frame - e.born) / 60 * 1000 >= P('ms', 1000)) { e.dead = true; } break;
            case 'fade': e.alpha = Math.max(0, 1 - (this.frame - e.born) / 60 * 1000 / P('ms', 1000)); if (e.alpha <= 0) e.dead = true; break;
            case 'fling': {
              if (b.once !== false && e.flung) break;
              const max = P('max', 200), power = P('power', 5);
              if (ptrPressed && !this.aim && hitPoint(e, this.ptr.x, this.ptr.y, 18)) { this.aim = { id: e.id, x0: this.ptr.x, y0: this.ptr.y }; e.data.held = 1; e.vx = 0; e.vy = 0; }
              if (this.aim && this.aim.id === e.id) {
                const pushMode = b.mode === 'push';
                let dx = (this.aim.x0 - this.ptr.x) * (pushMode ? -1 : 1), dy = (this.aim.y0 - this.ptr.y) * (pushMode ? -1 : 1); const d = Math.hypot(dx, dy);
                if (d > max) { dx *= max / d; dy *= max / d; }
                this.aim.dx = dx; this.aim.dy = dy; this.aim.power = power;
                if (ptrReleased) {
                  this.aim = null; e.data.held = 0;
                  if (Math.hypot(dx, dy) > 8) { e.vx = dx * power; e.vy = dy * power; e.flung = true; this.log('fling', `${e.name}#${e.id} flung at (${Math.round(e.vx)}, ${Math.round(e.vy)}) px/s`, { id: e.id }); this.fireTagged('fling', e); }
                }
              }
              break;
            }
          }
        }
      }
      this.ptrMovedFrame = false;

      // move
      for (const e of this.ents) { if (e.dead || e.data.held) continue; e.x += e.vx * DT; e.y += e.vy * DT; e.rot += e.spin * DT; if (e.flash > 0) e.flash--; }

      // solids: dynamic bodies bounce off solid things
      const bodies = this.ents.filter(e => !e.dead && e.behaviors.some(b => b.type === 'body'));
      const solids = this.ents.filter(e => !e.dead && e.behaviors.some(b => b.type === 'solid'));
      for (const b of bodies) for (const s of solids) if (b !== s) collideSolid(b, s, b.behaviors.find(x => x.type === 'body').restitution ?? 0.6);

      // world edges
      for (const e of this.ents) {
        if (e.dead) continue;
        for (const b of e.behaviors) {
          if (b.type === 'bounce') {
            const res = b.restitution ?? 1, hw = e.w / 2 * e.scale, hh = e.h / 2 * e.scale;
            if (b.walls !== false) {
              if (e.x < hw) { e.x = hw; e.vx = Math.abs(e.vx) * res; }
              if (e.x > this.W - hw) { e.x = this.W - hw; e.vx = -Math.abs(e.vx) * res; }
              if (e.y < hh) { e.y = hh; e.vy = Math.abs(e.vy) * res; }
            }
            if (b.floor !== false && e.y > this.H - hh) { e.y = this.H - hh; e.vy = -Math.abs(e.vy) * res; e.vx *= 0.92; if (Math.abs(e.vy) < 40) e.vy = 0; }
          }
          if (b.type === 'clamp') { const hw = e.w / 2 * e.scale, hh = e.h / 2 * e.scale; e.x = Math.max(hw, Math.min(this.W - hw, e.x)); e.y = Math.max(hh, Math.min(this.H - hh, e.y)); }
          if (b.type === 'wrap') { if (e.x < -e.w / 2) e.x += this.W + e.w; if (e.x > this.W + e.w / 2) e.x -= this.W + e.w; if (e.y < -e.h / 2) e.y += this.H + e.h; if (e.y > this.H + e.h / 2) e.y -= this.H + e.h; }
          if (b.type === 'jump') { const floor = b.floor === undefined ? this.H - e.h / 2 : num(this.ev(b.floor, e)); if (e.y > floor) { e.y = floor; e.vy = 0; } }
          if (b.type === 'pulse') e.scale = 1 + Math.sin(this.frame / 60 * (b.speed ?? 4)) * (b.amount ?? 0.06);
          if (b.type === 'bob') e.y = e.home.y + Math.sin(this.frame / 60 * (b.speed ?? 3)) * (b.amount ?? 6);
        }
        // "stop" trigger: something that was moving has come to rest
        const moving = Math.hypot(e.vx, e.vy) > 12;
        if (e.data._moving && !moving && e.flung) { e.vx = 0; e.vy = 0; this.fireTagged('stop', e); }
        e.data._moving = moving ? 1 : 0;
      }

      // pointer clicks on buttons and things
      if (ptrPressed) {
        const hit = this.ents.filter(e => !e.dead && !e.hidden && hitPoint(e, this.ptr.x, this.ptr.y)).sort((a, b) => b.z - a.z || b.id - a.id)[0];
        this.clicked = hit || null;
        if (hit && hit.button) {
          this.log('click', `clicked button "${hit.button}"`);
          if (hit.actions) this.run(hit.actions, hit, null);
          if (hit.goTo && !this.switching) this.switching = hit.goTo;
        }
        this.rules('click', { ent: hit });
      }
      if (ptrReleased) this.rules('release');

      // rules
      this.rules('tick', { pressed });
      this.applySwitch();

      // tidy
      this.ents = this.ents.filter(e => !e.dead);
      for (const f of this.fx) { f.life--; if (f.kind === 'spark') { f.x += f.vx * DT; f.y += f.vy * DT; f.vy += 300 * DT; } else f.y -= 0.6; }
      this.fx = this.fx.filter(f => f.life > 0);
      this.prevKeys = { ...this.keys };
      this.ptr.was = this.ptr.down;
      this.frame++; this.sceneFrame++;
    }
    applySwitch() { if (this.switching) { const s = this.switching; this.switching = null; this.go(s); } }
    fireTagged(kind, e) {
      (this.sceneData.rules || []).forEach((r) => {
        const tr = parseTrigger(r.on);
        if (tr.kind === kind && (!tr.tags.length || e.tags.has(tr.tags[0]))) this.fire(r, e, null);
      });
    }
    fire(rule, self, other) {
      if (rule.if !== undefined && !truthy(this.ev(rule.if, self, other))) return;
      this.run(rule.do, self, other);
    }
    rules(phase, info = {}) {
      const rules = this.sceneData.rules || [];
      for (let i = 0; i < rules.length; i++) {
        if (this.switching) return;
        const r = rules[i], tr = parseTrigger(r.on), tm = this.timers[i];
        if (r.once && tm.fired) continue;
        const done = () => { tm.fired = true; };
        if (phase === 'start') { if (tr.kind === 'start') { this.fire(r, null, null); done(); } continue; }
        if (phase === 'click') {
          if (tr.kind === 'click' && (!tr.tags.length || (info.ent && info.ent.tags.has(tr.tags[0])))) { this.fire(r, info.ent || null, null); done(); }
          continue;
        }
        if (phase === 'release') { if (tr.kind === 'release') { this.fire(r, null, null); done(); } continue; }
        switch (tr.kind) {
          case 'every': { const fr = Math.max(1, Math.round(tr.ms / 1000 * 60)); if (this.sceneFrame > 0 && this.sceneFrame % fr === 0) { this.fire(r, null, null); done(); } break; }
          case 'after': if (!tm.fired && this.sceneFrame === Math.round(tr.ms / 1000 * 60)) { this.fire(r, null, null); done(); } break;
          case 'key': if (info.pressed(tr.key)) { this.log('key', `pressed ${tr.key}`); this.fire(r, null, null); done(); } break;
          case 'when': { const v = truthy(this.ev(tr.expr, null, null)) ? 1 : 0; if (v && !tm.was) { this.fire(r, null, null); done(); } tm.was = v; break; }
          case 'offscreen': for (const e of this.byTag(tr.tags[0])) { const m = Math.max(e.w, e.h); if (e.x < -m || e.x > this.W + m || e.y < -m || e.y > this.H + m) { this.log('offscreen', `${e.name}#${e.id} left the screen`); this.fire(r, e, null); if (!this.ents.includes(e) || !e.dead) e.dead = true; } } break;
          case 'collide': {
            const A = this.byTag(tr.tags[0]), B = this.byTag(tr.tags[1]);
            for (const a of A) for (const b of B) {
              if (a === b || a.dead || b.dead) continue;
              const key = a.id + ':' + b.id + ':' + i;
              if (overlap(a, b)) {
                if (!this.pairs.has(key)) { this.pairs.add(key); this.log('collide', `${a.name}#${a.id} touched ${b.name}#${b.id}`); this.fire(r, a, b); done(); }
              } else this.pairs.delete(key);
            }
            break;
          }
        }
      }
    }

    // ---- reading the game, for people and models
    state() {
      const counts = {};
      for (const e of this.ents) counts[e.name] = (counts[e.name] || 0) + 1;
      return {
        scene: this.scene, frame: this.frame, seconds: round2(this.frame / 60), vars: { ...this.vars }, counts,
        entities: this.ents.map(e => ({ id: e.id, name: e.name, x: Math.round(e.x), y: Math.round(e.y), vx: Math.round(e.vx), vy: Math.round(e.vy), tags: [...e.tags].filter(t => t !== e.name) })),
      };
    }
    hud() { return (this.sceneData.hud || []).map(h => this.template(h, null, null)); }
    describe() {
      const s = this.state();
      const lines = [`Scene "${s.scene}" at frame ${s.frame} (${s.seconds}s).`];
      const v = Object.entries(s.vars).map(([k, x]) => `${k}=${typeof x === 'number' ? round2(x) : x}`).join(', ');
      if (v) lines.push(`Vars: ${v}.`);
      lines.push(`On screen: ${Object.entries(s.counts).map(([k, n]) => `${n} ${k}`).join(', ') || 'nothing'}.`);
      const hud = this.hud(); if (hud.length) lines.push(`HUD shows: ${hud.join(' | ')}.`);
      return lines.join(' ');
    }
    ascii(cols = 64, rows = 24) {
      const grid = Array.from({ length: rows }, () => Array(cols).fill(' '));
      const put = (x, y, ch) => { const c = Math.floor(x / this.W * cols), r = Math.floor(y / this.H * rows); if (r >= 0 && r < rows && c >= 0 && c < cols) grid[r][c] = ch; };
      for (const e of [...this.ents].sort((a, b) => a.z - b.z)) {
        if (e.hidden) continue;
        if (e.shape === 'text' || e.button) {
          const t = e.button ? `[${e.button}]` : this.template(e.text, e, null);
          const c0 = Math.floor(e.x / this.W * cols - t.length / 2);
          [...t].forEach((ch, k) => put((c0 + k + 0.5) / cols * this.W, e.y, ch));
          continue;
        }
        const big = e.w / this.W * cols > 2 || e.h / this.H * rows > 2;
        if (big && e.w / this.W * cols < cols * 0.9) {
          for (let x = e.x - e.w / 2; x < e.x + e.w / 2; x += this.W / cols) for (let y = e.y - e.h / 2; y < e.y + e.h / 2; y += this.H / rows) put(x, y, e.glyph);
        } else put(e.x, e.y, e.glyph);
      }
      const border = '+' + '-'.repeat(cols) + '+';
      return [border, ...grid.map(r => '|' + r.join('') + '|'), border].join('\n');
    }
  }

  function hitPoint(e, x, y, pad = 0) {
    const s = e.scale || 1;
    if (e.shape === 'circle' || e.shape === 'star' || e.shape === 'ring' || e.shape === 'heart') return Math.hypot(x - e.x, y - e.y) <= e.r * s + pad;
    return Math.abs(x - e.x) <= e.w * s / 2 + pad && Math.abs(y - e.y) <= e.h * s / 2 + pad;
  }
  const round = (e) => e.shape === 'circle' || e.shape === 'star' || e.shape === 'ring' || e.shape === 'heart';
  function overlap(a, b) {
    const sa = a.scale || 1, sb = b.scale || 1;
    if (round(a) && round(b)) return Math.hypot(a.x - b.x, a.y - b.y) < a.r * sa + b.r * sb;
    if (round(a) || round(b)) {
      const c = round(a) ? a : b, r = round(a) ? b : a, sc = round(a) ? sa : sb, sr = round(a) ? sb : sa;
      const nx = Math.max(r.x - r.w * sr / 2, Math.min(c.x, r.x + r.w * sr / 2)), ny = Math.max(r.y - r.h * sr / 2, Math.min(c.y, r.y + r.h * sr / 2));
      return Math.hypot(c.x - nx, c.y - ny) < c.r * sc;
    }
    return Math.abs(a.x - b.x) * 2 < a.w * sa + b.w * sb && Math.abs(a.y - b.y) * 2 < a.h * sa + b.h * sb;
  }
  // push a moving circle body out of a solid and reflect its velocity
  function collideSolid(b, s, res) {
    const r = b.r * (b.scale || 1);
    let nx, ny, dist;
    if (round(s)) { const dx = b.x - s.x, dy = b.y - s.y; dist = Math.hypot(dx, dy); const min = r + s.r; if (dist >= min || dist === 0) return; nx = dx / dist; ny = dy / dist; b.x = s.x + nx * min; b.y = s.y + ny * min; }
    else {
      const cx = Math.max(s.x - s.w / 2, Math.min(b.x, s.x + s.w / 2)), cy = Math.max(s.y - s.h / 2, Math.min(b.y, s.y + s.h / 2));
      const dx = b.x - cx, dy = b.y - cy; dist = Math.hypot(dx, dy);
      if (dist >= r) return;
      if (dist === 0) { nx = 0; ny = -1; } else { nx = dx / dist; ny = dy / dist; }
      b.x = cx + nx * r; b.y = cy + ny * r;
    }
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + res) * vn * nx; b.vy -= (1 + res) * vn * ny; }
  }

  // ---------------------------------------------------------------- headless runs and tests
  function runScript(game, script, opts = {}) {
    const steps = typeof script === 'string' ? parseScript(script) : script;
    for (const st of steps) {
      if (st.cmd === 'wait') game.step(st.frames);
      else if (st.cmd === 'hold' || st.cmd === 'press') { game.setKey(st.key, true); game.step(st.frames); game.setKey(st.key, false); game.step(1); }
      else if (st.cmd === 'move') { game.pointer(st.x, st.y); game.ptrMovedFrame = true; game.step(1); }
      else if (st.cmd === 'click') { game.pointer(st.x, st.y, true); game.ptrMovedFrame = true; game.step(1); game.pointer(st.x, st.y, false); game.step(1); }
      else if (st.cmd === 'drag') {
        game.pointer(st.x, st.y, true); game.ptrMovedFrame = true; game.step(1);
        for (let k = 1; k <= st.frames; k++) { game.pointer(st.x + (st.x2 - st.x) * k / st.frames, st.y + (st.y2 - st.y) * k / st.frames); game.ptrMovedFrame = true; game.step(1); }
        game.pointer(st.x2, st.y2, false); game.step(1);
      }
      if (opts.maxFrames && game.frame > opts.maxFrames) break;
    }
    return game;
  }
  function runTests(spec) {
    if (typeof spec === 'string') spec = JSON.parse(spec);
    const results = [];
    for (const t of spec.tests || []) {
      const lines = [];
      try {
        const g = new Game(spec, { seed: t.seed });
        if (t.scene && g.scene !== t.scene) { g.go(t.scene); }
        runScript(g, t.input || '');
        const fails = [];
        for (const x of t.expect || []) { if (!truthy(g.ev(x, null, null))) fails.push(x); }
        const ok = !fails.length;
        lines.push(`${ok ? 'PASS' : 'FAIL'} ${t.name || 'test'}${ok ? '' : ` — not true: ${fails.join(' ; ')}`}`);
        if (!ok) lines.push('  ' + g.describe());
        results.push({ name: t.name, ok, fails, text: lines.join('\n'), state: g.state() });
      } catch (e) { results.push({ name: t.name, ok: false, fails: [], text: `FAIL ${t.name || 'test'} — error: ${e.message}` }); }
    }
    return results;
  }
  // compact story of what happened: repeated lines are counted, not repeated
  function summarizeEvents(events, limit = 60) {
    const gen = (ev) => ev.text.replace(/#\d+/g, '#').replace(/\(-?\d+, -?\d+\)/g, '(…)').replace(/-?\d+(\.\d+)? -> -?\d+(\.\d+)?/, 'changed');
    const total = new Map();
    for (const ev of events) if (ev.type !== 'sound') total.set(gen(ev), (total.get(gen(ev)) || 0) + 1);
    const shown = new Map(), out = [];
    let last = null, rep = 0;
    const flush = () => { if (last) out.push(rep > 1 ? `${last.line}  (x${rep}, last at f${last.lastF})` : last.line); };
    for (const ev of events) {
      if (ev.type === 'sound') continue;
      const g = gen(ev), n = total.get(g);
      const s = (shown.get(g) || 0) + 1; shown.set(g, s);
      if (n > 8 && s > 2) continue; // very common lines: show the first two, count the rest below
      if (last && last.generic === g) { rep++; last.lastF = ev.f; continue; }
      flush(); last = { generic: g, line: `f${ev.f}: ${ev.text}`, lastF: ev.f }; rep = 1;
    }
    flush();
    for (const [g, n] of total) if (n > 8) out.push(`(happened ${n} times in all: ${g})`);
    if (out.length > limit) return [...out.slice(0, limit / 2), `… ${out.length - limit} more lines …`, ...out.slice(-limit / 2)];
    return out;
  }

  return { VERSION, Game, check, runScript, runTests, parseExpr, evalExpr, parseAction, parseTrigger, parseSound, parseScript, summarizeEvents, BEHAVIORS, ACTIONS, TRIGGERS, SHAPES, BACKGROUNDS, KEYS, hitPoint };
});
