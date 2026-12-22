/* The library in miniature. Static demo: no backend, no API calls.
   Reads the photo set from <script type="application/json" id="lib-data"> or, if the
   root has data-src, fetches that JSON. Scoped to .lib[data-lib]. No em dashes anywhere.

   Ported from design/image-library/section.js for src/components/ImageLibrary.astro, with four
   changes and the behaviour otherwise as designed:
   - phones (under 640px) are held still like prefers-reduced-motion: on a phone nothing moves
     but the scroll (site rule, Prompt C step 8);
   - the folder view's counts come from the root's data-files and data-folders, which the
     component fills from the figures list in src/site.config.ts;
   - no colour literals: the placeholder fallback and the SVG label colours are CSS (tokens);
   - a portrait photo in the drawer is sized from the --lib-portrait token;
   - the cards and the drawer are moved in the DOM as well as given a CSS order, so Tab follows
     the ranking a search shows and moves from the drawer on to the next card (WCAG 2.4.3). */
(function () {
  'use strict';
  var root = document.querySelector('.lib[data-lib]');
  if (!root) return;
  var app = root.querySelector('[data-lib-app]');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.matchMedia('(max-width: 639px)').matches;
  var FILES = root.getAttribute('data-files') || '';
  var FOLDERS = root.getAttribute('data-folders') || '';
  var phoneMQ = window.matchMedia('(max-width: 640px)');
  var COLS = function () { return phoneMQ.matches ? 1 : window.matchMedia('(max-width: 980px)').matches ? 3 : 4; };

  /* ---------- text helpers ---------- */
  var STOP = {};
  'a an the of at on in with and to for by shot shots photo photos picture pictures image images pic pics some any is are from our my show me find one'.split(' ').forEach(function (w) { STOP[w] = 1; });
  function stem(w) {
    w = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
    else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2);
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) w = w.slice(0, -1);
    return w;
  }
  function words(s) {
    return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w && !STOP[w]; }).map(stem).filter(function (w) { return w && !STOP[w]; });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtDate(iso) {
    if (!iso) return 'date unknown';
    var d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function nice(v) { return String(v).replace(/_/g, ' '); }
  /* The placeholder gradient from the data; without one the CSS falls back to the surface tokens. */
  function gradient(d) {
    var ph = d.placeholder || {};
    return (ph.from ? '--from:' + esc(ph.from) + ';' : '') + (ph.to ? '--to:' + esc(ph.to) + ';' : '');
  }

  /* ---------- data ---------- */
  var CONCEPT = { hero: 1, branding: 1, age: 1, stage: 1 }; /* category names a person might type */
  var state = { data: null, photos: [], syn: {}, query: '', results: [], order: [], cur: 0, view: 'library', open: null, timers: [] };

  function prepare(data) {
    state.data = data;
    var syn = {};
    Object.keys(data.synonyms || {}).forEach(function (val) {
      (data.synonyms[val] || []).forEach(function (alias) {
        var key = words(alias).join(' ');
        if (!key) return;
        (syn[key] = syn[key] || []).push(val);
      });
    });
    state.syn = syn;
    state.photos = data.photos.map(function (p) {
      var vals = [], seen = {};
      Object.keys(p.tags || {}).forEach(function (cat) {
        (p.tags[cat] || []).forEach(function (v) {
          var k = cat + '=' + v;
          if (seen[k]) return; seen[k] = 1;
          vals.push({ cat: cat, val: v, words: words(nice(v)) });
        });
        if (CONCEPT[cat] && !seen['*' + cat]) { seen['*' + cat] = 1; vals.push({ cat: cat, val: cat, concept: true, words: words(cat) }); }
      });
      return { p: p, vals: vals, desc: words(p.description) };
    });
  }

  /* ---------- scoring ----------
     Each query word earns at most 3 points: 3 for a tag value it names or is a synonym of,
     2 for one word of a multi-word value, 1 for appearing in the description. Strength is
     the share of the possible points, so a one-word ask fully met by a tag is strong and a
     photo that meets two of three ideas is fair. Simplified on purpose; the real library
     ranks with embeddings, tag boosts and a reranker. */
  function score(entry, tokens, phrases) {
    var credit = {}, matched = {};
    function give(t, n) { credit[t] = Math.max(credit[t] || 0, n); }
    entry.vals.forEach(function (tv) {
      var hit = false, phrase = tv.words.join(' ');
      if (tv.words.length > 1 && phrases.indexOf(' ' + phrase + ' ') !== -1) { tv.words.forEach(function (w) { give(w, 3); }); hit = true; }
      else {
        tokens.forEach(function (t) {
          var n = 0;
          if (tv.words.length === 1 && tv.words[0] === t) n = 3;
          else if (state.syn[t] && state.syn[t].indexOf(tv.val) !== -1) n = 3;
          else if (tv.words.length > 1 && tv.words.indexOf(t) !== -1) n = 2;
          if (n) { give(t, n); hit = true; }
        });
        Object.keys(state.syn).forEach(function (alias) { /* multi-word aliases such as "late sun" */
          if (alias.indexOf(' ') !== -1 && phrases.indexOf(' ' + alias + ' ') !== -1 && state.syn[alias].indexOf(tv.val) !== -1) { alias.split(' ').forEach(function (w) { give(w, 3); }); hit = true; }
        });
      }
      if (hit) { if (tv.concept) (entry.p.tags[tv.cat] || []).forEach(function (v) { matched[tv.cat + ': ' + v] = 1; }); else matched[tv.val] = 1; }
    });
    tokens.forEach(function (t) { if (entry.desc.indexOf(t) !== -1) credit[t] = Math.min(3, (credit[t] || 0) + 1); });
    var total = 0; Object.keys(credit).forEach(function (t) { total += credit[t]; });
    return { score: total, share: tokens.length ? total / (3 * tokens.length) : 0, matched: Object.keys(matched) };
  }
  function strength(r) { return r.share >= 0.75 ? 'strong' : r.share >= 0.45 ? 'fair' : r.score > 0 ? 'weak' : ''; }

  function runSearch(q) {
    state.query = q;
    var tokens = words(q);
    var phrases = ' ' + tokens.join(' ') + ' ';
    var results = state.photos.map(function (e, i) {
      var r = tokens.length ? score(e, tokens, phrases) : { score: 0, share: 0, matched: [] };
      return { i: i, id: e.p.id, score: r.score, share: r.share, matched: r.matched, s: tokens.length ? strength(r) : '' };
    });
    if (tokens.length) results.sort(function (a, b) { return b.score - a.score || a.id - b.id; });
    state.results = results;
    state.order = results.map(function (r) { return r.i; });
    state.cur = 0;
    paint();
    return results;
  }

  /* ---------- DOM ---------- */
  var grid = app.querySelector('.lib-grid');
  var status = app.querySelector('.lib-status');
  var input = app.querySelector('input[type="search"]');
  var clearBtn = app.querySelector('.lib-clear');
  var folder = app.querySelector('.lib-folder');
  var pager = app.querySelector('.lib-pager');
  var drawer = document.createElement('li');
  drawer.className = 'lib-drawer'; drawer.id = 'lib-drawer'; drawer.hidden = true; drawer.setAttribute('role', 'group'); drawer.tabIndex = -1;
  var cards = [];

  function tagChips(entry, matched) {
    var p = entry.p, out = [], used = {};
    var lockCats = p.tags_by_source && p.tags_by_source.locked ? p.tags_by_source.locked : {};
    function add(v, on) {
      if (used[v] || out.length >= 4) return; used[v] = 1;
      var lock = Object.keys(lockCats).some(function (c) { return (lockCats[c] || []).indexOf(v) !== -1; });
      out.push('<i class="' + (on ? 'on ' : '') + (lock ? 'lock' : '') + '">' + esc(nice(v)) + '</i>');
    }
    (matched || []).forEach(function (v) { add(v, true); });
    ['club', 'venue_area', 'shot_type', 'people', 'mood'].forEach(function (c) { if (p.tags[c] && p.tags[c][0]) add(p.tags[c][0], false); });
    return out.join('');
  }

  function build() {
    grid.innerHTML = '';
    cards = state.photos.map(function (entry, i) {
      var p = entry.p, d = p.demo || {};
      var li = document.createElement('li');
      li.className = 'lib-card';
      li.setAttribute('data-id', p.id);
      var pic = d.src || p.web_url ? '<img src="' + esc(d.src || p.web_url) + '" alt="" loading="lazy">' : '';
      li.innerHTML =
        '<button type="button" class="lib-face" aria-expanded="false" aria-controls="lib-drawer">' +
          '<span class="lib-pic" style="' + gradient(d) + '">' + pic +
            '<span class="lib-cap">' + esc(d.caption || ('photo ' + p.id)) + '</span>' +
            '<span class="lib-badge" hidden></span>' +
            (p.duplicate_count > 1 ? '<span class="lib-dup" title="duplicates folded into this one">x' + p.duplicate_count + '</span>' : '') +
          '</span>' +
          '<span class="lib-meta"><span class="lib-desc">' + esc(p.description) + '</span><span class="lib-tags">' + tagChips(entry) + '</span></span>' +
        '</button>';
      li.querySelector('.lib-face').addEventListener('click', function () { toggleCard(i); });
      grid.appendChild(li);
      return li;
    });
    grid.appendChild(drawer);
  }

  function paint() {
    var q = state.query, res = state.results;
    var counts = { strong: 0, fair: 0, weak: 0 }, matchedAll = {};
    res.forEach(function (r, pos) {
      var li = cards[r.i], badge = li.querySelector('.lib-badge'), tags = li.querySelector('.lib-tags');
      li.style.order = pos * 10;
      grid.appendChild(li); /* DOM order = shown order, so keyboard order matches */
      if (!q) { li.classList.remove('dim'); badge.hidden = true; tags.innerHTML = tagChips(state.photos[r.i]); return; }
      if (r.s) { counts[r.s]++; badge.textContent = r.s; badge.setAttribute('data-s', r.s); badge.hidden = false; li.classList.remove('dim'); }
      else { badge.hidden = true; li.classList.add('dim'); }
      tags.innerHTML = tagChips(state.photos[r.i], r.matched);
      r.matched.forEach(function (v) { matchedAll[v] = (matchedAll[v] || 0) + 1; });
    });
    grid.appendChild(drawer);
    if (!q) {
      status.innerHTML = '<b>' + state.photos.length + ' photos</b> in page order. Type what you need, or try a suggestion, then click a card.';
    } else {
      var terms = Object.keys(matchedAll).sort(function (a, b) { return matchedAll[b] - matchedAll[a]; }).slice(0, 5).map(nice);
      var line = counts.strong ? '<b>' + counts.strong + ' strong</b>' : '<b class="none">Nothing strong here.</b>';
      line += ' · ' + counts.fair + ' fair · ' + counts.weak + ' weak';
      if (!counts.strong) line += ' · nearest first; the real library says the same rather than dressing up a weak match';
      if (terms.length) line += ' <span>· matched on: ' + esc(terms.join(', ')) + '</span>';
      status.innerHTML = line;
    }
    clearBtn.hidden = !q;
    app.querySelectorAll('.lib-chips button').forEach(function (b) { b.setAttribute('aria-pressed', b.textContent.trim().toLowerCase() === q.trim().toLowerCase() ? 'true' : 'false'); });
    if (state.open !== null) closeCard(false);
    paintPager();
  }

  /* ---------- phones: one card at a time ---------- */
  function paintPager() {
    var paged = phoneMQ.matches;
    grid.classList.toggle('paged', paged);
    cards.forEach(function (li) { li.classList.remove('cur'); });
    if (!paged) return;
    var idx = state.order[state.cur];
    if (idx === undefined) return;
    cards[idx].classList.add('cur');
    var r = state.results[state.cur];
    pager.querySelector('[data-pos]').textContent = (state.cur + 1) + ' of ' + state.order.length + (r && r.s ? ' · ' + r.s : '');
  }
  function page(step) { if (!state.order.length) return; state.cur = (state.cur + step + state.order.length) % state.order.length; if (state.open !== null) closeCard(false); paintPager(); }
  pager.querySelector('[data-prev]').addEventListener('click', function () { page(-1); });
  pager.querySelector('[data-next]').addEventListener('click', function () { page(1); });
  function onMQ() { paintPager(); if (state.open !== null) placeDrawer(); }
  if (phoneMQ.addEventListener) phoneMQ.addEventListener('change', onMQ); else phoneMQ.addListener(onMQ);
  window.addEventListener('resize', function () { if (state.open !== null) placeDrawer(); });

  /* ---------- the drawer: what the system saw ---------- */
  function clearTimers() { state.timers.forEach(clearTimeout); state.timers = []; }
  function later(fn, ms) { if (reduced) { fn(); return; } state.timers.push(setTimeout(fn, ms)); }

  function sourceGroup(title, note, cats, cls, overridden) {
    if (!cats || !Object.keys(cats).length) return '';
    var chips = [];
    Object.keys(cats).forEach(function (c) {
      var v = cats[c];
      (Array.isArray(v) ? v : [v]).forEach(function (val) {
        var was = overridden && overridden[c] && overridden[c].indexOf(String(val)) !== -1;
        chips.push('<i class="' + cls + (was ? ' was' : '') + '"' + (was ? ' title="overridden by a human fix"' : '') + '>' + esc(nice(c)) + ': ' + esc(nice(val)) + (was ? '<span class="sr"> (overridden by a human fix)</span>' : '') + '</i>');
      });
    });
    return '<div class="lib-src"><p class="lib-k">' + title + (note ? ' <em>' + note + '</em>' : '') + '</p><div class="lib-tags">' + chips.join('') + '</div></div>';
  }

  function drawerHTML(entry) {
    var p = entry.p, d = p.demo || {}, src = p.tags_by_source || {};
    var pic = d.src || p.web_url ? '<img src="' + esc(d.src || p.web_url) + '" alt="">' : '';
    var portrait = p.height > p.width;
    var picStyle = gradient(d) + '--ar:' + p.width + '/' + p.height + (portrait ? ';--ratio:' + (p.width / p.height).toFixed(4) : '');
    var overridden = {}; /* a human fix beats the model's value in the same category */
    Object.keys(src.human || {}).forEach(function (c) { if (src.observed && src.observed[c]) overridden[c] = src.observed[c].map(String); });
    var computed = {};
    if (p.crop_fits && p.crop_fits.length) computed['fits'] = [p.crop_fits.join(', ')];
    if (p.duplicate_count > 1) computed['duplicates'] = [p.duplicate_count + ' folded into this one'];
    var rightsCls = p.rights === 'cleared' ? '' : p.rights === 'unknown' ? ' unknown' : ' internal';
    var rightsText = p.rights === 'cleared' ? 'Rights cleared: confirmed for use' : p.rights === 'unknown' ? 'Rights unknown: nobody has checked yet' : 'Rights: ' + nice(p.rights);
    var dateText = 'Taken ' + fmtDate(p.taken_date) + (p.taken_date_approximate ? ' (approximate)' : '') + (p.taken_date_from === 'exif' ? ', read from the file itself' : '') + ' · ' + p.width + ' x ' + p.height;
    return '<div class="lib-drawer-in">' +
      '<div class="lib-picwrap"><div class="lib-pic' + (portrait ? ' portrait' : '') + '" style="' + picStyle + '">' + pic +
        '<svg class="lib-crops" viewBox="0 0 ' + p.width + ' ' + p.height + '" aria-hidden="true"></svg></div>' +
        '<p class="lib-k lib-legend"><span><i class="sw sub"></i>subject box</span><span><i class="sw dot"></i>focal point</span><span><i class="sw"></i>crop that fits</span><span><i class="sw no"></i>crop that cuts the subject</span></p></div>' +
      '<div class="lib-col">' +
        '<p class="lib-k">What the model wrote</p>' +
        '<p class="lib-typed"><span class="sr">' + esc(p.description) + '</span><span class="vis" aria-hidden="true"></span></p>' +
        '<p class="lib-rights' + rightsCls + '"><i></i>' + esc(rightsText) + '</p>' +
        '<p class="lib-k">' + esc(dateText) + '</p>' +
        sourceGroup('Human fixes', 'these win over everything', src.human, 'fix') +
        sourceGroup('From the folder', 'locked, the model cannot change these', src.locked, 'lock') +
      '</div>' +
      '<div class="lib-col">' +
        sourceGroup('What the model saw', '', src.observed, '', overridden) +
        sourceGroup('From the file', '', src.file, '') +
        sourceGroup('Computed', '', computed, '') +
      '</div>' +
      '<div class="lib-backbar"><button type="button" class="lib-btn acc" data-close>Close</button>' +
        '<button type="button" class="lib-btn" data-replay' + (reduced ? ' hidden' : '') + '>Replay</button>' +
        '<span class="where">' + esc((d.folder ? d.folder + '/' : '') + (d.file || '')) + '</span></div>' +
    '</div>';
  }

  function drawCrops(entry, svg) {
    var p = entry.p, W = p.width, H = p.height;
    var shown = svg.getBoundingClientRect().width || 480;
    var fs = Math.round(11 * W / shown), ns = 'http://www.w3.org/2000/svg'; /* 11px whatever the photo's pixel size */
    function el(name, attrs, parent) { var e = document.createElementNS(ns, name); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); (parent || svg).appendChild(e); return e; }
    function label(g, x, y, text, cls) { var t = el('text', { x: x, y: y, 'font-size': fs, 'stroke-width': Math.round(fs * 0.22), 'class': cls || '' }, g); t.textContent = text; return t; }
    svg.innerHTML = '';
    var groups = [];
    if (p.subject_box) {
      var sb = p.subject_box, g = el('g', {});
      el('rect', { x: sb.x * W, y: sb.y * H, width: sb.w * W, height: sb.h * H, 'class': 'sub' }, g);
      label(g, sb.x * W + fs * 0.4, sb.y * H + fs * 1.15, 'subject', 'sub');
      groups.push(g);
    }
    if (p.focal_point) el('circle', { cx: p.focal_point.x * W, cy: p.focal_point.y * H, r: Math.round(W / 200), 'class': 'fp' });
    ['16:9', '1:1', '9:16'].forEach(function (ratio, k) {
      var b = p.crop_boxes && p.crop_boxes[ratio]; if (!b) return;
      var g = el('g', {});
      el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, 'class': 'crop' + (b.fits ? '' : ' no') }, g);
      /* labels: 16:9 bottom-left, 1:1 bottom-right, 9:16 top-left (dropped a line if the subject label sits there) */
      var text = ratio + (b.fits ? ' fits' : ' cuts the subject');
      var x = b.x + fs * 0.4, y = b.y + b.h - fs * 0.5;
      if (k === 1) { x = Math.max(b.x + fs * 0.4, b.x + b.w - fs * 0.62 * text.length); }
      if (k === 2) { y = b.y + fs * 1.15 * (p.subject_box && Math.abs(b.y - p.subject_box.y * H) < fs * 1.5 ? 2.3 : 1); }
      label(g, x, y, text, b.fits ? '' : 'no');
      groups.push(g);
    });
    groups.forEach(function (g, i) {
      g.style.opacity = reduced ? 1 : 0;
      later(function () { g.style.opacity = 1; if (!reduced && i > 1) groups[i - 1].style.opacity = 0.45; }, 350 + i * 700);
    });
  }

  function typeOut(entry, el) {
    var text = entry.p.description, vis = el.querySelector('.vis');
    if (reduced) { vis.textContent = text; return; }
    vis.innerHTML = '<span class="cur"></span>';
    var i = 0;
    function step() {
      i = Math.min(text.length, i + 1);
      vis.innerHTML = esc(text.slice(0, i)) + (i < text.length ? '<span class="cur"></span>' : '');
      if (i < text.length) state.timers.push(setTimeout(step, 14));
    }
    state.timers.push(setTimeout(step, 250));
  }

  function placeDrawer() { /* the drawer takes the full width of the row under the open card */
    if (state.open === null) return;
    var pos = state.order.indexOf(state.open), cols = COLS();
    var rowEnd = Math.min(state.order.length - 1, pos - (pos % cols) + cols - 1);
    drawer.style.order = rowEnd * 10 + 5;
    /* Also in the DOM, straight after the row's last card; keep focus if it was inside. */
    var held = drawer.contains(document.activeElement) ? document.activeElement : null;
    var after = cards[state.order[rowEnd]];
    if (after.nextSibling !== drawer) grid.insertBefore(drawer, after.nextSibling);
    if (held) held.focus({ preventScroll: true });
  }
  function openCard(i) {
    if (state.open !== null) closeCard(false);
    var entry = state.photos[i], li = cards[i], face = li.querySelector('.lib-face');
    state.open = i;
    drawer.innerHTML = drawerHTML(entry);
    drawer.setAttribute('aria-label', 'What the system saw: ' + ((entry.p.demo || {}).caption || 'photo ' + entry.p.id));
    placeDrawer();
    drawer.hidden = false; li.classList.add('open');
    face.setAttribute('aria-expanded', 'true');
    function play() { clearTimers(); drawCrops(entry, drawer.querySelector('.lib-crops')); typeOut(entry, drawer.querySelector('.lib-typed')); }
    play();
    drawer.querySelector('[data-close]').addEventListener('click', function () { closeCard(true); });
    var rp = drawer.querySelector('[data-replay]'); if (rp) rp.addEventListener('click', play);
    drawer.focus({ preventScroll: true });
    var r = drawer.getBoundingClientRect();
    if (r.bottom > window.innerHeight || r.top < 0) drawer.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }
  function closeCard(refocus) {
    if (state.open === null) return;
    clearTimers();
    var li = cards[state.open], face = li.querySelector('.lib-face');
    drawer.hidden = true; drawer.innerHTML = ''; li.classList.remove('open');
    face.setAttribute('aria-expanded', 'false');
    state.open = null;
    if (refocus) face.focus({ preventScroll: true });
  }
  function toggleCard(i) { if (state.open === i) closeCard(true); else openCard(i); }
  app.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open !== null) { e.preventDefault(); closeCard(true); } });

  /* ---------- the folder: what finding a photo used to mean ---------- */
  function sibling(name, n) { return name.replace(/(\d+)(?!.*\d)/, function (m) { return String(parseInt(m, 10) + n).padStart(m.length, '0'); }); }
  function buildFolder() {
    var byFolder = {};
    state.photos.forEach(function (e) { var d = e.p.demo || {}; var f = d.folder || 'Misc'; (byFolder[f] = byFolder[f] || []).push(e.p); });
    var folders = Object.keys(byFolder).sort();
    var html = '<div class="crumb"><b>SharePoint</b><i>›</i>Marketing<i>›</i>Clubs Live<i>›</i>…<span class="count">sorted by name</span></div>' +
      '<p class="line"><b>This is what finding a photo used to mean.</b> Nothing to search but the file names, and the file names say nothing.</p>' +
      '<div class="hdr"><span>Name</span><span>Modified</span><span>Size</span></div><div class="list">';
    var rows = 0;
    folders.forEach(function (f) {
      if (rows > 30) return;
      html += '<div class="dir">' + esc(f) + '</div>';
      byFolder[f].forEach(function (p) {
        var d = p.demo || {}, name = d.file || ('IMG_' + (7000 + p.id) + '.JPG');
        [name, sibling(name, 1), sibling(name, 2)].forEach(function (n, k) {
          if (k && byFolder[f].length > 1) return;
          var mb = (p.width * p.height / 2.4e6 + k * 0.7).toFixed(1);
          html += '<div class="row"><span class="f">' + esc(n) + '</span><span>' + esc(fmtDate(p.taken_date)) + '</span><span>' + mb + ' MB</span></div>';
          rows++;
        });
      });
    });
    var total = parseInt(FILES.replace(/[^0-9]/g, ''), 10) || 0;
    html += '</div><p class="line more">and ' + Math.max(0, total - rows).toLocaleString('en-GB') + ' more</p>';
    folder.innerHTML = html;
  }

  function setView(v) {
    state.view = v;
    app.querySelectorAll('.lib-view button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === v ? 'true' : 'false'); });
    var isFolder = v === 'folder';
    folder.hidden = !isFolder;
    grid.hidden = isFolder;
    app.querySelector('.lib-search').hidden = isFolder;
    app.querySelector('.lib-chips').hidden = isFolder;
    pager.hidden = isFolder;
    if (isFolder) { if (state.open !== null) closeCard(false); status.innerHTML = '<b>' + esc(FOLDERS) + ' folders</b> · ' + esc(FILES) + ' files · Dropbox, then SharePoint · the only way in was to know the folder'; }
    else paint();
  }
  app.querySelectorAll('.lib-view button').forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-view')); }); });

  /* ---------- search wiring ---------- */
  var t;
  input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { runSearch(input.value); }, 120); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); runSearch(input.value); } });
  clearBtn.addEventListener('click', function () { input.value = ''; runSearch(''); input.focus(); });
  app.querySelectorAll('.lib-chips button').forEach(function (b) { b.addEventListener('click', function () { input.value = b.textContent.trim(); runSearch(input.value); }); });

  function start(data) {
    prepare(data);
    build();
    buildFolder();
    runSearch('');
    setView('library');
    root.setAttribute('data-ready', '1');
  }
  window.LIB = { search: function (q) { input.value = q; return runSearch(q); }, open: openCard, close: closeCard, view: setView, state: state };

  var src = root.getAttribute('data-src');
  if (src) {
    fetch(src).then(function (r) { return r.json(); }).then(start).catch(function () { status.textContent = 'The photo set could not be loaded.'; });
  } else {
    var el = document.getElementById('lib-data');
    if (el) start(JSON.parse(el.textContent));
  }
})();
