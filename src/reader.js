// リーダー表示と設定パネル
(() => {
  const DEFAULTS = { font: 'sans', size: 18, line: 2, width: 40, theme: 'light', vertical: false };
  const FONTS = {
    sans: '"Hiragino Sans","Noto Sans JP",sans-serif',
    serif: '"Hiragino Mincho ProN","Noto Serif JP","Yu Mincho",serif',
    mono: 'ui-monospace,Menlo,monospace',
  };
  const THEMES = {
    light: ['#fff', '#222'], sepia: ['#f4ecd8', '#4a3b28'], dark: ['#161616', '#ddd'],
  };
  const load = () => { try { return { ...DEFAULTS, ...JSON.parse(GM_getValue('settings', '{}')) }; } catch { return { ...DEFAULTS }; } };
  const save = s => GM_setValue('settings', JSON.stringify(s));

  let s = load(), root, article;

  const css = () => {
    const [bg, fg] = THEMES[s.theme];
    return `
#nr-root{position:fixed;inset:0;z-index:99999;background:${bg};color:${fg};overflow:auto;font-family:${FONTS[s.font]}}
#nr-article{margin:0 auto;padding:48px 20px 120px;font-size:${s.size}px;line-height:${s.line};
  ${s.vertical ? `writing-mode:vertical-rl;height:calc(100vh - 100px);max-width:none;padding:40px` : `max-width:${s.width}em`}}
#nr-article h1{font-size:1.6em;line-height:1.4}
#nr-article img{max-width:100%;height:auto}
#nr-article a{color:inherit;text-decoration:underline}
#nr-article blockquote{border-left:4px solid currentColor;opacity:.8;margin:1em 0;padding-left:1em}
#nr-article pre{overflow:auto;background:rgba(128,128,128,.15);padding:1em}
.nr-btn{position:fixed;top:12px;z-index:100000;border:1px solid #8886;background:${bg};color:${fg};border-radius:6px;padding:6px 10px;cursor:pointer}
#nr-panel{position:fixed;top:52px;right:12px;z-index:100000;width:240px;padding:12px;border:1px solid #8886;border-radius:8px;
  background:${bg};color:${fg};font:13px/1.8 sans-serif;display:none}
#nr-panel.open{display:block}
#nr-panel label{display:flex;justify-content:space-between;align-items:center;gap:8px}
#nr-panel input[type=range]{width:120px}
`;
  };

  function panel() {
    const p = document.createElement('div');
    p.id = 'nr-panel';
    const opt = (o, cur) => Object.keys(o).map(k => `<option ${k === cur ? 'selected' : ''}>${k}</option>`).join('');
    p.innerHTML = `
<label>フォント <select data-k="font">${opt(FONTS, s.font)}</select></label>
<label>テーマ <select data-k="theme">${opt(THEMES, s.theme)}</select></label>
<label>文字サイズ <input type=range data-k="size" min=12 max=32 step=1 value=${s.size}></label>
<label>行間 <input type=range data-k="line" min=1.2 max=3 step=0.1 value=${s.line}></label>
<label>幅 <input type=range data-k="width" min=20 max=70 step=1 value=${s.width}></label>
<label>縦書き <input type=checkbox data-k="vertical" ${s.vertical ? 'checked' : ''}></label>`;
    p.addEventListener('input', e => {
      const k = e.target.dataset.k; if (!k) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value;
      s[k] = v; save(s); style.textContent = css();
    });
    return p;
  }

  let style;
  async function open() {
    if (document.getElementById('nr-root')) return;
    let data;
    try { data = await NoteExtract.extract(); } catch (e) { alert('note-reader: ' + e.message); return; }
    style = document.createElement('style'); style.textContent = css(); document.head.append(style);
    root = document.createElement('div'); root.id = 'nr-root';
    article = document.createElement('article'); article.id = 'nr-article';
    const h = document.createElement('h1'); h.textContent = data.title;
    const by = document.createElement('p'); by.textContent = data.author || '';
    const body = document.createElement('div'); body.innerHTML = data.body;
    article.append(h, by, body);
    root.append(article);
    const close = Object.assign(document.createElement('button'), { className: 'nr-btn', textContent: '✕ 閉じる' });
    close.style.left = '12px'; close.onclick = closeReader;
    const gear = Object.assign(document.createElement('button'), { className: 'nr-btn', textContent: '⚙ 設定' });
    gear.style.right = '12px';
    const p = panel(); gear.onclick = () => p.classList.toggle('open');
    root.append(close, gear, p);
    document.body.append(root);
    document.documentElement.style.overflow = 'hidden';
  }
  function closeReader() {
    root && root.remove(); style && style.remove();
    document.documentElement.style.overflow = '';
  }

  const launch = Object.assign(document.createElement('button'), { textContent: '📖 リーダー' });
  launch.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:9999;padding:8px 12px;border-radius:20px;border:1px solid #8886;background:#fff;color:#222;cursor:pointer;box-shadow:0 2px 8px #0003';
  launch.onclick = open;
  document.body.append(launch);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeReader(); });
})();
