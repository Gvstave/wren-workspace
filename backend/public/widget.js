/*!
 * Wren chat widget
 * Usage: <script src="https://cdn.wren.app/widget.js" data-key="pk_live_..." async></script>
 * Optional attributes: data-api="https://api.example.com"  data-demo (no backend needed)
 */
(function () {
  'use strict';
  if (window.__wrenLoaded) return;
  window.__wrenLoaded = true;

  var script = document.currentScript || document.querySelector('script[data-key]');
  if (!script) return;
  var KEY = script.getAttribute('data-key');
  var DEMO = script.hasAttribute('data-demo');
  if (!KEY) { console.warn('[Wren] Missing data-key attribute.'); return; }
  var API = (script.getAttribute('data-api') || new URL(script.src, location.href).origin).replace(/\/$/, '');

  var DEMO_CONFIG = {
    name: 'Wren Assistant',
    greeting: 'Hi! Ask me anything about our services, prices or opening hours.',
    color: '#000000', position: 'right', branding: true,
    suggestions: ['What are your prices?', 'Where are you located?']
  };
  var MAX_LEN = 500;
  var MAX_STORED = 40;

  /* ---------- storage (can be blocked, so always guarded) ---------- */
  function store(kind) {
    return {
      get: function (k) { try { return window[kind].getItem(k); } catch (e) { return null; } },
      set: function (k, v) { try { window[kind].setItem(k, v); } catch (e) {} }
    };
  }
  var local = store('localStorage'), session = store('sessionStorage');

  var sid = local.get('wren_sid');
  if (!sid) {
    sid = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
    local.set('wren_sid', sid);
  }
  var MSG_KEY = 'wren_msgs_' + KEY;
  var messages = [];
  try { messages = JSON.parse(session.get(MSG_KEY) || '[]'); } catch (e) { messages = []; }

  /* ---------- helpers ---------- */
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === 'text') el.textContent = attrs[k];           // never innerHTML: all text is untrusted
      else el.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  var ICONS = {
    chat_bubble: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    arrow_upward: 'M4 12l1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8-8 8z',
    smart_toy: 'M12 2a2 2 0 012 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 017 7h1a1 1 0 011 1v3a1 1 0 01-1 1h-1v1a2 2 0 01-2 2H5a2 2 0 01-2-2v-1H2a1 1 0 01-1-1v-3a1 1 0 011-1h1a7 7 0 017-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 012-2zM7.5 13A2.5 2.5 0 005 15.5 2.5 2.5 0 007.5 18a2.5 2.5 0 002.5-2.5A2.5 2.5 0 007.5 13zm9 0a2.5 2.5 0 00-2.5 2.5 2.5 2.5 0 002.5 2.5 2.5 2.5 0 002.5-2.5 2.5 2.5 0 00-2.5-2.5z'
  };
  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '22');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.appendChild(path);
    return svg;
  }
  function isHex(c) { return /^#[0-9a-fA-F]{6}$/.test(c); }
  function readableOn(hex) {
    var n = parseInt(hex.slice(1), 16);
    var lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum > 0.6 ? '#000000' : '#ffffff';
  }
// Only real https links are ever used as a link target.
  function safeHttpsUrl(v) {
    try { var u = new URL(String(v || '')); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; }
  }
  function cleanConfig(c) {
    c = c || {};
    return {
      name: String(c.name || 'Assistant').slice(0, 40),
      greeting: String(c.greeting || 'Hi! How can I help?').slice(0, 200),
      color: isHex(c.color) ? c.color : '#000000',
      position: c.position === 'left' ? 'left' : 'right',
      branding: c.branding !== false,
      suggestions: Array.isArray(c.suggestions) ? c.suggestions.map(String).filter(Boolean).slice(0, 3) : [],
      privacyUrl: safeHttpsUrl(c.privacyUrl)
    };
  }

  /* ---------- network ---------- */
  function request(path, options) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 20000);
    options = options || {};
    options.signal = ctrl.signal;
    options.headers = Object.assign({ 'X-Wren-Key': KEY, 'Content-Type': 'application/json' }, options.headers);
    return fetch(API + path, options).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }, function (e) { clearTimeout(timer); throw e; });
  }
  function loadConfig() {
    return DEMO ? Promise.resolve(DEMO_CONFIG) : request('/v1/widget/config');
  }
  function askBot(text) {
    if (DEMO) {
      return new Promise(function (res) {
        setTimeout(function () {
          res({ reply: 'This is a demo reply. Once your backend is connected, answers will come from your knowledge base.' });
        }, 900);
      });
    }
    return request('/v1/chat', { method: 'POST', body: JSON.stringify({ sessionId: sid, message: text }) });
  }

  /* ---------- UI ---------- */
  function build(cfg) {
    var color = cfg.color, fg = readableOn(color), side = cfg.position;
    var host = h('div', { id: 'wren-widget' });
    var root = host.attachShadow({ mode: 'open' });

    var css = [
      ':host{all:initial}',
      '*{box-sizing:border-box;font-family:Geist,-apple-system,"Segoe UI",Roboto,sans-serif}',
      '.wrap{position:fixed;bottom:16px;' + side + ':16px;z-index:2147483000;display:flex;flex-direction:column;gap:12px;align-items:' + (side === 'right' ? 'flex-end' : 'flex-start') + '}',
      '.launcher{width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;background:' + color + ';color:' + fg + ';box-shadow:0 8px 24px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;transition:transform .15s}',
      '.launcher:hover{transform:scale(1.06)}',
      '.panel{width:360px;max-width:calc(100vw - 32px);height:520px;max-height:calc(100vh - 110px);background:#fff;border:1px solid #E7E7E4;border-radius:20px;box-shadow:0 24px 64px -16px rgba(0,0,0,.3);display:none;flex-direction:column;overflow:hidden}',
      '.panel.open{display:flex}',
      '.head{background:' + color + ';color:' + fg + ';padding:14px 16px;display:flex;align-items:center;gap:12px}',
      '.avatar{width:34px;height:34px;border-radius:50%;background:' + fg + '22;display:flex;align-items:center;justify-content:center}',
      '.title{flex:1;min-width:0}.title b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.title small{font-size:11px;opacity:.8}',
      '.x{background:none;border:0;color:inherit;cursor:pointer;padding:4px;display:flex}',
      '.log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;background:#FCFCFB}',
      '.m{max-width:85%;padding:9px 14px;border-radius:18px;font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}',
      '.bot{align-self:flex-start;background:#F3F2EF;color:#111;border-top-left-radius:4px}',
      '.me{align-self:flex-end;background:' + color + ';color:' + fg + ';border-top-right-radius:4px}',
      '.err{align-self:flex-start;background:#ffdad6;color:#93000a;font-size:13px}',
      '.dots{display:flex;gap:4px;padding:12px 14px}.dots i{width:6px;height:6px;border-radius:50%;background:#999;animation:b 1s infinite}.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}',
      '@keyframes b{0%,60%,100%{opacity:.3}30%{opacity:1}}',
      '.chips{display:flex;flex-wrap:wrap;gap:6px}',
      '.chip{background:#fff;border:1px solid ' + color + ';color:' + color + ';border-radius:999px;padding:5px 12px;font-size:12px;cursor:pointer}',
      '.note{padding:6px 14px;font-size:11px;color:#6B6B6B;background:#fff;border-top:1px solid #E7E7E4;text-align:center}',
      '.note a{color:inherit;text-decoration:underline}',
      '.form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #E7E7E4;background:#fff}',
      '.in{flex:1;border:0;background:#F3F2EF;border-radius:999px;padding:10px 14px;font-size:14px;outline:none}',
      '.in:focus{box-shadow:0 0 0 2px ' + color + '55}',
      '.send{width:38px;height:38px;border-radius:50%;border:0;background:' + color + ';color:' + fg + ';cursor:pointer;display:flex;align-items:center;justify-content:center}',
      '.send:disabled,.in:disabled{opacity:.5;cursor:not-allowed}',
      '.brand{text-align:center;font-size:10px;color:#6B6B6B;padding:0 0 8px;background:#fff}',
      '@media(max-width:480px){.panel{width:calc(100vw - 24px);height:75vh}}',
      '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}'
    ].join('');
    root.appendChild(h('style', { text: css }));

    var log = h('div', { 'class': 'log', role: 'log', 'aria-live': 'polite' });
    var input = h('input', { 'class': 'in', type: 'text', maxlength: String(MAX_LEN), placeholder: 'Type your message…', 'aria-label': 'Message' });
    var send = h('button', { 'class': 'send', type: 'submit', 'aria-label': 'Send message' }, [icon('arrow_upward')]);
    var form = h('form', { 'class': 'form' }, [input, send]);
    var note = h('div', { 'class': 'note' }, [h('span', { text: 'Chats are saved to help improve this assistant.' })]);
    if (cfg.privacyUrl) {
      note.appendChild(document.createTextNode(' '));
      note.appendChild(h('a', { href: cfg.privacyUrl, target: '_blank', rel: 'noopener noreferrer', text: 'Privacy policy' }));
    }
    var close = h('button', { 'class': 'x', type: 'button', 'aria-label': 'Close chat' }, [icon('close')]);
    var panel = h('div', { 'class': 'panel', role: 'dialog', 'aria-label': cfg.name + ' chat' }, [
      h('div', { 'class': 'head' }, [
        h('span', { 'class': 'avatar' }, [icon('smart_toy')]),
        h('div', { 'class': 'title' }, [h('b', { text: cfg.name }), h('small', { text: 'Online now' })]),
        close
      ]),
      log, note, form,
      cfg.branding ? h('div', { 'class': 'brand', text: 'Powered by Wren' }) : null
    ]);
    var launcher = h('button', { 'class': 'launcher', type: 'button', 'aria-label': 'Open chat', 'aria-expanded': 'false' }, [icon('chat_bubble')]);
    root.appendChild(h('div', { 'class': 'wrap' }, [panel, launcher]));
    document.body.appendChild(host);

    var busy = false, chips = null, started = false;

    function addMsg(kind, text, save) {
      var el = h('div', { 'class': 'm ' + kind, text: text });
      log.appendChild(el);
      log.scrollTop = log.scrollHeight;
      if (save) {
        messages.push({ k: kind, t: text });
        session.set(MSG_KEY, JSON.stringify(messages.slice(-MAX_STORED)));
      }
      return el;
    }
    function setBusy(b) { busy = b; input.disabled = b; send.disabled = b; }
    function removeChips() { if (chips) { chips.remove(); chips = null; } }

    function submit(text) {
      text = (text || '').trim().slice(0, MAX_LEN);
      if (!text || busy) return;
      removeChips();
      addMsg('me', text, true);
      input.value = '';
      setBusy(true);
      var typing = h('div', { 'class': 'm bot dots', 'aria-label': 'Assistant is typing' }, [h('i'), h('i'), h('i')]);
      log.appendChild(typing);
      log.scrollTop = log.scrollHeight;

      askBot(text).then(function (data) {
        typing.remove();
        addMsg('bot', String((data && data.reply) || 'Sorry, I could not find an answer.'), true);
      }).catch(function () {
        typing.remove();
        addMsg('err', 'Sorry, something went wrong. Please try again in a moment.', false);
      }).then(function () { setBusy(false); input.focus(); });
    }

    function start() {
      if (started) return;
      started = true;
      if (messages.length) {
        messages.forEach(function (m) { addMsg(m.k === 'me' ? 'me' : 'bot', m.t, false); });
      } else {
        addMsg('bot', cfg.greeting, true);
        if (cfg.suggestions.length) {
          chips = h('div', { 'class': 'chips' }, cfg.suggestions.map(function (s) {
            var b = h('button', { 'class': 'chip', type: 'button', text: s });
            b.addEventListener('click', function () { submit(s); });
            return b;
          }));
          log.appendChild(chips);
        }
      }
    }

    function open() {
      panel.classList.add('open');
      launcher.setAttribute('aria-expanded', 'true');
      launcher.setAttribute('aria-label', 'Close chat');
      start();
      log.scrollTop = log.scrollHeight;
      input.focus();
    }
    function shut() {
      panel.classList.remove('open');
      launcher.setAttribute('aria-expanded', 'false');
      launcher.setAttribute('aria-label', 'Open chat');
      launcher.focus();
    }
    function toggle() { panel.classList.contains('open') ? shut() : open(); }

    launcher.addEventListener('click', toggle);
    close.addEventListener('click', shut);
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(input.value); });
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('open')) shut(); });

    window.Wren = { open: open, close: shut, toggle: toggle };
  }

  function init() {
    loadConfig().then(function (c) { build(cleanConfig(c)); })
      .catch(function (e) { console.warn('[Wren] Could not load widget settings.', e); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
