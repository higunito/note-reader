// ==UserScript==
// @name         note-reader
// @namespace    https://github.com/higunito/note-reader
// @version      0.2.0
// @description  noteの記事ページに、フォントや表示を自由に変えられるリーダー表示を重ねる
// @match        https://note.com/*/n/*
// @updateURL    https://raw.githubusercontent.com/higunito/note-reader/main/dist/note-reader.user.js
// @downloadURL  https://raw.githubusercontent.com/higunito/note-reader/main/dist/note-reader.user.js
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// ==/UserScript==

// 記事本文の抜き出し。noteの仕様変更時はここだけ直す。
const NoteExtract = (() => {
  const ALLOWED = new Set(['P','BR','H1','H2','H3','H4','BLOCKQUOTE','UL','OL','LI','STRONG','B','EM','I','A','FIGURE','FIGCAPTION','IMG','PRE','CODE','HR','DIV','SPAN','S']);
  const ATTRS = { A: ['href'], IMG: ['src', 'alt'] };

  function sanitize(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    (function walk(node) {
      for (const el of [...node.children]) {
        if (!ALLOWED.has(el.tagName)) { el.remove(); continue; }
        const keep = ATTRS[el.tagName] || [];
        for (const a of [...el.attributes]) if (!keep.includes(a.name)) el.removeAttribute(a.name);
        for (const k of keep) {
          const v = el.getAttribute(k) || '';
          if (/^\s*(javascript|data):/i.test(v)) el.removeAttribute(k);
        }
        if (el.tagName === 'A') { el.target = '_blank'; el.rel = 'noopener noreferrer'; }
        walk(el);
      }
    })(doc.body);
    return doc.body.innerHTML;
  }

  function getKey() {
    const m = location.pathname.match(/\/n\/([a-z0-9]+)/i);
    return m && m[1];
  }

  async function fromApi(key) {
    const res = await fetch(`https://note.com/api/v3/notes/${key}`, { credentials: 'include' });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const d = (await res.json()).data;
    return {
      title: d.name,
      author: d.user && (d.user.nickname || d.user.urlname),
      body: sanitize(d.body || ''),
      eyecatch: d.eyecatch || null,
    };
  }

  function fromDom() {
    const el = document.querySelector('.note-common-styles__textnote-body, [class*="textnote-body"]');
    if (!el) throw new Error('本文が見つかりません');
    const h1 = document.querySelector('h1');
    return { title: h1 ? h1.textContent : document.title, author: '', body: sanitize(el.innerHTML), eyecatch: null };
  }

  async function extract() {
    const key = getKey();
    try { return await fromApi(key); }
    catch (e) { console.warn('[note-reader] API失敗、DOMにフォールバック', e); return fromDom(); }
  }

  return { extract };
})();

