// Pliki w js/ są łączone w podanej kolejności we wspólnym zakresie funkcji.
/* =====================================================================
   INF.03 Hub – logika interfejsu
   Jeden obiekt globalny: window.INF (dane trafiają do window.INF_DATA).
   Części: Util · Highlight · Frames · Ui (komponenty) · Modules · Search · Backup · Router
   Obrazki modułu GIMP rysuje osobny plik gfx.js (window.INF_GFX).
   Nowy dział modułu = wpis w MODS[x].views + funkcja w IMPL[x].views.
   ===================================================================== */
window.INF = (function () {
  'use strict';

  const DATA = window.INF_DATA || {};

  /* ===================================================================
     Util
     =================================================================== */
  const Util = {
    esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },
    /** tekst z `kodem` w odwrotnych apostrofach -> HTML z <code> */
    rich(s) { return Util.esc(s).replace(/`([^`]+)`/g, '<code class="ic">$1</code>'); },
    el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; },
    qs: (s, r = document) => r.querySelector(s),
    qsa: (s, r = document) => Array.from(r.querySelectorAll(s)),
    shuffle(list) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    pad: (n, w = 2) => String(n).padStart(w, '0'),
    /** 1 zadanie, 3 zadania, 12 zadań */
    plural(n, one, few, many) {
      const d = n % 10, h = n % 100;
      return `${n} ${n === 1 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
    },
    tasks: n => Util.plural(n, 'zadanie', 'zadania', 'zadań'),
    store: {
      get(k, fallback) { try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { Util.toast('Nie udało się zapisać danych w przeglądarce.') } },
    },
    toast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg; t.classList.add('show');
      clearTimeout(Util._tt); Util._tt = setTimeout(() => t.classList.remove('show'), 2000);
    },
    async copy(text) {
      try { await navigator.clipboard.writeText(text); return true; }
      catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        ta.remove(); return ok;
      }
    },
    /** data: tekst albo gotowy Blob (np. obraz z canvas) */
    download(name, data) {
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'text/plain;charset=utf-8' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    },
    /** przewija do elementu i krótko go wyróżnia; poprawia pozycję, gdy podglądy wyżej zmienią wysokość */
    jump(el) {
      if (Util.cancelJump) Util.cancelJump();
      let live = true; Util.cancelJump = () => { live = false; };
      const stop = () => { live = false; }, evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
      // z opóźnieniem: Enter, który wybrał wynik, sam jest zdarzeniem keydown
      setTimeout(() => evs.forEach(e => window.addEventListener(e, stop, { once: true, passive: true })), 60);
      const go = () => { if (live && el.isConnected) el.scrollIntoView({ block: 'start' }); };
      [0, 150, 450, 1000].forEach(ms => setTimeout(go, ms));
      setTimeout(() => evs.forEach(e => window.removeEventListener(e, stop)), 1100);
      el.tabIndex = -1; el.focus({ preventScroll: true });
      el.classList.remove('found'); void el.offsetWidth; el.classList.add('found');
    },
    /** zastępuje {klucz} wartościami */
    tpl(s, map) { return s.replace(/\{(\w+)\}/g, (_, k) => (k in map ? map[k] : '')); },
  };
  const { esc } = Util;


  /* ===================================================================
     Highlight – kolorowanie składni (HTML, CSS, JS, PHP, SQL)
     =================================================================== */
  const Highlight = (function () {
    const span = (c, s) => `<span class="t-${c}">${esc(s)}</span>`;
    const words = s => new Set(s.split(/\s+/));

    const JS_KW = words('let const var function return if else for while do switch case break continue default new true false null undefined typeof instanceof this of in try catch finally throw class async await');
    const JS_BI = words('document window Math console Number String Boolean Array Object Date JSON parseInt parseFloat isNaN alert prompt confirm setTimeout setInterval clearInterval localStorage');
    const PHP_KW = words('if else elseif endif for foreach as while do switch case break continue default function return echo print isset empty unset array true false null and or not include require include_once require_once new list global static');
    const SQL_KW = words('SELECT FROM WHERE AND OR NOT AS ORDER BY ASC DESC LIMIT OFFSET DISTINCT GROUP HAVING JOIN INNER LEFT RIGHT CROSS OUTER FULL ON USING IN BETWEEN LIKE IS NULL TRUE FALSE INSERT INTO VALUES UPDATE SET DELETE CREATE DATABASE TABLE IF EXISTS USE DROP ALTER ADD COLUMN MODIFY CHANGE RENAME TO AFTER FIRST TRUNCATE PRIMARY KEY FOREIGN REFERENCES CONSTRAINT UNIQUE CHECK DEFAULT AUTO_INCREMENT CASCADE RESTRICT NO ACTION ENGINE CHARACTER CHARSET COLLATE USER IDENTIFIED GRANT REVOKE GRANTS PRIVILEGES ALL FOR SHOW TABLES DATABASES COLUMNS DESCRIBE INDEX VIEW ROLE INTERVAL UNION START TRANSACTION COMMIT ROLLBACK UNSIGNED FLUSH WITH OPTION CASE WHEN THEN ELSE END ANY SOME');
    const SQL_FN = words('COUNT SUM AVG MIN MAX CONCAT CONCAT_WS UPPER LOWER TRIM LTRIM RTRIM SUBSTRING SUBSTR LEFT RIGHT CHAR_LENGTH LENGTH REPLACE LOCATE LPAD RPAD ROUND CEIL CEILING FLOOR TRUNCATE ABS MOD POW POWER SQRT RAND YEAR MONTH DAY QUARTER HOUR MINUTE DATE DATE_FORMAT DATEDIFF DATE_ADD DATE_SUB NOW CURDATE CURTIME IF IFNULL COALESCE NULLIF CAST CURRENT_TIMESTAMP DAYNAME MONTHNAME WEEKDAY');
    const SQL_TYPE = words('INT INTEGER SMALLINT TINYINT MEDIUMINT BIGINT DECIMAL NUMERIC DOUBLE FLOAT REAL CHAR VARCHAR TEXT TINYTEXT MEDIUMTEXT LONGTEXT DATE DATETIME TIMESTAMP TIME YEAR BOOLEAN BOOL ENUM SET BLOB INNODB MYISAM UTF8MB4');

    /** wspólny skaner: [regex, obsługa] – pierwsza pasująca grupa wygrywa */
    function scan(code, re, handlers) {
      let out = '', m;
      re.lastIndex = 0;
      while ((m = re.exec(code)) !== null) {
        if (m[0] === '') { re.lastIndex++; continue; }
        let i = 1; while (i < m.length && m[i] === undefined) i++;
        out += handlers[i - 1](m[i], m, re);
      }
      return out;
    }

    function clike(code, lang) {
      const php = lang === 'php';
      const re = php
        ? /(\/\/[^\n]*?(?=\?>|\n|$)|#[^\n]*?(?=\?>|\n|$)|\/\*[\s\S]*?\*\/)|("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')|(\$[A-Za-z_]\w*)|(<\?php|<\?=|\?>)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(?=\s*\()|([A-Za-z_]\w*)|(\s+|[\s\S])/g
        : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\s+|[\s\S])/g;
      const ident = w => {
        if (php) return PHP_KW.has(w.toLowerCase()) ? span('kw', w) : esc(w);
        return JS_KW.has(w) ? span('kw', w) : JS_BI.has(w) ? span('bi', w) : esc(w);
      };
      const fn = w => (php ? PHP_KW.has(w.toLowerCase()) : JS_KW.has(w)) ? span('kw', w) : span('fn', w);
      return php
        ? scan(code, re, [s => span('com', s), s => span('str', s), s => span('var', s), s => span('kw', s), s => span('num', s), fn, ident, esc])
        : scan(code, re, [s => span('com', s), s => span('str', s), s => span('num', s), fn, ident, esc]);
    }

    function css(code) {
      const re = /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|([{};])|([^{};"'\/]+|\/)/g;
      const stack = [];          // 'block' (deklaracje) albo 'group' (@media – w środku selektory)
      let out = '', seg = '';
      const inDecl = () => stack[stack.length - 1] === 'block';
      const value = v => esc(v)
        .replace(/(#[0-9a-fA-F]{3,8})\b/g, '<span class="t-num">$1</span>')
        .replace(/(^|[\s(,\/:-])(-?\d*\.?\d+)(px|%|em|rem|vh|vw|vmin|vmax|pt|cm|mm|s|ms|fr|deg|turn)?(?![\w#])/g, '$1<span class="t-num">$2$3</span>')
        .replace(/!important/g, '<span class="t-kw">!important</span>')
        .replace(/\b([a-z-]+)(?=\()/g, '<span class="t-fn">$1</span>');
      const flush = () => {
        if (!seg) return;
        if (inDecl()) {
          const i = seg.indexOf(':');
          out += i < 0 || /^\s*$/.test(seg.slice(0, i)) ? esc(seg)
            : seg.slice(0, i).replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, a, p, b) => esc(a) + span('prop', p) + esc(b)) + ':' + value(seg.slice(i + 1));
        } else if (/^\s*@/.test(seg)) {
          out += seg.replace(/^(\s*)(@[\w-]+)([\s\S]*)$/, (_, a, k, rest) => esc(a) + span('kw', k) + value(rest));
        } else {
          out += seg.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, a, s, b) => esc(a) + (s ? span('sel', s) : '') + esc(b));
        }
        seg = '';
      };
      re.lastIndex = 0; let m;
      while ((m = re.exec(code)) !== null) {
        if (m[1]) { flush(); out += span('com', m[1]); }
        else if (m[2]) seg += m[2];
        else if (m[3]) {
          const prelude = seg;
          flush();
          out += m[3];
          if (m[3] === '{') stack.push(!inDecl() && /^\s*@(media|supports|document|layer|container)/.test(prelude) ? 'group' : 'block');
          else if (m[3] === '}') stack.pop();
        } else seg += m[4];
      }
      flush();
      return out;
    }

    function tag(t) {
      const m = t.match(/^(<\/?)([A-Za-z][\w-]*)([\s\S]*?)(\/?>)$/);
      if (!m) return span('tag', t);
      const attrs = m[3].replace(/([^\s=]+)(\s*=\s*)?("[^"]*"|'[^']*'|[^\s"'>]+)?|(\s+)/g, (all, n, eq, v, ws) => {
        if (ws) return ws;
        return span('attr', n) + (eq ? esc(eq) : '') + (v ? span('str', v) : '');
      });
      return span('tag', m[1] + m[2]) + attrs + span('tag', m[4]);
    }

    function markup(code) {
      const re = /(<!--[\s\S]*?(?:-->|$))|(<\?(?:php|=)[\s\S]*?(?:\?>|$))|(<!DOCTYPE[^>]*>)|(<\/?[A-Za-z][\w-]*(?:\s+(?:[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?|\/))*\s*\/?>)|(&#?\w+;)|([^<&]+|[\s\S])/g;
      return scan(code, re, [
        s => span('com', s),
        s => clike(s, 'php'),
        s => span('kw', s),
        (s, m, rx) => {
          const open = s.match(/^<(script|style)\b/i);
          if (!open || /\/>$/.test(s)) return tag(s);
          const end = code.toLowerCase().indexOf('</' + open[1].toLowerCase(), rx.lastIndex);
          const stop = end < 0 ? code.length : end;
          const inner = code.slice(rx.lastIndex, stop);
          rx.lastIndex = stop;
          return tag(s) + (open[1].toLowerCase() === 'style' ? css(inner) : clike(inner, 'js'));
        },
        s => span('ent', s),
        esc,
      ]);
    }

    function sql(code) {
      const re = /(--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|''|[^'\\])*'?|"(?:\\.|[^"\\])*")|(`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_\u0100-\u017F][\w\u0100-\u017F]*)(?=\s*\()|([A-Za-z_\u0100-\u017F][\w\u0100-\u017F]*)|(\s+|[\s\S])/g;
      const word = w => {
        const u = w.toUpperCase();
        return SQL_TYPE.has(u) ? span('prop', w) : SQL_KW.has(u) ? span('kw', w) : esc(w);
      };
      const call = w => {
        const u = w.toUpperCase();
        return SQL_FN.has(u) ? span('fn', w) : SQL_TYPE.has(u) ? span('prop', w) : SQL_KW.has(u) ? span('kw', w) : esc(w);
      };
      return scan(code, re, [s => span('com', s), s => span('str', s), s => span('var', s), s => span('num', s), call, word, esc]);
    }

    const by = { html: markup, css, js: c => clike(c, 'js'), php: c => clike(c, 'php'), sql };
    return { code: (src, lang) => (by[lang] || esc)(String(src == null ? '' : src)) };
  })();


  /* ===================================================================
     Frames – podglądy w iframe (montowane leniwie, z auto-wysokością)
     =================================================================== */
  const Frames = (function () {
    /* Podglądy używają plików, których nie ma w projekcie (np. kot.jpg z treści zadania).
       Zamiast nich pokazujemy szary obrazek z nazwą – bez zapytań o nieistniejące pliki. */
    function stub(src, w, h) {
      w = parseInt(w, 10) || 160; h = parseInt(h, 10) || 100;
      var name = (src.split('/').pop() || 'obraz').replace(/[<>&"]/g, '');
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
        '<rect width="100%" height="100%" fill="#eaeef2"/><path d="M0 0L' + w + ' ' + h + 'M' + w + ' 0L0 ' + h + '" stroke="#d0d7de"/>' +
        '<text x="50%" y="50%" fill="#59636e" font-family="monospace" font-size="12" text-anchor="middle" dominant-baseline="middle">' + name + '</text></svg>';
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg).replace(/'/g, '%27');
    }
    /** adres lokalny, czyli bez protokołu (https:, data:, blob: …) i bez // na początku */
    function isLocal(src) { return !!src && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(src); }
    /** podmienia w HTML lokalne pliki: obrazek na zastępczy, film i dźwięk na pusty odtwarzacz, ramkę na nazwę pliku */
    function localFiles(html) {
      return String(html).replace(/<(img|video|audio|source|iframe)\b[^>]*>/gi, (el, name) => {
        const attr = k => { const m = el.match(new RegExp('\\s' + k + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i')); return m ? m[1] || m[2] || m[3] || '' : ''; };
        const src = attr('src');
        if (!isLocal(src)) return el;
        const kind = name.toLowerCase();
        const value = kind === 'img' ? ` src="${stub(src, attr('width'), attr('height'))}"`
          : kind === 'iframe' ? ` srcdoc="${Util.esc(`<p style="font:12px monospace;color:#59636e">${Util.esc(src)}</p>`)}"` : ` data-src="${Util.esc(src)}"`;
        return el.replace(/\ssrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, () => value);
      });
    }

    /* Ta funkcja jest wstrzykiwana do każdego podglądu (jako tekst). */
    function frameHelper(o, stub, isLocal) {
      if (o.report) {
        window.addEventListener('error', function (e) {
          parent.postMessage({ infErr: o.report, msg: e.message, line: e.lineno }, '*');
        });
      }
      function placeholder(img) {
        var src = img.getAttribute('src') || '';
        if (!src || src.indexOf('data:') === 0) return;
        img.src = stub(src, img.getAttribute('width'), img.getAttribute('height'));
      }
      // skrypt, który ustawia img.src na lokalny plik, też dostaje obrazek zastępczy
      var prop = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: true, get: prop.get, set: function (v) {
        v = String(v);
        prop.set.call(this, isLocal(v) ? stub(v, this.getAttribute('width'), this.getAttribute('height')) : v);
      } });
      function hook(img) {
        if (img.__inf) return; img.__inf = 1;
        img.addEventListener('error', function () { placeholder(img); });
        if (img.complete && img.naturalWidth === 0) placeholder(img);
      }
      function scanImgs() { for (var i = 0; i < document.images.length; i++) hook(document.images[i]); }
      document.addEventListener('DOMContentLoaded', function () {
        scanImgs();
        new MutationObserver(scanImgs).observe(document.body, { childList: true, subtree: true });
      });
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href]');
        if (a && a.getAttribute('href').charAt(0) !== '#') e.preventDefault();
      }, true);
      if (o.noSubmit) document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
    }

    const BASE = {
      page: '<style>body{margin:12px;font:16px/1.45 "Times New Roman",Times,serif;color:#111;background:#fff}</style>',
      app: '<style>body{margin:12px;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1f2328;background:#fff}' +
        'input,select,textarea{font:inherit;padding:5px 8px;border:1px solid #d0d7de;border-radius:5px}' +
        'button{font:inherit;padding:5px 12px;border:1px solid #24292f;border-radius:5px;background:#24292f;color:#fff;cursor:pointer}' +
        'table{border-collapse:collapse}td,th{padding:3px 8px}</style>',
      out: '<style>body{margin:12px;font:15px/1.5 "Times New Roman",Times,serif;color:#111;background:#fff}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:3px 8px}</style>',
    };
    const helperTag = o => `<script>(${frameHelper.toString()})(${JSON.stringify(o || {})}, ${stub.toString()}, ${isLocal.toString()})<\/script>`;
    const safeScript = s => String(s).replace(/<\/script/gi, '<\\/script');

    /** buduje dokument podglądu; zwraca {doc, jsLine} (jsLine – linia, od której zaczyna się skrypt użytkownika) */
    function build({ html = '', css = '', js = null, base = 'page', helper = {} }) {
      const style = css ? `<style>\n${String(css).replace(/<\/style/gi, '<\\/style')}\n</style>` : '';
      const head = helperTag(helper);
      html = localFiles(html);
      let doc;
      if (/^\s*<!DOCTYPE/i.test(html)) {
        doc = html.replace(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi, '');
        doc = /<head(\s[^>]*)?>/i.test(doc) ? doc.replace(/<head(\s[^>]*)?>/i, m => m + head) : head + doc;
        doc = /<\/head>/i.test(doc) ? doc.replace(/<\/head>/i, style + '</head>') : style + doc;
      } else {
        doc = `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8">${head}${BASE[base] || ''}${style}</head><body>\n${html}\n`;
      }
      let jsLine = 0;
      if (js != null) {
        const before = doc.replace(/<\/body>[\s\S]*$/i, '') + '\n<script>\n';
        jsLine = before.split('\n').length;
        const tail = /<\/body>/i.test(doc) ? doc.slice(doc.search(/<\/body>/i)) : '</body></html>';
        doc = before + safeScript(js) + '\n<\/script>\n' + tail;
      } else if (!/<\/body>/i.test(doc)) {
        doc += '</body></html>';
      }
      return { doc, jsLine };
    }

    const specs = new WeakMap();
    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) mount(e.target); }), { rootMargin: '500px 0px' })
      : null;

    function fit(f) {
      try {
        const d = f.contentDocument;
        if (!d || !d.documentElement || !d.body) return;
        const h = Math.max(d.documentElement.offsetHeight, d.body.scrollHeight + 24, +(f.dataset.min || 70));
        f.style.height = Math.min(h + 2, 4000) + 'px';
      } catch (e) { /* inny origin */ }
    }

    function load(f) {
      const spec = specs.get(f);
      if (!spec) return;
      f.onload = () => {
        let d = null;
        try { d = f.contentDocument; } catch (e) { d = null; }
        if (d) {
          try { if (spec.onload) spec.onload(d); } catch (e) { /* demo */ }
          ['click', 'input', 'change', 'mouseover', 'mouseout', 'keyup', 'toggle'].forEach(ev =>
            d.addEventListener(ev, () => setTimeout(() => fit(f), 40), true));
          try { if ('ResizeObserver' in window && d.body) new ResizeObserver(() => fit(f)).observe(d.body); } catch (e) { /* stara przeglądarka */ }
        }
        fit(f); setTimeout(() => fit(f), 300);
      };
      f.srcdoc = spec.doc();
    }

    function mount(f) {
      if (io) io.unobserve(f);
      if (f.dataset.on) return;
      f.dataset.on = '1';
      load(f);
    }

    /** rejestruje iframe: spec = { doc: () => string, onload?: (document) => void } */
    function lazy(f, spec) {
      specs.set(f, spec);
      delete f.dataset.on;
      if (io) io.observe(f); else mount(f);
    }

    function reload(f) { if (specs.has(f)) { f.dataset.on = '1'; load(f); } }
    function fitAll(root) { Util.qsa('iframe.frame[data-on]', root).forEach(fit); }

    /* bez atrybutu sandbox = jak w oryginałach (podgląd musi czytać swój dokument); wyniki PHP dostają sandbox bez skryptów */
    const tag = (cls = '', sandbox = '') =>
      `<iframe class="frame ${cls}" title="Podgląd"${sandbox ? ` sandbox="${sandbox}"` : ''}></iframe>`;

    return { build, localFiles, lazy, reload, fitAll, tag, fit };
  })();


  /* ===================================================================
     Ui – wspólne komponenty
     =================================================================== */
  const LEVELS = [['easy', 'Łatwe'], ['medium', 'Średnie'], ['hard', 'Trudne']];
  const LEVEL_NAME = Object.fromEntries(LEVELS);
  const LANG_NAME = { html: 'HTML', css: 'CSS', js: 'JavaScript', php: 'PHP', sql: 'SQL' };

  const Ui = {
    code(src, lang, { scroll = false, title = '' } = {}) {
      return `<figure class="cb${scroll ? ' scroll' : ''}" data-lang="${lang}">` +
        `<figcaption class="cb-h"><span class="cb-lang">${esc(title || LANG_NAME[lang] || lang)}</span>` +
        `<button type="button" class="cb-copy">Kopiuj</button></figcaption>` +
        `<pre>${Highlight.code(src, lang)}</pre></figure>`;
    },
    /** zamienia surowe <pre data-lang> (z teorii) na bloki z kolorowaniem i przyciskiem kopiowania */
    upgradePres(root) {
      Util.qsa('pre[data-lang]', root).forEach(p => {
        const node = Util.el(Ui.code(p.textContent, p.dataset.lang, { scroll: p.textContent.split('\n').length > 28 }));
        p.replaceWith(node);
      });
    },
    header(mod, title, lede = '') {
      return `<header class="vh"><p class="crumb"><a href="#/hub">Start</a> › ${esc(mod.short)}</p><h1>${esc(title)}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</header>`;
    },
    /** wiersz chipów; items: [{key, label, count}] */
    chips(label, items, active, onPick, cls = () => '') {
      const row = Util.el(`<div class="frow"><span class="lbl">${esc(label)}</span><div class="set"></div></div>`);
      const paint = cur => Util.qsa('.chip', row).forEach(b => b.classList.toggle('on', b.dataset.key === cur));
      items.forEach(it => {
        const b = Util.el(`<button type="button" class="chip ${cls(it.key)}" data-key="${esc(it.key)}">${esc(it.label)}${it.count != null ? `<small>${it.count}</small>` : ''}</button>`);
        b.addEventListener('click', () => { paint(it.key); onPick(it.key); });
        row.lastElementChild.appendChild(b);
      });
      paint(active);
      return row;
    },
    /** lista rozwijana – gdy opcji jest dużo; items jak w chips() */
    select(label, items, active, onPick) {
      const row = Util.el(`<label class="frow pick"><span class="lbl">${esc(label)}</span><select>${items.map(it =>
        `<option value="${esc(it.key)}"${it.key === active ? ' selected' : ''}>${esc(it.label)}${it.count != null ? ` (${it.count})` : ''}</option>`).join('')}</select></label>`);
      Util.qs('select', row).addEventListener('change', e => onPick(e.target.value));
      return row;
    },
    /** treść zadania w każdym module: wprowadzenie + lista wymagań; rich – funkcja formatująca tekst */
    brief(t, rich = Util.rich) {
      return `<p>${rich(t.intro || t.desc || '')}</p>` +
        (t.req && t.req.length ? `<ul class="req">${t.req.map(r => `<li>${rich(r)}</li>`).join('')}</ul>` : '');
    },
    /** ta sama treść jako linie zwykłego tekstu (komentarz w piaskownicy) */
    briefLines: t => [t.intro || t.desc || ''].concat((t.req || []).map(r => '- ' + r)).map(l => l.replace(/`/g, '')),
    countBy(list, key) { const c = {}; list.forEach(x => { c[x[key]] = (c[x[key]] || 0) + 1; }); return c; },
    resultTable(res) {
      if (!res) return '';
      let h = '';
      if (res.note) h += `<div class="note">${esc(res.note)}</div>`;
      if (res.headers && res.headers.length) {
        const body = res.rows.length
          ? res.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
          : `<tr><td class="none" colspan="${res.headers.length}">0 wierszy – brak rekordów spełniających warunek</td></tr>`;
        h += `<div class="tbl-wrap"><table class="tbl tbl--result"><thead><tr>${res.headers.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
      }
      if (res.order_note) h += '<div class="note">Zapytanie nie ma ORDER BY – kolejność wierszy u Ciebie może się różnić; liczy się zawartość.</div>';
      return h;
    },
  };

  /* --------------------------- Progress (localStorage) --------------------------- */
  const Progress = {
    load: key => Util.store.get(key, {}) || {},
    /** liczba ukończonych zadań (klucze = stałe id zadań) */
    count(key, tasks) {
      const m = Progress.load(key);
      return tasks.filter(t => m[t.id]).length;
    },
  };


  /* --------------------------- TaskBoard: lista zadań z filtrami --------------------------- */
  function TaskBoard(root, cfg) {
    // cfg: mod, tasks, topics, langs (obiekt lub null), lede,
    //      rich (formatowanie treści, domyślnie Util.rich), body(t,n)->html, actions(t,n)->html, onAction(act,t,n,card,btn), mount(card,t,n)
    // Postęp zapisujemy pod t.id (stały identyfikator), n to tylko numer na liście.
    const { mod, tasks } = cfg;
    const topicName = Object.fromEntries(cfg.topics);
    let done = Progress.load(mod.key);
    const key = 'inf03_filters_' + mod.id, starKey = 'inf03_review_' + mod.id;
    const noteKey = 'inf03_notes_' + mod.id;
    let notes = Util.store.get(noteKey, {}) || {};
    let stars = Util.store.get(starKey, {}) || {};
    const saved = Util.store.get(key, {}) || {};
    const f = { lang: 'all', topic: 'all', level: 'all', hide: !!saved.hide, review: !!saved.review };
    for (const k of ['lang','topic','level']) {
      if (saved[k] && tasks.some(t => t[k] === saved[k])) f[k] = saved[k];
    }
    const remember = i => Util.store.set('inf03_task_' + mod.id, tasks[i].id);

    root.innerHTML = Ui.header(mod, 'Zadania', cfg.lede) +
      `<div class="filters" data-filters></div>
       <div class="progress"><div class="meter"><i data-bar></i></div><span data-nums></span></div>
       <div data-list></div>`;
    const filters = Util.qs('[data-filters]', root);
    const list = Util.qs('[data-list]', root);

    const matches = t => (!f.review || stars[t.id]) && (f.lang === 'all' || t.lang === f.lang) && (f.topic === 'all' || t.topic === f.topic) && (f.level === 'all' || t.level === f.level);

    function topicRow() {
      const pool = tasks.filter(t => f.lang === 'all' || t.lang === f.lang);
      const c = Ui.countBy(pool, 'topic');
      return Ui.select('Temat', [{ key: 'all', label: 'Wszystkie', count: pool.length }]
        .concat(cfg.topics.filter(([k]) => c[k]).map(([k, l]) => ({ key: k, label: l, count: c[k] }))),
        f.topic, k => { f.topic = k; apply(); });
    }
    let topicEl;
    if (cfg.langs) {
      filters.appendChild(Ui.chips('Rodzaj', [{ key: 'all', label: 'Wszystkie' }]
        .concat(Object.entries(cfg.langs).map(([k, l]) => ({ key: k, label: l }))),
        f.lang, k => { f.lang = k; f.topic = 'all'; const n = topicRow(); topicEl.replaceWith(n); topicEl = n; apply(); }));
    }
    topicEl = topicRow(); filters.appendChild(topicEl);
    filters.appendChild(Ui.chips('Poziom', [{ key: 'all', label: 'Wszystkie' }]
      .concat(LEVELS.map(([k, l]) => ({ key: k, label: l }))),
      f.level, k => { f.level = k; apply(); }));
    const hide = Util.el('<label class="check"><input type="checkbox"> Ukryj zrobione</label>');
    const review = Util.el('<label class="check"><input type="checkbox"> Tylko do powtórki</label>');
    review.firstChild.checked = f.review;
    hide.firstChild.checked = f.hide;
    review.onchange = () => { f.review = review.firstChild.checked; apply(); };
    filters.appendChild(review);
    Util.qs('input', hide).addEventListener('change', e => { f.hide = e.target.checked; apply(); });
    Util.qs('.progress', root).appendChild(hide);

    let html = '', last = null;
    tasks.forEach((t, i) => {
      const n = i + 1;
      if (t.topic !== last) { last = t.topic; html += `<h2 class="group-title" data-group="${esc(t.topic)}">${esc(topicName[t.topic] || t.topic)}</h2>`; }
      const meta = [`<span class="lv lv-${t.level}">${LEVEL_NAME[t.level]}</span>`]
        .concat(t.lang ? [esc(LANG_NAME[t.lang])] : []).concat([`nr ${n}`]).concat(t.ref ? [`wzór: ${esc(t.ref)}`] : []).join('<span class="sep">·</span>');
      html += `<article class="card task${done[t.id] ? ' done' : ''}" data-n="${n}">
        <div class="task-head"><p class="task-meta">${meta}</p>
          <a class="perma" href="#/${mod.id}/tasks/${t.id}" aria-label="Link do zadania ${n}" title="Link do zadania">${icon('link')}</a>
          <button type="button" class="star" aria-pressed="${!!stars[t.id]}">${icon('star')} Do powtórki</button></div>
        <h3 class="task-title">${esc(t.title)}</h3>
        <div class="task-desc">${Ui.brief(t, cfg.rich)}</div>
        ${cfg.body(t, n)}
        <div class="task-f"><div class="task-actions">${cfg.actions(t, n)}</div>
          <button type="button" class="btn sm note-btn" aria-expanded="false">${notes[t.id] ? 'Moja notatka' : 'Dodaj notatkę'}</button>
          <label class="done-toggle"><input type="checkbox" ${done[t.id] ? 'checked' : ''}> Zrobione</label></div>
      </article>`;
    });
    list.innerHTML = html + '<p class="empty" data-empty hidden>Brak zadań dla wybranych filtrów.</p>';
    const cards = Util.qsa('article.task', list);
    cards.forEach(card => { const n = +card.dataset.n; if (cfg.mount) cfg.mount(card, tasks[n - 1], n); });

    list.addEventListener('click', e => {
      const card = e.target.closest('.task');
      if (!card) return;
      const i = +card.dataset.n - 1, id = tasks[i].id;
      remember(i);
      const note = e.target.closest('.note-btn');
      if (note) {
        let area = card.querySelector('.note-text');
        if (!area) {
          area = Util.el('<textarea class="note-text" rows="3" maxlength="4000" placeholder="Co warto zapamiętać?" aria-label="Moja notatka"></textarea>');
          area.value = notes[id] || '';
          area.oninput = () => {
            if (area.value.trim()) notes[id] = area.value; else delete notes[id];
            Util.store.set(noteKey, notes);
            note.textContent = notes[id] ? 'Moja notatka' : 'Dodaj notatkę';
          };
          card.append(area);
        } else area.hidden = !area.hidden;
        note.setAttribute('aria-expanded', !area.hidden);
        if (!area.hidden) area.focus();
      }
      const star = e.target.closest('.star');
      if (star) {
        if (stars[id]) delete stars[id]; else stars[id] = true;
        star.setAttribute('aria-pressed', !!stars[id]);
        Util.store.set(starKey, stars);
        apply();
      }
    });
    list.addEventListener('change', e => {
      if (!e.target.matches('.done-toggle input')) return;
      const card = e.target.closest('.task'), t = tasks[+card.dataset.n - 1];
      done = Progress.load(mod.key);
      if (e.target.checked) done[t.id] = true; else delete done[t.id];
      Util.store.set(mod.key, done);
      card.classList.toggle('done', e.target.checked);
      Nav.refreshPercents();
      if (f.hide) apply(); else paintProgress();
    });
    list.addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      if (!btn || !list.contains(btn)) return;
      const card = btn.closest('.task'), n = +card.dataset.n;
      cfg.onAction(btn.dataset.act, tasks[n - 1], n, card, btn);
    });

    function paintProgress() {
      let all = 0, inF = 0, doneF = 0;
      tasks.forEach(t => { const d = !!done[t.id]; if (d) all++; if (matches(t)) { inF++; if (d) doneF++; } });
      const pct = Math.round(all / tasks.length * 100);
      const filtered = f.review || f.lang !== 'all' || f.topic !== 'all' || f.level !== 'all';
      Util.qs('[data-nums]', root).textContent = `${all} / ${tasks.length}${filtered ? ` · w filtrze ${doneF} / ${inF}` : ''}`;
      Util.qs('[data-bar]', root).style.width = pct + '%';
    }
    function apply() {
      Util.store.set(key, f);
      const vis = {}; let any = false;
      cards.forEach(card => {
        const t = tasks[+card.dataset.n - 1];
        const show = matches(t) && !(f.hide && done[t.id]);
        card.hidden = !show;
        if (show) { vis[t.topic] = true; any = true; }
      });
      Util.qsa('.group-title', list).forEach(h => { h.hidden = !vis[h.dataset.group]; });
      Util.qs('[data-empty]', list).hidden = any;
      paintProgress();
      const last = Util.store.get('inf03_task_' + mod.id, null);
      const old = tasks.findIndex(t => t.id === last);
      if (old >= 0 && cards[old].hidden) {
        if (!root.hidden && location.hash === taskUrl(mod,last)) history.replaceState(null, '', '#/'+mod.id+'/tasks');
        const first = cards.findIndex(c => !c.hidden);
        if (first >= 0) remember(first);
        else Util.store.set('inf03_task_' + mod.id, null);
      }
    }
    apply();

    let pending = 0;
    window.addEventListener('scroll', () => {
      if (root.hidden || pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (root.hidden) return;
        const line = Math.min(230, innerHeight * .35);
        const i = cards.findIndex(c => !c.hidden && c.getBoundingClientRect().bottom > line);
        if (i >= 0 && cards[i].getBoundingClientRect().top <= line) remember(i);
      });
    }, { passive: true });
    TaskBoard.of[mod.id] = {
      /** pokazuje zadanie o danym id; filtry czyści tylko wtedy, gdy je ukrywają */
      reveal(id) {
        const i = tasks.findIndex(t => String(t.id) === String(id)); if (i < 0) return Util.toast("Nie znaleziono zadania");
        if (cards[i].hidden) {
          f.review = review.firstChild.checked = false;
          Util.qsa('.chip[data-key="all"]', filters).forEach(b => b.click());
          const sel = Util.qs('.pick select', filters), box = Util.qs('input', hide);
          sel.value = 'all'; sel.dispatchEvent(new Event('change'));
          box.checked = false; box.dispatchEvent(new Event('change'));
        }
        remember(i);
        Util.jump(cards[i]);
      },
      /** po wczytaniu lub resecie postępu */
      sync() {
        notes = Util.store.get(noteKey, {}) || {};
        cards.forEach((card,i) => {
          const value = notes[tasks[i].id] || '';
          card.querySelector('.note-btn').textContent = value ? 'Moja notatka' : 'Dodaj notatkę';
          const area = card.querySelector('.note-text');
          if (area) area.value = value;
        });
        stars = Util.store.get(starKey, {}) || {};
        cards.forEach((card,i) => card.querySelector('.star').setAttribute('aria-pressed', !!stars[tasks[i].id]));
        done = Progress.load(mod.key);
        cards.forEach((card, i) => { const d = !!done[tasks[i].id]; card.classList.toggle('done', d); Util.qs('.done-toggle input', card).checked = d; });
        apply();
      },
    };
  }
  TaskBoard.of = {};         // id modułu -> { reveal, sync }


  /* --------------------------- Teoria --------------------------- */
  function Theory(root, mod, theory, lede) {
    root.innerHTML = Ui.header(mod, 'Teoria', lede) + '<div class="theory-nav" data-nav></div><div class="theory-body" data-body></div>';
    const nav = Util.qs('[data-nav]', root), body = Util.qs('[data-body]', root);
    const first = theory.groups[0].items[0].id;
    const show = id => {
      body.innerHTML = theory.sections[id] || '';
      Ui.upgradePres(body);
      // szeroka tabela przewija się sama, a nie razem z całą stroną
      Util.qsa('table', body).forEach(t => { if (!t.closest('.tbl-wrap')) { const w = Util.el('<div class="tbl-wrap"></div>'); t.replaceWith(w); w.appendChild(t); } });
      Util.qsa('.chip', nav).forEach(c => c.classList.toggle('on', c.dataset.key === id));
      Util.store.set('inf03hub_th_' + mod.id, id);
    };
    theory.groups.forEach(g => {
      const row = Ui.chips(g.label, g.items.map(it => ({ key: it.id, label: it.label })), null, id => { show(id); window.scrollTo({ top: 0 }); });
      nav.appendChild(row);
    });
    const saved = Util.store.get('inf03hub_th_' + mod.id, first);
    show(theory.sections[saved] ? saved : first);
    /** otwiera dział i przewija do n-tego nagłówka */
    Theory.of[mod.id] = (id, n) => { show(id); Util.jump(n ? Util.qsa('h2', body)[n] : nav); };
  }
  Theory.of = {};

  /* --------------------------- Baza .sql --------------------------- */
  function Database(root, mod, db) {
    root.innerHTML = Ui.header(mod, 'Baza do ćwiczeń', db.intro) +
      `<div class="card"><button type="button" class="btn primary" data-dl>↓ Pobierz ${esc(db.file)}</button>
        <div class="stats">${db.stats.map(([b, s]) => `<div class="stat"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>
        <div class="tbl-wrap">${db.table}</div>
        <p class="label">Pełny skrypt bazy</p>${Ui.code(db.sql, 'sql', { scroll: true, title: db.file })}</div>`;
    Util.qs('[data-dl]', root).addEventListener('click', () => { Util.download(db.file, db.sql); Util.toast('Pobieranie: ' + db.file); });
  }

  /* --------------------------- Piaskownica --------------------------- */
  function Sandbox(root, cfg) {
    // cfg: mod, title, lede, second: {label, lang}, start: {html, code}, base, report, checks(code)->[]
    const { mod } = cfg;
    root.innerHTML = Ui.header(mod, cfg.title, cfg.lede) +
      `<div class="sandbox">
        <div>
          <div class="editor"><label for="${mod.id}-sb-html">HTML</label><textarea id="${mod.id}-sb-html" spellcheck="false" data-html></textarea></div>
          <div class="editor"><label for="${mod.id}-sb-code">${esc(cfg.second.label)}</label><textarea id="${mod.id}-sb-code" spellcheck="false" data-code></textarea></div>
          <div class="badges"><button type="button" class="btn primary" data-run>▶ Uruchom</button><button type="button" class="btn" data-reset>Przywróć przykład</button>
          <span class="muted small">lub <span class="kbd">Ctrl</span> + <span class="kbd">Enter</span></span></div>
        </div>
        <div class="sb-out"><div class="live"><div class="live-h"><span>Podgląd strony</span></div>${Frames.tag()}</div>
          <div class="sb-err" data-err></div></div>
      </div>`;
    const ta = Util.qs('[data-html]', root), tc = Util.qs('[data-code]', root);
    const frame = Util.qs('iframe', root), err = Util.qs('[data-err]', root);
    frame.dataset.min = 420;
    let jsLine = 0;

    function run() {
      err.textContent = '';
      const built = Frames.build(cfg.second.lang === 'css'
        ? { html: ta.value, css: tc.value, base: cfg.base, helper: { noSubmit: true } }
        : { html: ta.value, js: tc.value, base: cfg.base, helper: { report: mod.id } });
      jsLine = built.jsLine;
      Frames.lazy(frame, { doc: () => built.doc });
      Frames.reload(frame);
      const warn = cfg.checks ? cfg.checks(tc.value) : [];
      if (warn.length) err.textContent = warn.join('\n');
    }
    function set(html, code) { ta.value = html; tc.value = code; run(); }
    window.addEventListener('message', e => {
      if (!e.data || e.data.infErr !== mod.id || e.source !== frame.contentWindow) return;
      const rel = e.data.line - jsLine + 1;
      err.textContent += `Błąd${rel >= 1 ? ` (linia ${rel} skryptu)` : ''}: ${e.data.msg}\n`;
    });
    [ta, tc].forEach(t => t.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const s = t.selectionStart; t.setRangeText('  ', s, t.selectionEnd, 'end');
      }
    }));
    Util.qs('[data-run]', root).addEventListener('click', run);
    Util.qs('[data-reset]', root).addEventListener('click', () => set(cfg.start.html, cfg.start.code));
    set(cfg.start.html, cfg.start.code);
    return { set };
  }


  /* ===================================================================
     Modules – definicje modułów
     =================================================================== */
  // short – nazwa w nawigacji; tag, title, topics – karta na ekranie startowym
  const MODS = {
    hc: {
      id: 'hc', key: 'inf03_html_css_done_v1', data: DATA.hc,
      short: (DATA.hc && DATA.hc.meta && DATA.hc.meta.short) || 'HTML & CSS',
      tag: 'HTML / CSS', title: 'Strony internetowe', topics: ['semantyka', 'tabele', 'formularze', 'selektory', 'flexbox'],
      views: [['theory', 'Teoria'], ['examples', 'Przykłady'], ['tasks', 'Zadania'], ['bugs', 'Znajdź błąd'], ['sandbox', 'Piaskownica']],
    },
    sql: {
      id: 'sql', short: 'SQL / Bazy danych', key: 'inf03_sql_kompendium_done_v1', data: DATA.sql,
      tag: 'MySQL', title: 'Bazy danych', topics: ['SELECT', 'JOIN', 'GROUP BY', 'DDL', 'GRANT'],
      views: [['theory', 'Teoria'], ['sim', 'Symulator'], ['examples', 'Przykłady'], ['tasks', 'Zadania'], ['db', 'Baza .sql']],
    },
    jp: {
      id: 'jp', short: 'JavaScript & PHP', key: 'inf03_js_php_done_v1', data: DATA.jp,
      tag: 'JS / PHP', title: 'Skrypty klienta i serwera', topics: ['DOM', 'zdarzenia', 'mysqli', 'pliki', 'sesje'],
      views: [['theory', 'Teoria'], ['examples', 'Przykłady'], ['tasks', 'Zadania'], ['sandbox', 'Piaskownica JS'], ['db', 'Baza .sql']],
    },
    gm: {
      id: 'gm', short: 'Grafika (GIMP)', key: 'inf03_gimp_done_v1', data: DATA.gm,
      tag: 'GIMP', title: 'Obróbka grafiki', topics: ['skalowanie', 'kadrowanie', 'warstwy', 'eksport'],
      views: [['theory', 'Teoria'], ['tasks', 'Zadania'], ['pitfalls', 'Najczęstsze błędy']],
    },
  };


  /* --------------------------- moduł HTML & CSS --------------------------- */
  const HC = {
    sandbox: null,
    previewDoc(html, css) { return Frames.build({ html, css, base: 'page', helper: { noSubmit: true } }).doc; },
    views: {
      theory(root, m) { Theory(root, m, m.data.theory, ''); },

      examples(root, m) {
        root.innerHTML = Ui.header(m, 'Przykłady', 'Kod HTML, arkusz CSS i działający podgląd. Najedź na podgląd, żeby zobaczyć efekty <code class="ic">:hover</code>.') +
          m.data.examples.map((ex, i) => `<article class="card"><span class="kicker">Przykład ${Util.pad(i + 1)}</span><h3>${esc(ex.title)}</h3><p class="muted">${esc(ex.desc)}</p>
            <div class="split"><div>${Ui.code(ex.html, 'html')}</div><div>${Ui.code(ex.css, 'css')}</div></div>
            <div class="live"><div class="live-h"><span>Podgląd na żywo</span></div>${Frames.tag()}</div></article>`).join('');
        Util.qsa('iframe.frame', root).forEach((f, i) => { const ex = m.data.examples[i]; Frames.lazy(f, { doc: () => HC.previewDoc(ex.html, ex.css) }); });
      },

      tasks(root, m) {
        const d = m.data;
        TaskBoard(root, {
          mod: m, tasks: d.tasks, topics: d.topics, langs: { html: 'HTML', css: 'CSS' },
          lede: 'W zadaniach HTML piszesz znaczniki, w zadaniach CSS kod HTML jest dany. Podgląd pokazuje oczekiwany efekt.',
          body: t => (t.lang === 'css' ? `<details class="given"><summary>Dany kod HTML (do niego piszesz CSS)</summary>${Ui.code(t.html, 'html')}</details>` : '') +
            `<div class="live"><div class="live-h"><span>Tak ma wyglądać efekt</span></div>${Frames.tag()}</div>
             <div class="reveal-box" data-sol hidden></div>`,
          actions: () => '<button type="button" class="btn sm" data-act="sandbox">Rozwiąż w piaskownicy</button><button type="button" class="btn sm ghost" data-act="sol">Pokaż rozwiązanie</button>',
          mount: (card, t) => Frames.lazy(Util.qs('iframe', card), { doc: () => HC.previewDoc(t.html, t.css) }),
          onAction(act, t, n, card, btn) {
            if (act === 'sandbox') return HC.toSandbox(t, n);
            const box = Util.qs('[data-sol]', card);
            if (!box.innerHTML) {
              box.innerHTML = '<p class="label">Wzorcowe rozwiązanie</p>' + (t.lang === 'css'
                ? Ui.code(t.css, 'css', { scroll: true })
                : `<div class="split"><div>${Ui.code(t.html, 'html', { scroll: true })}</div>${t.css ? `<div>${Ui.code(t.css, 'css', { scroll: true })}</div>` : ''}</div>`);
            }
            box.hidden = !box.hidden;
            btn.textContent = box.hidden ? 'Pokaż rozwiązanie' : 'Ukryj rozwiązanie';
          },
        });
      },

      bugs(root, m) {
        const bugs = m.data.bugs, c = Ui.countBy(bugs, 'kind');
        root.innerHTML = Ui.header(m, 'Znajdź błąd', '') +
          '<div class="filters" data-f></div>' +
          bugs.map((b, i) => `<article class="card" data-kind="${b.kind}">
            <div class="badges"><span class="kicker">Błąd ${Util.pad(i + 1)}</span><span class="badge acc">${LANG_NAME[b.kind]}</span></div>
            <h3>${esc(b.title)}</h3><p><b>Co miało działać:</b> ${esc(b.desc)}</p>
            <div class="bug-pane bad"><div class="pane-title">✗ Kod z błędem i jego efekt</div>
              <div class="split"><div>${Ui.code(b.bad_html, 'html')}${b.bad_css ? Ui.code(b.bad_css, 'css') : ''}</div>
              <div><div class="live bad">${Frames.tag()}</div></div></div></div>
            <div class="task-f"><button type="button" class="btn sm" data-fix>Pokaż poprawkę i wyjaśnienie</button></div>
            <div data-fixbox hidden><div class="callout callout--ok why"><b>Wyjaśnienie:</b> ${esc(b.why)}</div>
              <div class="bug-pane good"><div class="pane-title">✓ Poprawiony kod i efekt</div>
              <div class="split"><div>${Ui.code(b.good_html, 'html')}${b.good_css ? Ui.code(b.good_css, 'css') : ''}</div>
              <div><div class="live good">${Frames.tag()}</div></div></div></div></div>
          </article>`).join('');
        Util.qs('[data-f]', root).appendChild(Ui.chips('Rodzaj', [{ key: 'all', label: 'Wszystkie', count: bugs.length },
          { key: 'html', label: 'HTML', count: c.html || 0 }, { key: 'css', label: 'CSS', count: c.css || 0 }], 'all',
          k => Util.qsa('article[data-kind]', root).forEach(a => { a.hidden = !(k === 'all' || a.dataset.kind === k); })));
        Util.qsa('article[data-kind]', root).forEach((a, i) => {
          const b = bugs[i], [fb, fg] = Util.qsa('iframe', a);
          Frames.lazy(fb, { doc: () => HC.previewDoc(b.bad_html, b.bad_css) });
          Frames.lazy(fg, { doc: () => HC.previewDoc(b.good_html, b.good_css) });
          Util.qs('[data-fix]', a).addEventListener('click', e => {
            const box = Util.qs('[data-fixbox]', a); box.hidden = !box.hidden;
            e.target.textContent = box.hidden ? 'Pokaż poprawkę i wyjaśnienie' : 'Ukryj poprawkę';
          });
        });
      },


      sandbox(root, m) {
        HC.sandbox = Sandbox(root, {
          mod: m, title: 'Piaskownica HTML i CSS', base: 'page',
          lede: 'Wpisz zawartość <code class="ic">&lt;body&gt;</code> (albo cały dokument z <code class="ic">&lt;!DOCTYPE html&gt;</code>) i arkusz stylów. Przycisk „Rozwiąż w piaskownicy” przy zadaniu wczytuje tu jego dane.',
          second: { label: 'CSS', lang: 'css' },
          start: { html: '<h1>Moja strona</h1>\n<p class="info">Zmień kod i naciśnij Uruchom.</p>\n<ul>\n  <li>HTML</li>\n  <li>CSS</li>\n</ul>', code: 'h1 { color: #2563eb; }\n.info { background-color: #eaeef2; padding: 8px; }\nli:hover { color: red; }' },
          checks(css) {
            const w = [];
            if (/(^|[^:])\/\/[^\n]*/.test(css.replace(/url\([^)]*\)/g, ''))) w.push('Uwaga: w CSS jest „//” – komentarz w CSS zapisuje się tylko jako /* ... */.');
            if ((css.match(/{/g) || []).length !== (css.match(/}/g) || []).length) w.push('Uwaga: liczba nawiasów { i } się nie zgadza.');
            if (/\b(width|height|margin|padding|font-size|top|left|right|bottom)\s*:\s*[1-9]\d*\s*;/.test(css)) w.push('Uwaga: wartość liczbowa bez jednostki (np. width: 200;) zostanie zignorowana – dopisz px, % lub em.');
            return w;
          },
        });
      },
    },
    toSandbox(t, n) {
      Router.go('hc', 'sandbox');
      const head = `/* Zadanie ${n}: ${t.title} */\n`;
      if (t.lang === 'css') HC.sandbox.set(t.html, head + '\n');
      else {
        const lines = Ui.briefLines(t).map(l => l.replace(/--/g, '–'));
        HC.sandbox.set(`<!-- Zadanie ${n}: ${t.title}\n${lines.join('\n')}\n-->\n\n`, t.css || head);
      }
      window.scrollTo({ top: 0 });
    },
  };


  /* --------------------------- moduł SQL --------------------------- */
  const SQL = {
    views: {
      theory(root, m) { Theory(root, m, m.data.theory, ''); },

      sim(root, m) {
        const SIM = m.data.sim || {};
        root.innerHTML = Ui.header(m, 'Symulator krok po kroku', 'Prześledź, w jakiej kolejności serwer wykonuje zapytanie. Działają też strzałki ← → na klawiaturze.') +
          `<div class="card"><div class="sim-bar"><select data-sel aria-label="Scenariusz">${m.data.simOptions.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>
            <button type="button" class="btn" data-prev>← Wstecz</button><button type="button" class="btn primary" data-next>Dalej →</button><button type="button" class="btn ghost" data-reset>Od początku</button>
            <label class="check"><input type="checkbox" data-wrap checked> Zawijaj kod</label><span class="sim-step" data-step></span></div>
            <div class="sim-grid"><div><p class="label">Zapytanie</p><div class="sim-code wrap" data-code></div><div class="sim-msg" data-msg></div></div>
            <div><p class="label">Parametry kroku</p><div class="params" data-params></div><p class="label">Tabela po etapie</p><div data-table></div></div></div></div>`;
        const $ = s => Util.qs(s, root);
        let steps = [], at = -1;
        const table = (headers, rows) => `<div class="tbl-wrap"><table class="tbl tbl--result"><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => {
          const cells = Array.isArray(r) ? r : r.cells, cls = !Array.isArray(r) && r.cls ? ` class="${esc(r.cls)}"` : '';
          return `<tr${cls}>${cells.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`;
        }).join('')}</tbody></table></div>`;
        function paint() {
          Util.qsa('.sim-line', root).forEach(l => l.classList.remove('on'));
          $('[data-prev]').disabled = at <= 0;
          $('[data-next]').disabled = at >= steps.length - 1;
          $('[data-step]').textContent = at < 0 ? `gotowy · ${steps.length} kroków` : `krok ${at + 1} / ${steps.length}`;
          if (at < 0) {
            $('[data-params]').innerHTML = `<div class="param"><span>Status</span><b>czeka na start</b></div><div class="param"><span>Kroków</span><b>${steps.length}</b></div>`;
            $('[data-table]').innerHTML = '<p class="empty">Kliknij „Dalej”, żeby uruchomić symulację.</p>';
            $('[data-msg]').textContent = 'Kliknij „Dalej”, żeby prześledzić działanie zapytania.';
            return;
          }
          const s = steps[at];
          const line = root.querySelector(`.sim-line[data-l="${s.line}"]`); if (line) line.classList.add('on');
          $('[data-params]').innerHTML = Object.entries(s.vars).map(([k, v]) => `<div class="param"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
          $('[data-table]').innerHTML = table(s.headers, s.rows);
          $('[data-msg]').innerHTML = `<b>Krok ${at + 1}:</b> ${esc(s.msg)}`;
        }
        function load() {
          const spec = SIM[$('[data-sel]').value];
          if (!spec) return;
          steps = spec.buildSteps(); at = -1;
          $('[data-code]').innerHTML = spec.lines.map((l, i) => `<div class="sim-line" data-l="${i}"><span class="ln">${i + 1}</span><span>${Highlight.code(l.split(' --')[0], 'sql')}${l.includes(' --') ? '<small class="explain">' + esc(l.slice(l.indexOf(' --')+3).trim()) + '</small>' : ''}</span></div>`).join('');
          paint();
        }
        $('[data-wrap]').onchange = e => $('[data-code]').classList.toggle('wrap', e.target.checked);
        $('[data-sel]').addEventListener('change', load);
        $('[data-next]').addEventListener('click', () => { if (at < steps.length - 1) { at++; paint(); } });
        $('[data-prev]').addEventListener('click', () => { if (at > 0) { at--; paint(); } });
        $('[data-reset]').addEventListener('click', load);
        document.addEventListener('keydown', e => {
          if (root.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
          if (e.key === 'ArrowRight') $('[data-next]').click();
          if (e.key === 'ArrowLeft') $('[data-prev]').click();
        });
        load();
      },

      examples(root, m) {
        const ex = m.data.examples, names = Object.fromEntries(m.data.topics), c = Ui.countBy(ex, 'topic');
        root.innerHTML = Ui.header(m, 'Przykłady', 'Zapytania z komentarzami i prawdziwymi wynikami z bazy ćwiczeniowej.') + '<div class="filters" data-f></div>' +
          ex.map((e, i) => `<article class="card" data-topic="${esc(e.topic)}"><div class="badges"><span class="kicker">Przykład ${Util.pad(i + 1)}</span><span class="badge acc">${esc(names[e.topic])}</span></div>
            <h3>${esc(e.title)}</h3>${Ui.code(e.code.trim(), 'sql')}<p class="result-label">Wynik</p>${Ui.resultTable(e.result)}</article>`).join('');
        Util.qs('[data-f]', root).appendChild(Ui.chips('Temat', [{ key: 'all', label: 'Wszystkie', count: ex.length }]
          .concat(m.data.topics.filter(([k]) => c[k]).map(([k, l]) => ({ key: k, label: l, count: c[k] }))), 'all',
          k => Util.qsa('article[data-topic]', root).forEach(a => { a.hidden = !(k === 'all' || a.dataset.topic === k); })));
      },

      tasks(root, m) {
        const d = m.data;
        TaskBoard(root, {
          mod: m, tasks: d.tasks, topics: d.topics, langs: null,
          lede: 'Pracujesz na bazie z zakładki „Baza .sql”. Wyniki zakładają świeży import, więc po INSERT, UPDATE, DELETE i ALTER wczytaj bazę ponownie.',
          body: (t, n) => `<div class="reveal-box" data-box="hint" hidden><div class="hint"><b>Wskazówka:</b> ${esc(t.hint)}</div></div>
            <div class="reveal-box" data-box="result" hidden><p class="result-label">Oczekiwany wynik</p>${Ui.resultTable(t.result)}</div>
            <div class="reveal-box" data-box="sol" hidden></div>`,
          actions: () => `<button type="button" class="btn sm ghost" data-act="hint">Podpowiedź</button>
            <button type="button" class="btn sm ghost" data-act="result">Oczekiwany wynik</button>
            <button type="button" class="btn sm ghost" data-act="sol">Rozwiązanie</button>`,
          onAction(act, t, n, card, btn) {
            const box = Util.qs(`[data-box="${act}"]`, card);
            if (act === 'sol' && !box.innerHTML) box.innerHTML = '<p class="result-label">Przykładowe rozwiązanie</p>' + Ui.code(t.solution, 'sql');
            box.hidden = !box.hidden;
            btn.classList.toggle('on', !box.hidden);
          },
        });
      },


      db(root, m) { Database(root, m, m.data.db); },
    },
  };


  /* --------------------------- moduł JavaScript & PHP --------------------------- */
  const JP = {
    sandbox: null,
    items: new Map(),          // uid -> zadanie/przykład (dla podglądów)
    jsDoc(item) { return Frames.build({ html: item.html, js: item.code, base: 'app' }).doc; },
    demo(d, item) {
      Object.entries(item.demo || {}).forEach(([id, v]) => {
        const el = d.getElementById(id); if (!el) return;
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!v; else el.value = v;
      });
    },
    live(item, uid) {
      JP.items.set(uid, item);
      if (item.lang === 'js') {
        return `<div class="live" data-uid="${uid}"><div class="live-h"><span>Działający kod wzorcowy – przetestuj</span>
          <button type="button" class="btn sm ghost" data-reload>Przywróć</button></div>${Frames.tag()}</div>`;
      }
      return `<div class="php" data-uid="${uid}"><div class="php-h">Wynik skryptu PHP (wygenerowany przez serwer PHP + MySQL) · wybierz dane wejściowe</div>
        <div class="variants">${item.runs.map((r, i) => `<button type="button" class="variant${i ? '' : ' on'}" data-run="${i}">${esc(r.label)}</button>`).join('')}</div><div data-out></div></div>`;
    },
    renderRun(box, item, i) {
      const r = item.runs[i], out = (r.output || '').trim();
      const inputs = [];
      if (r.post && Object.keys(r.post).length) inputs.push('$_POST = ' + JSON.stringify(r.post));
      if (r.get && Object.keys(r.get).length) inputs.push('$_GET = ' + JSON.stringify(r.get));
      if (r.cookie && Object.keys(r.cookie).length) inputs.push('$_COOKIE = ' + JSON.stringify(r.cookie));
      if (r.session) inputs.push('$_SESSION = ' + JSON.stringify(r.session));
      let h = out ? Frames.tag('', 'allow-same-origin') : '<div class="php-empty">(skrypt nic nie wypisał – brak danych z formularza)</div>';
      h += `<div class="php-meta">Dane wejściowe: ${inputs.length ? esc(inputs.join(', ')) : 'brak (zwykłe otwarcie strony)'}</div>`;
      if (r.files_after) {
        const before = r.files_before || {}, names = [...new Set(Object.keys(before).concat(Object.keys(r.files_after)))];
        if (names.length) {
          h += '<p class="label">Pliki w folderze skryptu – przed i po</p>' + names.map(nm => `<div class="split">
            <div>${Ui.code(before[nm] === undefined ? '(plik nie istniał)' : before[nm], 'txt', { title: nm + ' – przed' })}</div>
            <div>${Ui.code(r.files_after[nm] === undefined ? '(plik nie istnieje)' : r.files_after[nm], 'txt', { title: nm + ' – po' })}</div></div>`).join('');
        }
      }
      if (r.verify) h += '<p class="label">Stan tabeli po wykonaniu skryptu</p>' + Ui.resultTable({ headers: r.verify.headers, rows: r.verify.rows });
      if (out) h += `<details class="given"><summary>Kod HTML wygenerowany przez PHP</summary>${Ui.code(out, 'html', { scroll: true })}</details>`;
      box.innerHTML = h;
      const f = Util.qs('iframe', box);
      if (f) {
        f.dataset.min = 40;
        const body = item.wrap ? item.wrap.replace('{}', out) : out;
        Frames.lazy(f, { doc: () => `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><style>body{margin:12px;font:15px/1.5 "Times New Roman",serif;color:#111;background:#fff}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:3px 8px}img{background:#eaeef2;min-width:40px;min-height:30px}</style></head><body>${Frames.localFiles(body)}</body></html>` });
      }
    },
    mountLive(scope) {
      Util.qsa('[data-uid]', scope).forEach(box => {
        const item = JP.items.get(box.dataset.uid);
        if (item.lang === 'js') Frames.lazy(Util.qs('iframe', box), { doc: () => JP.jsDoc(item), onload: d => JP.demo(d, item) });
        else JP.renderRun(Util.qs('[data-out]', box), item, 0);
      });
    },
    bindLive(scope) {
      scope.addEventListener('click', e => {
        const v = e.target.closest('.variant'), rl = e.target.closest('[data-reload]');
        if (v) {
          const box = v.closest('[data-uid]');
          Util.qsa('.variant', box).forEach(b => b.classList.toggle('on', b === v));
          JP.renderRun(Util.qs('[data-out]', box), JP.items.get(box.dataset.uid), +v.dataset.run);
        } else if (rl) {
          Frames.reload(Util.qs('iframe', rl.closest('[data-uid]')));
        }
      });
    },
    views: {
      theory(root, m) { Theory(root, m, m.data.theory, 'JavaScript, PHP i lista kontrolna na egzamin.'); },

      examples(root, m) {
        const ex = m.data.examples, c = Ui.countBy(ex, 'lang');
        root.innerHTML = Ui.header(m, 'Przykłady', 'Wzorcowe zadania z omówieniem w komentarzach. Przykłady JavaScript działają na żywo, wyniki PHP pochodzą z prawdziwego serwera.') +
          '<div class="filters" data-f></div>' +
          ex.map((e, i) => `<article class="card" data-lang="${e.lang}"><div class="badges"><span class="kicker">Przykład ${Util.pad(i + 1)}</span><span class="badge acc">${LANG_NAME[e.lang]}</span></div>
            <h3>${esc(e.title)}</h3><p><b>Polecenie:</b> ${esc(e.desc)}</p>
            <div class="split"><div>${Ui.code(e.html, 'html')}</div><div>${Ui.code(e.code, e.lang)}</div></div>${JP.live(e, 'jpex' + i)}</article>`).join('');
        Util.qs('[data-f]', root).appendChild(Ui.chips('Język', [{ key: 'all', label: 'Wszystkie', count: ex.length },
          { key: 'js', label: 'JavaScript', count: c.js || 0 }, { key: 'php', label: 'PHP', count: c.php || 0 }], 'all',
          k => Util.qsa('article[data-lang]', root).forEach(a => { a.hidden = !(k === 'all' || a.dataset.lang === k); })));
        JP.mountLive(root); JP.bindLive(root);
      },

      tasks(root, m) {
        const d = m.data;
        TaskBoard(root, {
          mod: m, tasks: d.tasks, topics: d.topics, langs: { js: 'JavaScript', php: 'PHP' },
          lede: 'Zadania JavaScript rozwiążesz w piaskownicy. Przy zadaniach PHP zobaczysz prawdziwy wynik skryptu dla wybranych danych.',
          body: (t, n) => JP.live(t, 'jpt' + n) + '<div class="reveal-box" data-sol hidden></div>',
          actions: t => (t.lang === 'js' ? '<button type="button" class="btn sm" data-act="sandbox">Rozwiąż w piaskownicy</button>' : '') +
            '<button type="button" class="btn sm ghost" data-act="sol">Pokaż rozwiązanie</button>',
          mount: card => JP.mountLive(card),
          onAction(act, t, n, card, btn) {
            if (act === 'sandbox') return JP.toSandbox(t, n);
            const box = Util.qs('[data-sol]', card);
            if (!box.innerHTML) box.innerHTML = `<p class="label">Wzorcowe rozwiązanie</p><div class="split"><div>${Ui.code(t.html, 'html', { scroll: true })}</div><div>${Ui.code(t.code, t.lang, { scroll: true })}</div></div>`;
            box.hidden = !box.hidden;
            btn.textContent = box.hidden ? 'Pokaż rozwiązanie' : 'Ukryj rozwiązanie';
          },
        });
        JP.bindLive(root);
      },


      sandbox(root, m) {
        JP.sandbox = Sandbox(root, {
          mod: m, title: 'Piaskownica JavaScript', base: 'app',
          lede: 'Wpisz HTML formularza i skrypt, a potem uruchom. „Rozwiąż w piaskownicy” przy zadaniu JS wczytuje tu jego HTML i pusty szkielet funkcji. Błędy skryptu pojawią się pod podglądem.',
          second: { label: 'JavaScript', lang: 'js' },
          start: {
            html: '<label>Liczba: <input type="number" id="x"></label>\n<button type="button" onclick="oblicz()">Oblicz</button>\n<p id="wynik"></p>',
            code: 'function oblicz() {\n  let x = Number(document.getElementById("x").value);\n  document.getElementById("wynik").innerHTML = "Kwadrat liczby: " + (x * x);\n}',
          },
        });
      },

      db(root, m) { Database(root, m, m.data.db); },
    },
    toSandbox(t, n) {
      Router.go('jp', 'sandbox');
      const fn = (t.code.match(/function\s+(\w+)\s*\(/) || [0, 'rozwiazanie'])[1];
      JP.sandbox.set(t.html, `// Zadanie ${n}: ${t.title}\n${Ui.briefLines(t).map(l => '// ' + l).join('\n')}\n\nfunction ${fn}() {\n  // Twój kod\n}\n`);
      window.scrollTo({ top: 0 });
    },
  };


  /* --------------------------- moduł Grafika (GIMP) --------------------------- */
  const GM = {
    specs: new WeakMap(),      // figure -> { spec, files }
    io: null,
    /** `kod`, [[Menu → Polecenie…]], {{Ctrl+E}}, **wyróżnienie** */
    rich(s) {
      return Util.rich(s)
        .replace(/\[\[(.+?)\]\]/g, '<span class="mpath">$1</span>')
        .replace(/\{\{(.+?)\}\}/g, '<kbd class="kbd">$1</kbd>')
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    },
    /** miejsce na obrazek; canvas powstaje dopiero przy przewinięciu */
    slot: (key, i) => `<figure class="gfx" data-gfx="${key}" data-i="${i}"><figcaption></figcaption></figure>`,
    mount(root, find) {
      if (!GM.io && 'IntersectionObserver' in window) {
        GM.io = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { GM.io.unobserve(e.target); GM.draw(e.target); } }), { rootMargin: '700px 0px' });
      }
      Util.qsa('[data-gfx]', root).forEach(fig => {
        GM.specs.set(fig, find(fig.dataset.gfx, +fig.dataset.i));
        if (GM.io) GM.io.observe(fig); else GM.draw(fig);
      });
    },
    draw(fig) {
      const { spec, files } = GM.specs.get(fig), cap = Util.qs('figcaption', fig);
      let c;
      if (spec.frames) return GM.animate(fig, spec, files);
      try { c = window.INF_GFX.build(spec, files); } catch (e) { console.error(e); cap.textContent = 'Nie udało się narysować podglądu.'; return; }
      const size = `${c.width} × ${c.height} px`, clear = spec.scene ? !(spec.p && spec.p.bg) : true;
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${spec.name || spec.cap}, ${size}`);
      if (spec.page) c.style.background = spec.page;
      else if (spec.alpha || (spec.name && /png$/.test(spec.name) && !spec.ops && clear)) c.classList.add('checker');
      if (fig.dataset.gfx === 'out') {      // ta sama skala co „Przed”, żeby było widać zmianę rozmiaru
        const src = files[0], k = Math.min(1, 480 / src.w, 280 / src.h);
        const want = c.width / c.height > 4 ? 480 : Math.max(c.width * k, 160);
        c.style.width = Math.round(Math.min(c.width, want, 280 * c.width / c.height)) + 'px';
      }
      fig.insertBefore(c, cap);
      cap.innerHTML = spec.cap ? esc(spec.cap) : `<b>${esc(spec.name)}</b> ${size}`;
    },
    /** animowany GIF: klatki odtwarzane na jednym canvas, z przyciskiem pauzy */
    animate(fig, spec, files) {
      const imgs = spec.frames.map(i => window.INF_GFX.build(files[i], files)), c = document.createElement('canvas');
      c.width = imgs[0].width; c.height = imgs[0].height;
      const g = c.getContext('2d'), size = `${c.width} × ${c.height} px`;
      let at = 0, on = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const paint = () => { g.clearRect(0, 0, c.width, c.height); g.drawImage(imgs[at], 0, 0); };
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${spec.name}, ${size}, animacja z ${imgs.length} klatek`);
      paint(); fig.prepend(c);
      Util.qs('figcaption', fig).innerHTML = `<b>${esc(spec.name)}</b> ${size}, klatka co ${spec.delay} ms`;
      const btn = Util.el('<button type="button" class="btn sm anim-btn"></button>'), label = () => { btn.textContent = on ? 'Zatrzymaj animację' : 'Odtwórz animację'; };
      btn.addEventListener('click', () => { on = !on; label(); }); label(); fig.appendChild(btn);
      setInterval(() => { if (on && !document.hidden && c.offsetParent) { at = (at + 1) % imgs.length; paint(); } }, spec.delay);
    },
    views: {
      theory(root, m) { Theory(root, m, m.data.theory, 'Ściągawki do GIMP-a 2.10 i 3.0 z polskim menu.'); },

      tasks(root, m) {
        const d = m.data;
        TaskBoard(root, {
          mod: m, tasks: d.tasks, topics: d.topics, langs: null,
          lede: 'Pobierz plik startowy, otwórz go w GIMP-ie i odtwórz efekt „Po”. Wymiary i nazwa pliku mają się zgadzać z treścią.',
          rich: GM.rich,
          body: t => `<div class="ba"><div><p class="ba-h">Przed</p>${t.files.map((_, i) => GM.slot('files', i)).join('')}</div>
              <div><p class="ba-h">Po</p>${t.out.map((_, i) => GM.slot('out', i)).join('')}</div></div>
            <div class="reveal-box" data-steps hidden><ol class="steps">${t.steps.map(s => `<li>${GM.rich(s)}</li>`).join('')}</ol></div>`,
          actions: t => t.files.map((x, i) => `<button type="button" class="btn sm primary" data-act="dl" data-i="${i}">Pobierz plik startowy${t.files.length > 1 ? ': ' + esc(x.name) : ''}</button>`).join('') +
            '<button type="button" class="btn sm" data-act="steps" aria-expanded="false">Pokaż instrukcję krok po kroku</button>',
          mount: (card, t) => GM.mount(card, (key, i) => ({ spec: t[key][i], files: t.files })),
          onAction(act, t, n, card, btn) {
            if (act === 'dl') {
              const file = t.files[+btn.dataset.i];
              window.INF_GFX.blob(file)
                .then(b => { Util.download(file.name, b); Util.toast('Pobieranie: ' + file.name); })
                .catch(() => Util.toast('Nie udało się utworzyć pliku'));
              return;
            }
            const box = Util.qs('[data-steps]', card);
            box.hidden = !box.hidden;
            btn.textContent = box.hidden ? 'Pokaż instrukcję krok po kroku' : 'Ukryj instrukcję';
            btn.setAttribute('aria-expanded', String(!box.hidden));
          },
        });
      },

      pitfalls(root, m) {
        const list = m.data.pitfalls;
        root.innerHTML = Ui.header(m, 'Najczęstsze błędy', '') +
          list.map((p, i) => `<article class="card" data-n="${i}"><h3>${esc(p.title)}</h3>
            <p>${GM.rich(p.why)}</p><p class="fix"><b>Jak zrobić dobrze:</b> ${GM.rich(p.fix)}</p>
            ${p.bad ? `<div class="ba"><div><p class="ba-h no">Źle</p>${GM.slot('bad', 0)}</div><div><p class="ba-h yes">Dobrze</p>${GM.slot('good', 0)}</div></div>` : ''}</article>`).join('');
        Util.qsa('article[data-n]', root).forEach(a => GM.mount(a, key => ({ spec: list[+a.dataset.n][key], files: [] })));
      },
    },
  };

  const IMPL = { hc: HC, sql: SQL, jp: JP, gm: GM };


  /* ===================================================================
     Hub
     =================================================================== */
  function viewCount(id, v) {
    const d = MODS[id].data;
    const map = { examples: d.examples, tasks: d.tasks, bugs: d.bugs, sim: d.simOptions, pitfalls: d.pitfalls };
    return map[v] ? map[v].length : null;
  }
  /** pasek z segmentami; szerokość segmentu = liczba zadań w dziale, wypełnienie = ukończone */
  function segBar(parts) {
    return `<div class="bar" aria-hidden="true">${parts.map(p =>
      `<i style="flex-grow:${p.total}" title="${esc(p.label)}: ${p.done} / ${p.total}"><b style="width:${p.done / p.total * 100}%"></b></i>`).join('')}</div>`;
  }
  /** ostatnio otwarte miejsce -> { href, mod, view } albo null */
  function lastPlace() {
    const last = Util.store.get('inf03hub_last', {}) || {};
    // starszy zapis nie ma klucza inf03hub_recent: bierzemy ostatnio dopisany moduł
    const id = Util.store.get('inf03hub_recent', null) || Object.keys(last).pop(), m = MODS[id];
    const v = m && m.views.find(([k]) => k === last[id]);
    if (!v) return null;
    let label = v[1];
    if (v[0] === 'tasks') {
      const tid = Util.store.get('inf03_task_' + id, null);
      const i = m.data.tasks.findIndex(t => t.id === tid);
      if (i >= 0) return {href: taskUrl(m, tid), mod: m.short, view: 'Zadanie ' + (i+1) + ' · ' + m.data.tasks[i].title};
    }
    if (v[0] === 'theory') {
      const sec = Util.store.get('inf03hub_th_' + id, null);
      const it = m.data.theory.groups.flatMap(g => g.items).find(x => x.id === sec);
      if (it) label += ': ' + it.label;
    }
    return { href: `#/${id}/${v[0]}`, mod: m.short, view: label };
  }
  const paths = {
    hc:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
    sql:'M3 6a9 3.5 0 1 0 18 0 9 3.5 0 1 0-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
    jp:'M3 5l7 7-7 7M12 19h9',
    gm:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8a1 1 0 1 0 0 .1',
    link:'M10 14l4-4M7 11l-3 3a4.25 4.25 0 0 0 6 6l3-3M11 7l3-3a4.25 4.25 0 0 1 6 6l-3 3',
    star:'M12 2l3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1z',
    home:'M3 10l9-8 9 8v11h-7v-7h-4v7H3z',
    theme:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18v18',
    arrow:'M5 12h14m-6-6 6 6-6 6'
  };
  function icon(k) {
    return `<svg class="symbol" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  }
  function taskUrl(m, id) { return '#/' + m.id + '/tasks/' + id; }
  function openTask(m, id) {
    if (location.hash === taskUrl(m,id)) Router.resolve();
    else location.hash = taskUrl(m,id);
  }
  function renderHub(root) {
    const last = Util.store.get('inf03hub_last', {}) || {}, place = lastPlace();
    const stats = Object.values(MODS).map(m => {
      return { m, label: m.short, total: m.data.tasks.length, done: Progress.count(m.key, m.data.tasks) };
    });
    const all = stats.reduce((n, s) => n + s.total, 0), sum = stats.reduce((n, s) => n + s.done, 0);
    root.innerHTML = `<header class="hub-h"><div><h1>Repetytorium INF.03</h1>
          <p>Tworzenie i administrowanie stronami i aplikacjami internetowymi oraz bazami danych</p></div>
        <button type="button" class="btn primary" data-hub="random">Losuj zadania</button></header>
      <div class="hub-bar">
        <p class="num"><b>${sum} / ${all}</b> zadań</p>${segBar(stats)}
        <div class="hub-act" role="group" aria-label="Kopia postępu">
          <button type="button" class="btn sm" data-hub="save" title="Kopia JSON zawiera również notatki i oznaczenia do powtórki">Zapisz postęp</button>
          <button type="button" class="btn sm" data-hub="load" title="Dopisz ukończone zadania z pliku .json">Wczytaj postęp</button>
          <button type="button" class="btn sm danger" data-hub="reset" title="Odznacz wszystkie zadania"${sum ? '' : ' disabled'}>Resetuj</button>
        </div>
      </div>
      ${place ? `<p class="resume">Kontynuuj naukę <a href="${place.href}">${esc(place.mod)} → ${esc(place.view)}</a></p>` : ''}
      <div class="hub-grid">${stats.map(({ m, total, done }) => `<a class="mod-card" data-unit="${m.id}" href="#/${m.id}/${last[m.id] || 'theory'}">
        <span class="unit">${icon(m.id)}${esc(m.tag)}<span>${icon("arrow")}</span></span>
        <h2>${esc(m.title)}</h2>
        <p class="topics">${m.topics.map(esc).join(' · ')}</p>
        <div class="mod-prog">${segBar([{label:m.short,total,done}])}<span class="num">${done} / ${total}</span></div>
      </a>`).join('')}</div>`;
  }
  // Wylosowany zestaw istnieje tylko w bieżącej karcie.
  function randomTask() {
    const box = Util.el(`<dialog class="draw" aria-label="Losowanie zadań"><form>
      <h2>Losuj zadania</h2>
      <label>Moduł<select name="module"><option value="">Wszystkie moduły</option>
      ${Object.values(MODS).map(m => `<option value="${m.id}">${esc(m.short)}</option>`).join('')}</select></label>
      <label>Temat<select name="topic"></select></label>
      <label>Poziom<select name="level"><option value="">Wszystkie</option>${LEVELS.map(([id,n])=>`<option value="${id}">${n}</option>`).join('')}</select></label>
      <label>Liczba zadań<input type="number" name="count" min="1" value="1" required></label>
      <label>Minutnik (0 wyłącza)<input type="number" name="minutes" min="0" max="480" value="0" required></label>
      <label class="check"><input name="done" type="checkbox"> Uwzględnij wykonane</label>
      <label class="check"><input name="review" type="checkbox"> Tylko do powtórki</label>
      <span role="status"></span>
      <div><button type="button" class="btn">Anuluj</button> <button type="submit" class="btn primary">Rozpocznij</button></div>
    </form></dialog>`);
    document.body.append(box);
    const form = box.querySelector('form'), f = form.elements;
    box.onclose = () => box.remove();
    box.querySelector('button').onclick = () => box.close();
    let pool;
    function update() {
      pool = Object.values(MODS).filter(m => !f.module.value || m.id === f.module.value).flatMap(m => {
        const done = Progress.load(m.key), stars = Util.store.get('inf03_review_'+m.id,{});
        return m.data.tasks.filter(t => (f.done.checked || !done[t.id]) && (!f.review.checked || stars[t.id])
          && (!f.topic.value || t.topic === f.topic.value) && (!f.level.value || t.level === f.level.value)).map(t => [m,t.id]);
      });
      box.querySelector('[role=status]').textContent = 'Dostępne zadania: ' + pool.length;
      f.count.max = pool.length;
      box.querySelector('[type=submit]').disabled = !pool.length;
    }
    function topics() {
      const m = MODS[f.module.value];
      f.topic.replaceChildren(new Option('Wszystkie tematy',''));
      f.topic.disabled = !m;
      if (m) m.data.topics.forEach(([id,label]) => { if (m.data.tasks.some(t => t.topic===id)) f.topic.add(new Option(label,id)); });
      update();
    }
    f.module.onchange = topics;
    form.onchange = update;
    form.onsubmit = e => {
      e.preventDefault();
      if (!pool.length) return;
      for (let i=pool.length-1;i>0;i--) {
        const j = Math.floor(Math.random()*(i+1));
        [pool[i],pool[j]]=[pool[j],pool[i]];
      }
      box.close();
      startSet(pool.slice(0,+f.count.value),+f.minutes.value);
    };
    topics(); box.showModal();
  }
  function startSet(items, minutes) {
    document.querySelector('.practice [data-stop]')?.click();
    let at = 0, timer;
    const bar = Util.el('<div class="practice"><button class="btn sm" data-back>Wstecz</button><button class="btn sm" data-position></button><button class="btn sm" data-forward>Dalej</button><span></span><button class="btn sm" data-stop>Zakończ</button></div>');
    document.getElementById('stage').prepend(bar);
    const get = k => bar.querySelector('[data-'+k+']');
    function go(i) {
      at = i; get('position').textContent = 'Zestaw ' + (at+1) + ' / ' + items.length;
      get('back').disabled = !at; get('forward').disabled = at===items.length-1;
      openTask(...items[at]);
    }
    get('position').onclick = () => go(at);
    get('back').onclick = () => go(at-1);
    get('forward').onclick = () => go(at+1);
    get('stop').onclick = () => { clearInterval(timer); bar.remove(); };
    if (minutes) {
      const end = Date.now()+minutes*60000;
      const tick = () => {
        const seconds = Math.max(0, Math.ceil((end-Date.now())/1000));
        bar.querySelector('span').textContent = Math.floor(seconds/60)+':'+Util.pad(seconds%60);
        if (!seconds) {clearInterval(timer); Util.toast('Czas minął. Możesz dokończyć zestaw.');}
      };
      timer = setInterval(tick, 1000); tick();
    }
    go(0);
  }


  /* ===================================================================
     Search – wyszukiwarka zadań i teorii (Ctrl+K)
     =================================================================== */
  const Search = {
    index: null, hits: [], at: 0,
    /** małe litery bez polskich znaków; długość tekstu się nie zmienia (potrzebne do podświetleń) */
    norm: s => String(s).split('').map(ch => { const b = ch.toLowerCase().normalize('NFD')[0]; return b === 'ł' ? 'l' : /[()<>"„”'`\/]/.test(b) ? ' ' : b; }).join(''),
    plain: s => String(s).replace(/[`*]|\[\[|\]\]|\{\{|\}\}/g, ''),
    build() {
      const list = [];
      const add = (mod, title, where, tags, body, go) => list.push({ mod, title, where, go, t: Search.norm(title), g: Search.norm(tags), b: Search.norm(body) });
      Object.values(MODS).forEach(m => {
        const topics = Object.fromEntries(m.data.topics);
        m.data.tasks.forEach((t, i) => {
          const body = [t.intro || t.desc, ...(t.req || []), t.hint, ...(t.steps || [])].filter(Boolean).join(' ');
          add(m, t.title, `Zadanie ${i + 1} · ${LEVEL_NAME[t.level]}`,
            [m.short, topics[t.topic], LANG_NAME[t.lang], LEVEL_NAME[t.level], t.ref, t.tags, 'zadanie'].filter(Boolean).join(' '), Search.plain(body),
            () => { openTask(m, t.id); });
        });
        m.data.theory.groups.forEach(gr => gr.items.forEach(it => {
          const box = document.createElement('template'); box.innerHTML = m.data.theory.sections[it.id];
          // jedna pozycja na każdy nagłówek h2 (tekst do następnego nagłówka)
          const parts = [];
          (function walk(n) {
            n.childNodes.forEach(k => {
              if (k.nodeName === 'H2') parts.push({ title: k.textContent.trim(), text: '' });
              else if (k.nodeType === 3) { if (!parts.length) parts.push({ title: '', text: '' }); parts[parts.length - 1].text += k.data + ' '; }
              else walk(k);
            });
          })(box.content);
          const lead = parts.length && !parts[0].title ? parts.shift().text : '';
          if (!parts.length) parts.push({ title: it.label, text: lead });
          parts.forEach((p, n) => add(m, p.title, `Teoria · ${it.label}`, [m.short, gr.label, it.label, 'teoria'].join(' '), (n ? '' : lead) + p.text,
            () => { Router.go(m.id, 'theory'); Theory.of[m.id](it.id, n); }));
        }));
      });
      return list;
    },
    find(q) {
      const words = Search.norm(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
      const start = (s, w) => s.startsWith(w) || s.includes(' ' + w);
      return Search.index.map((e, i) => {
        let sum = 0;
        for (const w of words) {
          const v = start(e.t, w) ? 12 : e.t.includes(w) ? 8 : start(e.g, w) ? 5 : start(e.b, w) ? 2 : e.b.includes(w) && w.length > 2 ? 1 : 0;
          if (!v) return null; sum += v;
        }
        if (e.t.includes(words.join(' '))) sum += 6;
        return { e, sum, i };
      }).filter(Boolean).sort((a, b) => b.sum - a.sum || a.i - b.i).map(x => x.e);
    },
    mark(title, q) {
      const n = Search.norm(title), on = new Array(title.length).fill(false);
      Search.norm(q).split(/\s+/).filter(Boolean).forEach(w => { for (let i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + 1)) on.fill(true, i, i + w.length); });
      let out = ''; for (let i = 0; i < title.length; i++) out += (on[i] && !on[i - 1] ? '<mark>' : '') + esc(title[i]) + (on[i] && !on[i + 1] ? '</mark>' : '');
      return out;
    },
    init() {
      const $ = id => document.getElementById(id);
      const box = $('search'), input = $('searchInput'), list = $('searchList'), info = $('searchInfo'), MAX = 30;
      const pick = i => {
        Search.at = i;
        Util.qsa('[role="option"]', list).forEach((o, k) => { o.setAttribute('aria-selected', String(k === i)); if (k === i) o.scrollIntoView({ block: 'nearest' }); });
        if (Search.hits.length) input.setAttribute('aria-activedescendant', 'hit' + i); else input.removeAttribute('aria-activedescendant');
      };
      const render = () => {
        const q = input.value.trim(), all = Search.find(q);
        Search.hits = all.slice(0, MAX);
        list.innerHTML = Search.hits.map((e, i) => `<div role="option" id="hit${i}" data-i="${i}"><b>${Search.mark(e.title, q)}</b><span><i>${esc(e.mod.short)}</i> · ${esc(e.where)}</span></div>`).join('');
        list.scrollTop = 0;
        info.textContent = !q ? 'Wpisz temat, polecenie albo symbol arkusza, np. join, maska, INF.03-01-25.06.'
          : !all.length ? `Brak wyników dla „${q}”. Spróbuj krótszego słowa.`
          : all.length > MAX ? `Pierwsze ${MAX} z ${all.length} wyników. Dopisz słowo, żeby zawęzić.` : '';
        pick(0);
      };
      const open = () => { if (document.querySelector('dialog[open]')) return; if (box.open) return; if (!Search.index) Search.index = Search.build(); box.showModal(); input.select(); render(); };
      const choose = i => { const e = Search.hits[i]; if (!e) return; box.close(); document.getElementById('rail').classList.remove('open'); e.go(); };
      $('searchBtn').addEventListener('click', open);
      if (/Mac|iPhone|iPad/.test(navigator.platform)) Util.qs('kbd', $('searchBtn')).textContent = '⌘ K';
      document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (box.open) box.close(); else open(); }
      });
      input.addEventListener('input', render);
      input.addEventListener('keydown', e => {
        const n = Search.hits.length;
        if (e.key === 'ArrowDown' && n) { e.preventDefault(); pick((Search.at + 1) % n); }
        else if (e.key === 'ArrowUp' && n) { e.preventDefault(); pick((Search.at + n - 1) % n); }
        else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); choose(Search.at); }
        else if (e.key === 'Escape') { e.preventDefault(); box.close(); }
      });
      list.addEventListener('click', e => { const o = e.target.closest('[role="option"]'); if (o) choose(+o.dataset.i); });
      box.addEventListener('click', e => { if (e.target === box) box.close(); });
      $('searchClose').addEventListener('click', () => box.close());
    },
  };


  /* ===================================================================
     Backup – zapis, wczytanie i reset postępu (przyciski na ekranie startowym)
     =================================================================== */
  const Backup = {
    save() {
      const progress = {}; let n = 0;
      Object.values(MODS).forEach(m => { progress[m.key] = Progress.load(m.key); n += Progress.count(m.key, m.data.tasks); });
      const d = new Date(), day = `${d.getFullYear()}-${Util.pad(d.getMonth() + 1)}-${Util.pad(d.getDate())}`;
      const text = JSON.stringify({ app: 'inf03-hub', version: 2, notes:Object.fromEntries(Object.keys(MODS).map(id => [id,Util.store.get('inf03_notes_'+id,{})])), review:Object.fromEntries(Object.keys(MODS).map(id => [id,Util.store.get('inf03_review_'+id,{})])), exported: d.toISOString(), progress }, null, 2);
      Util.download(`inf03-postepy-${day}.json`, new Blob([text], { type: 'application/json' }));
      Util.toast('Zapisano postęp: ' + Util.tasks(n));
    },
    /** dopisuje zadania z kopii do obecnych – niczego nie odznacza */
    load(text) {
      let d = null; try { d = JSON.parse(text); } catch (e) { /* obsłużone niżej */ }
      if (!d || d.app !== 'inf03-hub' || !d.progress || typeof d.progress !== 'object') return Util.toast('To nie jest plik z postępem INF.03 Hub');
      let added = 0;
      Object.values(MODS).forEach(m => {
        const notes = Util.store.get('inf03_notes_'+m.id,{});
        m.data.tasks.forEach(t => {
          const value = d.notes?.[m.id]?.[t.id];
          if (!notes[t.id] && typeof value === 'string' && value.trim()) { notes[t.id] = value.slice(0,4000); added++; }
        });
        Util.store.set('inf03_notes_'+m.id,notes);
        const stars = Util.store.get('inf03_review_'+m.id,{});
        m.data.tasks.forEach(t => { if (d.review?.[m.id]?.[t.id] === true && !stars[t.id]) { stars[t.id]=true; added++; } });
        Util.store.set('inf03_review_'+m.id,stars);
        const from = d.progress[m.key], cur = Progress.load(m.key);
        if (!from || typeof from !== 'object') return;
        m.data.tasks.forEach(t => { if (from[t.id] === true && !cur[t.id]) { cur[t.id] = true; added++; } });
        Util.store.set(m.key, cur);
      });
      Backup.refresh('load');
      Util.toast(added ? 'Dodano wpisy: ' + added : 'Wszystko z tego pliku jest już zaznaczone');
    },
    reset() {
      const n = Object.values(MODS).reduce((s, m) => s + Progress.count(m.key, m.data.tasks), 0);
      if (!confirm(`Zresetować postęp (${Util.tasks(n)})? Tego nie da się cofnąć, chyba że masz plik z przycisku „Zapisz postęp”.`)) return;
      Object.values(MODS).forEach(m => Util.store.set(m.key, {}));
      Backup.refresh('save');
      Util.toast('Postęp zresetowany');
    },
    /** odświeża listy zadań, pasek boczny i ekran startowy; focus – przycisk, na który wraca fokus */
    refresh(focus) {
      Object.values(TaskBoard.of).forEach(b => b.sync());
      Nav.refreshPercents();
      const hub = document.querySelector('.view[data-view="hub"]'); if (!hub) return;
      renderHub(hub);
      if (!hub.hidden) hub.querySelector(`[data-hub="${focus}"]`).focus({ preventScroll: true });
    },
    init() {
      const file = document.getElementById('importFile');
      const act = { save: Backup.save, load: () => file.click(), reset: Backup.reset, random: randomTask };
      document.getElementById('stage').addEventListener('click', e => { const b = e.target.closest('[data-hub]'); if (b) act[b.dataset.hub](); });
      file.addEventListener('change', () => {
        const f = file.files[0]; if (!f) return;
        f.text().then(Backup.load, () => Util.toast('Nie udało się odczytać pliku')); file.value = '';
      });
    },
  };


  /* ===================================================================
     Nav (pasek boczny) i Router
     =================================================================== */
  const Nav = {
    init() {
      document.getElementById('modSwitch').innerHTML = Object.values(MODS).map(m =>
        `<a class="mod-btn" href="#/${m.id}" data-mod="${m.id}">${icon(m.id)}${esc(m.short)}<span class="pct" data-pct="${m.id}"></span></a>`).join('');
      document.querySelector('.brand').innerHTML = icon('hc') + '<span>INF<b>.03</b></span>';
      document.querySelector('.rail-home').insertAdjacentHTML('afterbegin',icon('home'));
      document.querySelector('.theme-btn').insertAdjacentHTML('afterbegin',icon('theme'));
      Nav.refreshPercents();
      const rail = document.getElementById('rail'), burger = document.getElementById('railBurger');
      burger.addEventListener('click', () => { const o = rail.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
      document.getElementById('railBody').addEventListener('click', e => { if (e.target.closest('a')) { rail.classList.remove('open'); burger.setAttribute('aria-expanded','false'); } });
      const btn = document.getElementById('themeBtn');
      const paint = () => { document.getElementById('themeLabel').textContent = document.documentElement.dataset.theme === 'dark' ? 'Jasny motyw' : 'Ciemny motyw'; };
      btn.addEventListener('click', () => {
        const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = t; Util.store.set('inf03hub_theme', t); paint();
      });
      paint();
      // „Do góry”: widoczny po przewinięciu o 600 px
      const top = document.getElementById('toTop');
      const toggle = () => top.classList.toggle('show', window.scrollY > 600);
      window.addEventListener('scroll', toggle, { passive: true }); toggle();
      top.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        document.getElementById('stage').focus({ preventScroll: true });   // przycisk zaraz zniknie
      });
    },
    refreshPercents() {
      Object.values(MODS).forEach(m => {
        const el = document.querySelector(`[data-pct="${m.id}"]`);
        if (!el) return;
        const pct = Math.round(Progress.count(m.key, m.data.tasks) / m.data.tasks.length * 100);
        el.textContent = pct ? pct + '%' : '';
      });
    },
    paint(mod, view) {
      Util.qsa('.mod-btn').forEach(b => b.classList.toggle('on', b.dataset.mod === mod));
      Util.qs('.rail-home').classList.toggle('on', !mod);
      const nav = document.getElementById('sectionsNav');
      nav.innerHTML = mod ? MODS[mod].views.map(([v, label]) => {
        const c = viewCount(mod, v);
        return `<a class="sec-link${v === view ? ' on' : ''}" href="#/${mod}/${v}">${esc(label)}${c != null ? `<span class="c">${c}</span>` : ''}</a>`;
      }).join('') : '';
    },
  };

  const Router = {
    built: new Set(),
    go(mod, view) {
      const h = mod === 'hub' ? '#/hub' : `#/${mod}/${view}`;
      if (location.hash !== h) history.pushState(null, '', h);
      Router.resolve();
    },
    resolve() {
      const m = location.hash.match(/^#\/(\w+)(?:\/(\w+))?/) || [];
      let mod = Object.hasOwn(MODS, m[1]) ? m[1] : null, view = null;
      if (mod) {
        const last = Util.store.get('inf03hub_last', {});
        view = MODS[mod].views.some(([v]) => v === m[2]) ? m[2] : (last[mod] || 'theory');
        if (last[mod] !== view) { last[mod] = view; Util.store.set('inf03hub_last', last); }
        Util.store.set('inf03hub_recent', mod);
      }
      Router.show(mod, view);
      const id = location.hash.split('/')[3];
      if (view === 'tasks' && id) TaskBoard.of[mod].reveal(id);
    },
    show(mod, view) {
      const stage = document.getElementById('stage');
      const id = mod ? `${mod}-${view}` : 'hub';
      if (Router.current === id) return;
      if (Util.cancelJump) Util.cancelJump();
      Router.current = id;
      document.body.dataset.mod = mod || '';
      Util.qsa('.view', stage).forEach(v => { v.hidden = v.dataset.view !== id; });
      let sec = stage.querySelector(`.view[data-view="${id}"]`);
      if (!sec) {
        sec = Util.el(`<section class="view" data-view="${id}"></section>`);
        stage.appendChild(sec);
      }
      if (!mod) renderHub(sec);
      else if (!Router.built.has(id)) {
        Router.built.add(id);
        try { IMPL[mod].views[view](sec, MODS[mod]); }
        catch (e) { console.error(e); sec.innerHTML = `<div class="card callout callout--warn">Nie udało się zbudować widoku: ${esc(e.message)}</div>`; }
      }
      sec.hidden = false;
      Nav.paint(mod, view);
      document.title = mod ? `${MODS[mod].views.find(v => v[0] === view)[1]} · ${MODS[mod].short} · INF.03` : 'INF.03 · Repetytorium';
      window.scrollTo({ top: 0 });
      requestAnimationFrame(() => Frames.fitAll(sec));
    },
  };


  /* ===================================================================
     Start
     =================================================================== */
  function boot() {
    const missing = ['hc', 'sql', 'jp', 'gm'].filter(k => !DATA[k]);
    if (missing.length) {
      document.getElementById('stage').innerHTML = `<div class="card callout callout--warn">Brak danych modułów: ${missing.join(', ')}. Uruchom <code>build.py</code>.</div>`;
      return;
    }
    // kopiowanie z bloków kodu (delegacja)
    document.addEventListener('click', async e => {
      const b = e.target.closest('.cb-copy'); if (!b) return;
      const ok = await Util.copy(b.closest('.cb').querySelector('pre').textContent);
      b.textContent = ok ? 'Skopiowano ✓' : 'Błąd'; b.classList.toggle('done', ok);
      setTimeout(() => { b.textContent = 'Kopiuj'; b.classList.remove('done'); }, 1600);
    });
    Nav.init(); Search.init(); Backup.init();
    window.addEventListener('hashchange', Router.resolve);
    window.addEventListener('resize', () => Frames.fitAll(document.querySelector('.view:not([hidden])')));
    Router.resolve();
  }
  window.photosReady.catch(() => { INF_GFX.SCENES.piasek ||= INF_GFX.SCENES.wybrzeze; Util.toast('Nie udało się odczytać części zdjęć'); }).then(boot);

  return { Util, Highlight, Frames, Router, MODS };
})();

