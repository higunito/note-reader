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