// 文庫本風のページめくりリーダー（縦書き/横書き）
(() => {
  const DEFAULTS = { font: 'serif', size: 17, line: 1.8, width: 40, theme: 'sepia', vertical: true, spread: true };
  const FONTS = {
    serif: '"Hiragino Mincho ProN","Noto Serif JP","Yu Mincho",serif',
    sans: '"Hiragino Sans","Noto Sans JP",sans-serif',
    mono: 'ui-monospace,Menlo,monospace',
  };
  // [周囲の背景, 紙, 文字]
  const THEMES = {
    light: ['#d9d9d9', '#fdfdfb', '#222'],
    sepia: ['#cfc6b0', '#f4ecd8', '#3d3022'],
    dark: ['#000', '#1b1b1b', '#cfcfcf'],
  };
  const PAD = 36, FOOT = 28;

  const ICON = {
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v13"/>',
    vert: '<path d="M6 4v16M12 4v16M18 4v10"/>',
    horiz: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    size: '<path d="M4 19l5-14 5 14M6 14h6M16 19l3-8 3 8"/>',
    line: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    width: '<path d="M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3"/>',
    spread: '<rect x="3" y="5" width="8" height="14" rx="1"/><rect x="13" y="5" width="8" height="14" rx="1"/>',
    single: '<rect x="7" y="5" width="10" height="14" rx="1"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
  };
  const svg = n => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

  const load = () => { try { return { ...DEFAULTS, ...JSON.parse(GM_getValue('settings', '{}')) }; } catch { return { ...DEFAULTS }; } };
  const save = () => GM_setValue('settings', JSON.stringify(s));
  let s = load(), gutter, root, style, view, flow, pageEl, panelEl;
  let idx = 0, total = 1, pageW = 0, per = 1, btnL, btnR, frac = 0, key = '', ro = false;

  const css = () => {
    const [outer, paper, fg] = THEMES[s.theme];
    return `
#nr-root{position:fixed;inset:0;z-index:99999;background:${outer};color:${fg};display:flex;align-items:center;justify-content:center;font-family:${FONTS[s.font]};user-select:none}
#nr-paper{position:relative;background:${paper};padding:${PAD}px ${PAD}px ${PAD + FOOT}px;box-shadow:0 4px 30px #0004;border-radius:3px}
#nr-view{overflow:hidden}
#nr-flow{font-size:${s.size}px;text-align:justify;line-break:strict;word-break:normal;overflow-wrap:break-word;hanging-punctuation:allow-end}
#nr-flow.v{writing-mode:vertical-rl;text-combine-upright:digits 2}
#nr-flow.h{column-gap:0;column-fill:auto}
#nr-flow *{box-sizing:border-box}
#nr-flow p{margin:0;text-indent:1em}
#nr-flow h1{font-size:1.4em;margin:0;text-indent:0}
#nr-flow h2,#nr-flow h3,#nr-flow h4{font-size:1.1em;margin:0;text-indent:0;font-weight:bold}
#nr-flow .by{text-indent:0;opacity:.6;font-size:.9em}
#nr-flow figure{margin:0;break-inside:avoid}
#nr-flow img{max-width:100%;max-height:100%;object-fit:contain;display:block}
#nr-flow a{color:inherit;text-decoration:underline}
#nr-flow blockquote{margin:0;padding:0 1em;opacity:.8}
#nr-flow pre{white-space:pre-wrap;margin:0;font-size:.9em}
#nr-flow hr{border:0;margin:0}
#nr-gutter{position:absolute;top:0;bottom:0;left:50%;width:48px;margin-left:-24px;pointer-events:none;background:linear-gradient(90deg,transparent,#0000001c 50%,transparent)}
#nr-page{position:absolute;left:0;right:0;bottom:${PAD / 2}px;text-align:center;font:12px/1 sans-serif;opacity:.5}
.nr-btn{position:fixed;top:12px;z-index:100000;width:36px;height:36px;display:flex;align-items:center;justify-content:center;border:0;border-radius:50%;background:transparent;color:${fg};opacity:.45;cursor:pointer;padding:0}
.nr-btn.nav{top:50%;margin-top:-18px;width:44px;height:44px;opacity:.5}
.nr-btn:hover,.nr-btn.on{opacity:1;background:#8883}
#nr-panel{position:fixed;top:56px;right:12px;z-index:100000;padding:10px;border-radius:10px;background:${paper};color:${fg};box-shadow:0 4px 20px #0005;display:none;font:14px sans-serif}
#nr-panel.open{display:block}
#nr-panel .row{display:flex;align-items:center;gap:8px;margin:6px 0}
#nr-panel .row>svg{opacity:.6;flex:none}
#nr-panel button{border:2px solid transparent;background:#8882;color:inherit;border-radius:8px;min-width:34px;height:34px;cursor:pointer;font-size:15px;padding:0 6px;font-family:inherit}
#nr-panel button.sel{border-color:currentColor}
#nr-panel input[type=range]{width:130px}
`;
  };

  function layout() {
    const vw = innerWidth, vh = innerHeight;
    const size = s.size, lh = Math.round(size * s.line);
    let W, H;
    if (s.vertical) {
      H = Math.floor(Math.min(s.width * size, vh - 2 * PAD - FOOT - 24) / size) * size;
      const lines = Math.max(1, Math.floor(Math.min(vw - 2 * PAD - 24, 720) / lh));
      W = lines * lh;
    } else {
      W = Math.min(s.width * size, vw - 2 * PAD - 24);
      H = Math.max(lh, Math.floor((vh - 2 * PAD - FOOT - 24) / lh) * lh);
    }
    pageW = W;
    per = s.spread && vw >= 2 * W + 2 * PAD + 160 ? 2 : 1;
    view.style.cssText = `width:${W * per}px;height:${H}px;` + (s.vertical ? 'writing-mode:vertical-rl;' : '');
    gutter.style.display = per === 2 ? 'block' : 'none';
    flow.className = s.vertical ? 'v' : 'h';
    flow.style.cssText = `line-height:${lh}px;width:${W}px;height:${H}px;` + (s.vertical ? '' : `column-width:${W}px;`);
    // 見出し・空き・図版は行送りの倍数に揃えてページ境界をずらさない
    const k = Math.max(1, Math.floor(W / lh / 2));
    flow.querySelectorAll('h1,h2,h3,h4').forEach(e => { e.style.lineHeight = lh + 'px'; e.style[s.vertical ? 'marginInline' : 'marginBlock'] = '0'; });
    flow.querySelectorAll('h2,h3,h4').forEach(e => { e.style[s.vertical ? 'marginLeft' : 'marginTop'] = lh + 'px'; e.style[s.vertical ? 'marginRight' : 'marginBottom'] = lh + 'px'; });
    flow.querySelector('h1').style[s.vertical ? 'marginLeft' : 'marginBottom'] = lh + 'px';
    flow.querySelectorAll('figure').forEach(e => {
      e.style[s.vertical ? 'width' : 'height'] = s.vertical ? k * lh + 'px' : 'auto';
      e.style[s.vertical ? 'height' : 'width'] = '100%';
    });
    flow.querySelectorAll('img').forEach(i => { i.style.maxHeight = H + 'px'; i.style.maxWidth = (s.vertical ? k * lh : W) + 'px'; });
  }

  function paginate() {
    layout();
    total = Math.max(1, Math.ceil(view.scrollWidth / pageW - 0.01));
    idx = Math.floor(Math.min(total - 1, Math.max(0, Math.round(frac * total - 0.0001))) / per) * per;
    show();
  }

  function show() {
    view.scrollLeft = (s.vertical ? -1 : 1) * idx * pageW;
    const last = Math.min(idx + per, total);
    pageEl.textContent = per === 2 && last > idx + 1 ? `${idx + 1}-${last} / ${total}` : `${idx + 1} / ${total}`;
    const atStart = idx === 0, atEnd = idx + per >= total;
    // 縦書き: 左=次 / 横書き: 左=前
    btnL.style.visibility = (s.vertical ? atEnd : atStart) ? 'hidden' : 'visible';
    btnR.style.visibility = (s.vertical ? atStart : atEnd) ? 'hidden' : 'visible';
    frac = total > 1 ? idx / total : 0;
    GM_setValue('pos:' + key, frac);
  }

  const go = d => {
    const max = Math.floor((total - 1) / per) * per;
    const n = Math.min(max, Math.max(0, idx + d * per));
    if (n !== idx) { idx = n; show(); }
  };
  // 縦書きは右→左へ読み進める（左ボタン=次、右ボタン=前）
  const next = () => go(1), prev = () => go(-1);

  function btn(cls, icon, title, onclick, extra = {}) {
    const b = document.createElement('button');
    b.className = cls; b.title = title; b.innerHTML = icon; b.onclick = onclick;
    return Object.assign(b, extra);
  }

  function buildPanel() {
    const p = document.createElement('div'); p.id = 'nr-panel';
    const group = (k, items) => {
      const row = document.createElement('div'); row.className = 'row';
      items.forEach(([v, label, title]) => {
        const b = btn(s[k] === v ? 'sel' : '', label, title, () => { s[k] = v; apply(); });
        b.dataset.k = k; b.dataset.v = v; row.append(b);
      });
      return row;
    };
    const slider = (k, icon, min, max, step) => {
      const row = document.createElement('div'); row.className = 'row';
      row.insertAdjacentHTML('beforeend', svg(icon));
      const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: s[k], title: k });
      i.oninput = () => { s[k] = +i.value; apply(true); };
      row.append(i); return row;
    };
    p.append(
      group('font', [['serif', '明', '明朝'], ['sans', 'ゴ', 'ゴシック'], ['mono', 'M', '等幅']]),
      group('theme', Object.entries(THEMES).map(([k, [, paper]]) => [k, `<span style="display:inline-block;width:16px;height:16px;border-radius:50%;background:${paper};border:1px solid #888"></span>`, k])),
      group('vertical', [[true, svg('vert'), '縦書き'], [false, svg('horiz'), '横書き']]),
      group('spread', [[true, svg('spread'), '見開き'], [false, svg('single'), '1ページ']]),
      slider('size', 'size', 12, 30, 1),
      slider('line', 'line', 1.3, 2.6, 0.1),
      slider('width', 'width', 20, 60, 1),
    );
    return p;
  }

  function apply(light) {
    save();
    style.textContent = css();
    panelEl.querySelectorAll('button[data-k]').forEach(b => b.classList.toggle('sel', String(s[b.dataset.k]) === b.dataset.v));
    paginate();
  }

  async function open() {
    if (document.getElementById('nr-root')) return;
    let data;
    try { data = await NoteExtract.extract(); } catch (e) { alert('note-reader: ' + e.message); return; }
    key = location.pathname.match(/\/n\/([a-z0-9]+)/i)[1];
    frac = +GM_getValue('pos:' + key, 0) || 0;

    style = document.createElement('style'); document.head.append(style);
    root = document.createElement('div'); root.id = 'nr-root';
    const paper = document.createElement('div'); paper.id = 'nr-paper';
    view = document.createElement('div'); view.id = 'nr-view';
    flow = document.createElement('div'); flow.id = 'nr-flow';
    const h = document.createElement('h1'); h.textContent = data.title;
    const by = document.createElement('p'); by.className = 'by'; by.textContent = data.author || '';
    const body = document.createElement('div'); body.innerHTML = data.body;
    flow.append(h, by, body);
    view.append(flow);
    pageEl = document.createElement('div'); pageEl.id = 'nr-page';
    gutter = document.createElement('div'); gutter.id = 'nr-gutter';
    paper.append(view, gutter, pageEl);

    panelEl = buildPanel();
    const close = btn('nr-btn', svg('close'), '閉じる', closeReader); close.style.left = '12px';
    const gear = btn('nr-btn', svg('gear'), '設定', () => { panelEl.classList.toggle('open'); gear.classList.toggle('on'); }); gear.style.right = '12px';
    const mk = (side, icon, title) => { const b = btn('nr-btn nav', svg(icon), title, () => (side === 'left') === s.vertical ? next() : prev()); b.style[side] = '12px'; return b; };
    btnL = mk('left', 'left', '左のページへ'); btnR = mk('right', 'right', '右のページへ');
    root.append(paper, close, gear, btnL, btnR, panelEl);
    document.body.append(root);
    document.documentElement.style.overflow = 'hidden';
    style.textContent = css();

    root.addEventListener('click', e => {
      if (e.target.closest('button,a,#nr-panel')) return;
      const x = e.clientX / innerWidth;
      if (x < 0.35) (s.vertical ? next : prev)();
      else if (x > 0.65) (s.vertical ? prev : next)();
      panelEl.classList.remove('open');
    });
    let tx = null;
    root.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', e => {
      if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null;
      if (Math.abs(dx) > 50) ((dx < 0) === !s.vertical ? next : prev)();
    });
    let wt = 0;
    root.addEventListener('wheel', e => { const n = Date.now(); if (n - wt < 250) return; wt = n; (e.deltaY > 0 ? next : prev)(); }, { passive: true });
    addEventListener('resize', onResize);
    addEventListener('keydown', onKey, true);

    if (document.fonts) await document.fonts.ready;
    paginate();
  }

  const onResize = () => { if (root) { frac = total > 1 ? idx / total : 0; paginate(); } };
  function onKey(e) {
    if (!root) return;
    const k = e.key;
    if (k === 'Escape') return closeReader();
    const fwd = k === ' ' || k === 'PageDown' || (k === 'ArrowLeft' && s.vertical) || (k === 'ArrowRight' && !s.vertical) || k === 'ArrowDown';
    const back = k === 'PageUp' || (k === 'ArrowRight' && s.vertical) || (k === 'ArrowLeft' && !s.vertical) || k === 'ArrowUp';
    if (fwd || back) { e.preventDefault(); e.stopPropagation(); (fwd ? next : prev)(); }
  }

  function closeReader() {
    if (!root) return;
    root.remove(); style.remove(); root = null;
    removeEventListener('resize', onResize); removeEventListener('keydown', onKey, true);
    document.documentElement.style.overflow = '';
  }

  const launch = btn('', svg('book'), 'リーダーで開く', open);
  launch.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:9999;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:50%;border:1px solid #8886;background:#fff;color:#222;cursor:pointer;box-shadow:0 2px 8px #0003;padding:0';
  document.body.append(launch);
})();
