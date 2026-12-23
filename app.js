/*
  The Protocol Census: fills index.html from the published data files.

  index.html already holds a complete snapshot, so the page reads fine without
  JavaScript. Each file loads on its own; if one fails, its sections keep the
  snapshot and a notice says so. Data contract: stats.schema.md.
*/
(() => {
  'use strict';

  const FETCH_TIMEOUT_MS = 10_000;
  const PARTNER_ROWS = 10;
  const PAGE_SIZE = 20;
  const SURGE_START = 2025; // the similar-words count compares games from this year on
  const STACK_WIDTH = 9; // ovals per row in the desktop chart; matches styles.css
  const PINNED_TITLE = 'mustache protocol';
  const NAMESAKES_SHOWN = 12;
  const NAMESAKES_MIN = 8; // other repeated titles are named from this many games up
  const FRESH_MIN = 10; // partner words new since the surge are named from this many titles up

  const STORES = [
    { key: 'itch.io', label: 'itch.io' },
    { key: 'Steam', label: 'Steam' },
    { key: 'Game Jolt', label: 'Game Jolt' },
    { key: 'Apple App Store', label: 'App Store' },
    { key: 'Google Play', label: 'Google Play' },
  ];
  const STORE_KEYS = new Set(STORES.map((s) => s.key));
  const storeLabel = (key) => STORES.find((s) => s.key === key)?.label ?? key;
  const ELSEWHERE = 'elsewhere';

  const NUMBER_WORDS = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six',
    'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  ];

  // Formatting

  const intFmt = new Intl.NumberFormat('en-CA');
  const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  const fmtInt = (n) => intFmt.format(n);
  const fmtPct = (n) => `${n.toFixed(1)}%`;
  const fmtUsd = (n) => `$${intFmt.format(n)}`;

  function numberWord(n, capitalize = false) {
    const word = NUMBER_WORDS[n] ?? fmtInt(n);
    return capitalize ? word[0].toUpperCase() + word.slice(1) : word;
  }

  function listWords(words) {
    if (words.length < 3) return words.join(' and ');
    return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
  }

  function wordLabel(word) {
    const w = word.trim();
    return /^(ai|scp|exe)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }

  function decodeEntities(text) {
    return String(text ?? '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&');
  }

  // Calendar dates are read and printed in UTC so they never shift by a day.
  function parseDate(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? '').trim());
    if (!match) return null;
    const date = new Date(`${match[0]}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function fmtDate(iso, options = { month: 'long', day: 'numeric', year: 'numeric' }) {
    const date = parseDate(iso);
    return date ? new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' }).format(date) : String(iso ?? '');
  }

  const fmtMonthDay = (iso) => fmtDate(iso, { month: 'long', day: 'numeric' });

  function daysBetween(startIso, endIso) {
    const a = parseDate(startIso);
    const b = parseDate(endIso);
    return a && b ? Math.round((b - a) / 86_400_000) : null;
  }

  // DOM

  const byId = (id) => document.getElementById(id);

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null) continue;
      if (key === 'class') node.className = value;
      else if (key === 'style') node.style.cssText = value;
      else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
  }

  function setText(id, value) {
    const node = byId(id);
    if (node) node.textContent = value;
  }

  function setContent(id, ...children) {
    const node = byId(id);
    if (node) node.replaceChildren(...children);
  }

  function setOvals(node, count) {
    while (node.childElementCount > count) node.lastElementChild.remove();
    while (node.childElementCount < count) node.append(document.createElement('i'));
  }

  function ovals(groups, className = 'ovals') {
    const node = el('span', { class: className, 'aria-hidden': 'true' });
    for (const [count, markClass] of groups) {
      for (let i = 0; i < count; i += 1) node.append(el('i', { class: markClass }));
    }
    return node;
  }

  function barRow({ label, detail, detailHref, href, value, max, text, tone }) {
    const name = href ? el('a', { href }, label) : label;
    const th = el('th', { scope: 'row' }, name);
    if (detail) th.append(el('span', { class: 'detail' }, detailHref ? el('a', { href: detailHref }, detail) : detail));
    const bar = el('span', { class: tone ? `bar ${tone}` : 'bar', style: `--v:${value};--max:${max}` });
    return el('tr', {}, th, el('td', {}, bar), el('td', { class: 'num' }, text));
  }

  function safeHttpUrl(raw) {
    try {
      const url = new URL(raw, window.location.href);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch {
      return null;
    }
  }

  // Loading

  async function load(url, type) {
    // no-cache: ask the server whether a saved copy is still current before using it
    const response = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout?.(FETCH_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status} loading ${url}`);
    return type === 'json' ? response.json() : response.text();
  }

  function parseCsv(text) {
    const rows = [[]];
    let field = '';
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (quoted) {
        if (ch !== '"') field += ch;
        else if (text[i + 1] === '"') { field += '"'; i += 1; } else quoted = false;
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ',' || ch === '\n') {
        rows.at(-1).push(field.trim());
        field = '';
        if (ch === '\n') rows.push([]);
      } else {
        field += ch;
      }
    }
    rows.at(-1).push(field.trim());
    const [headers, ...records] = rows.filter((row) => row.some(Boolean));
    const names = (headers ?? []).map((h) => h.replace(/^\uFEFF/, ''));
    return records.map((cells) => Object.fromEntries(names.map((name, i) => [name, cells[i] ?? ''])));
  }

  // Census

  const sortKey = (title) => title.replace(/^[^\p{L}\p{N}]+/u, '');
  const compareTitles = (a, b) => collator.compare(sortKey(a.title), sortKey(b.title));

  function readCensus(census, stats) {
    if (!Array.isArray(census?.games) || census.games.length === 0) throw new Error('census.json has no games');

    const date = parseDate(census.generated) ? census.generated : stats?.census_date;
    const censusYear = parseDate(date)?.getUTCFullYear() ?? new Date().getUTCFullYear();
    const surgeStart = Number.isInteger(stats?.surge_start_year) ? stats.surge_start_year : censusYear - 1;

    const games = census.games.map((g) => {
      const title = String(g.title ?? '').trim();
      const stores = String(g.platforms ?? '').split(';').map((p) => p.trim()).filter(Boolean);
      const year = Number.isInteger(g.year) ? g.year : null;
      // Later: announced for a future year, or on a store page that says it isn't out yet
      let group = g.status === 'unreleased' ? 'later' : 'unknown';
      if (year !== null) group = year > censusYear ? 'later' : 'dated';
      return {
        title,
        search: title.toLowerCase(),
        stores,
        storeText: stores.map(storeLabel).join(', ') || 'Store not recorded',
        elsewhere: stores.some((s) => !STORE_KEYS.has(s)),
        year,
        group,
        added: g.first_counted,
      };
    }).sort(compareTitles);

    const dated = games.filter((g) => g.group === 'dated');
    if (dated.length === 0) throw new Error('census.json has no dated games');
    const later = games.filter((g) => g.group === 'later');
    const unknown = games.filter((g) => g.group === 'unknown');

    const stacks = [];
    const firstYear = Math.min(...dated.map((g) => g.year));
    for (let year = firstYear; year <= censusYear; year += 1) {
      stacks.push({
        filter: String(year),
        label: String(year),
        state: year >= surgeStart ? 'is-recent' : '',
        games: dated.filter((g) => g.year === year),
      });
    }
    stacks.push({ filter: 'later', label: 'Later', state: 'is-later', games: later });
    stacks.push({ filter: 'unknown', label: 'No year', state: 'is-unknown', games: unknown });

    const storeCounts = STORES.map((s) => ({ ...s, count: games.filter((g) => g.stores.includes(s.key)).length }));

    return {
      games,
      date,
      censusYear,
      surgeRange: surgeStart === censusYear ? `${censusYear}` : `${surgeStart}\u2013${censusYear}`,
      surgeWords: surgeStart === censusYear ? `${censusYear}` : `${surgeStart} or ${censusYear}`,
      total: games.length,
      dated,
      surge: dated.filter((g) => g.year >= surgeStart),
      before: dated.filter((g) => g.year < surgeStart),
      stacks,
      storeCounts,
      elsewhereCount: games.filter((g) => g.elsewhere).length,
    };
  }

  function yearText(game) {
    if (game.year !== null) return String(game.year);
    return game.group === 'later' ? 'Not out yet' : 'No year';
  }

  function matchesYear(game, filter) {
    if (!filter) return true;
    if (filter === 'later' || filter === 'unknown') return game.group === filter;
    return String(game.year) === filter;
  }

  // Hero

  function renderStacks(census) {
    const list = byId('years');
    if (!list) return;
    const pin = list.querySelector('.pin');

    while (list.childElementCount > census.stacks.length) list.lastElementChild.remove();
    census.stacks.forEach((stack, i) => {
      let item = list.children[i];
      if (!item) {
        item = el('li', {}, el('span', { class: 'yr' }), el('span', { class: 'n' }), el('span', { class: 'ovals', 'aria-hidden': 'true' }));
        list.append(item);
      }
      item.className = `year ${stack.state}`.trim();
      item.style.setProperty('--i', i);

      const count = stack.games.length;
      const label = count > 0
        ? el('a', { class: 'yr', href: `?year=${stack.filter}#explorer`, 'data-year': stack.filter }, stack.label)
        : el('span', { class: 'yr' }, stack.label);
      item.querySelector('.yr').replaceWith(label);
      item.querySelector('.n').replaceChildren(
        fmtInt(count),
        el('span', { class: 'visually-hidden' }, count === 1 ? ' game' : ' games'),
      );

      const marks = item.querySelector('.ovals');
      marks.classList.toggle('is-empty', stack.state === 'is-later' || stack.state === 'is-unknown');
      setOvals(marks, count);
      stack.games.forEach((game, index) => {
        const mark = marks.children[index];
        const pinned = game.title.toLowerCase() === PINNED_TITLE;
        mark.classList.toggle('is-pinned', pinned);
        if (pinned && pin) {
          mark.style.setProperty('--k', index % STACK_WIDTH);
          if (pin.parentElement !== mark) mark.append(pin);
        }
      });
    });
    list.style.setProperty('--cols', census.stacks.length + 0.5);
  }

  function enableStackTips(census) {
    const list = byId('years');
    const figure = list?.closest('figure');
    if (!figure || figure.querySelector('.tip')) return;

    const tip = el('div', { class: 'tip', 'aria-hidden': 'true' });
    tip.hidden = true;
    figure.append(tip);
    let active = null;

    function clear() {
      active?.classList.remove('is-active');
      active = null;
      tip.hidden = true;
    }

    function show(event) {
      const mark = event.target.closest('.ovals i');
      if (!mark || mark === active) return;
      const item = mark.closest('.year');
      const stack = census.stacks[[...list.children].indexOf(item)];
      const game = stack?.games[[...mark.parentElement.children].indexOf(mark)];
      if (!game) return;

      active?.classList.remove('is-active');
      active = mark;
      mark.classList.add('is-active');
      const when = game.year === null && game.group === 'unknown' ? 'no release year found' : yearText(game).replace(/^N/, 'n');
      tip.replaceChildren(el('strong', {}, game.title), `${game.storeText}, ${when}`);
      tip.hidden = false;

      const box = figure.getBoundingClientRect();
      const at = mark.getBoundingClientRect();
      const x = Math.min(at.left - box.left + 16, box.width - tip.offsetWidth);
      let y = at.top - box.top - tip.offsetHeight - 10;
      if (at.top - tip.offsetHeight - 10 < 0) y = at.bottom - box.top + 10;
      tip.style.transform = `translate(${Math.max(0, Math.round(x))}px, ${Math.round(y)}px)`;
    }

    list.addEventListener('pointerover', show);
    list.addEventListener('pointerdown', show);
    figure.addEventListener('pointerleave', clear);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') clear(); });
    document.addEventListener('pointerdown', (e) => { if (!list.contains(e.target)) clear(); });
  }

  function renderHero(census) {
    const total = fmtInt(census.total);
    document.title = `The Protocol Census: ${total} Games Named "Protocol"`;
    setText('hero-count', total);
    setText(
      'lede',
      `A count, as of ${fmtDate(census.date)}, of video games with \u201cProtocol\u201d in the title. ` +
        `Of the ${fmtInt(census.dated.length)} with a known release year, ${fmtInt(census.surge.length)} are from ${census.surgeWords}.`,
    );
    setText('search-link', `Search all ${total} titles`);
    setText('floor-count', total);
    setText('legend-before', `Before ${census.surgeRange.slice(0, 4)}`);
    setText('legend-recent', census.surgeRange.replace('\u2013', ' and '));
    setText('legend-later', 'Not out yet');
    renderStacks(census);
  }

  function renderGrowth(census, stats) {
    const base = stats?.baseline;
    const recount = stats?.recount;
    if (Number.isFinite(base?.count) && Number.isFinite(recount?.found) && recount.date === census.date) {
      setContent(
        'growth-note',
        `The first count, on ${fmtMonthDay(base.date)}, found ${fmtInt(base.count)}. ` +
          `By ${fmtMonthDay(recount.previous_date)} it was ${fmtInt(recount.previous_total)}. ` +
          `Then a search of itch.io\u2019s full page list on ${fmtMonthDay(recount.date)} found ${fmtInt(recount.found)} more, ` +
          'most of them there all along. ',
        el('a', { href: 'recount.html' }, 'What the recount found'),
      );
      return;
    }
    const days = daysBetween(base?.date, census.date);
    if (!Number.isFinite(base?.count) || !days || days <= 0) return;
    const perDay = Math.round((census.total - base.count) / days);
    const pace = perDay > 0 ? `, or about ${numberWord(perDay)} more a day` : '';
    setText(
      'growth-note',
      `The first count, on ${fmtMonthDay(base.date)}, found ${fmtInt(base.count)}. ` +
        `${numberWord(days, true)} days later it was ${fmtInt(census.total)}${pace}.`,
    );
  }

  // Stores

  function renderStores(census) {
    const ranked = [...census.storeCounts].sort((a, b) => b.count - a.count);
    const rows = ranked.map((s) => barRow({
      label: s.label, value: s.count, max: census.total, text: fmtInt(s.count), href: `?store=${encodeURIComponent(s.key)}#explorer`,
    }));
    rows.push(barRow({
      label: 'Elsewhere',
      detail: 'Consoles, GOG, Epic and others',
      value: census.elsewhereCount,
      max: census.total,
      text: fmtInt(census.elsewhereCount),
      href: `?store=${ELSEWHERE}#explorer`,
    }));
    setContent('stores-body', ...rows);
    setText('stores-heading', `Most are on ${ranked[0].label} or ${ranked[1].label}`);

    const inTopTwo = census.games.filter((g) => g.stores.includes(ranked[0].key) || g.stores.includes(ranked[1].key)).length;
    setText(
      'stores-text',
      `${fmtInt(inTopTwo)} of the ${fmtInt(census.total)} games are on one or both. ` +
        'A game sold in several stores counts once in the total and once for each store here.',
    );
  }

  // Mustache Protocol

  function renderMustache(stats) {
    const mp = stats?.mustache_protocol;
    if (!mp) return;
    setContent(
      'mustache-facts',
      `On ${fmtDate(mp.live_date)}, Google released `,
      el('cite', {}, mp.title),
      `, a browser game made with ${mp.star} for ${mp.cause}. Google built it with ${String(mp.built_with).replace(/^Google, using /, '')}. ` +
        `Until ${fmtMonthDay(mp.campaign_end)}, every play gave ${mp.cause} ${fmtUsd(mp.donation_per_play_usd)}, up to ${fmtUsd(mp.donation_cap_usd)}.`,
    );
    const gap = daysBetween(mp.live_date, stats.baseline?.date);
    if (gap > 0 && Number.isFinite(stats.baseline?.count)) {
      setText(
        'mustache-count',
        `${numberWord(gap, true)} days later, the first count found ${fmtInt(stats.baseline.count)} games already using the word.`,
      );
    }
  }

  // AI disclosure

  function percentOf(entry) {
    if (Number.isFinite(entry?.percent)) return entry.percent;
    return entry?.total > 0 ? (entry.disclosed / entry.total) * 100 : null;
  }

  // One-sample z test at the 95% level: could this gap be chance?
  function couldBeChance({ disclosed, total }, benchmarkPct) {
    const p = benchmarkPct / 100;
    return Math.abs((disclosed / total - p) / Math.sqrt((p * (1 - p)) / total)) < 1.96;
  }

  function renderAi(stats) {
    const ai = stats?.ai_disclosure;
    const now = ai?.steam_2026;
    const nowPct = percentOf(now);
    if (!Number.isFinite(nowPct) || !ai.steam_all || !ai.itch_all) return;

    setText('ai-heading', `${fmtPct(nowPct)} of ${now.year} Steam Protocol games disclose AI`);
    setText(
      'ai-text',
      'Steam asks developers to declare AI-made content that players will see or hear. ' +
        `${fmtInt(now.disclosed)} of the ${fmtInt(now.total)} Protocol games dated ${now.year} there do.`,
    );

    const benchmarks = (ai.benchmarks ?? []).filter((b) => Number.isFinite(b?.percent));
    const yearRate = benchmarks.find((b) => b.kind === 'year_to_date');
    const monthRate = benchmarks.find((b) => b.kind === 'latest_month');
    if (yearRate && monthRate) {
      const monthClause = couldBeChance(now, monthRate.percent)
        ? `But it is not clearly ahead of ${monthRate.period} alone, when the rate reached ${fmtPct(monthRate.percent)}. ` +
          `With only ${fmtInt(now.total)} games, a gap that small could be chance.`
        : `The rate for ${monthRate.period} alone was ${fmtPct(monthRate.percent)}.`;
      setText(
        'ai-compare',
        `That is well above the ${fmtPct(yearRate.percent)} rate for all of Steam from ${yearRate.period}. ${monthClause}`,
      );
    } else if (Number.isFinite(now.benchmark_multiplier_min) && Number.isFinite(now.benchmark_multiplier_max)) {
      setText(
        'ai-compare',
        `That is ${now.benchmark_multiplier_min} to ${now.benchmark_multiplier_max} times the rate across all ${now.year} Steam games.`,
      );
    }

    setContent('ai-ovals', ...ovals([[now.disclosed], [now.total - now.disclosed, 'is-empty']]).children);
    setText('ai-ovals-title', `The ${fmtInt(now.total)} Protocol games dated ${now.year} on Steam`);
    setText('ai-ovals-note', `Filled: ${fmtInt(now.disclosed)} disclose AI. Empty: ${fmtInt(now.total - now.disclosed)} don\u2019t.`);

    const own = (label, entry, tone) => barRow({
      label,
      detail: `${fmtInt(entry.disclosed)} of ${fmtInt(entry.total)}`,
      value: percentOf(entry),
      text: fmtPct(percentOf(entry)),
      max: 100,
      tone,
    });
    setContent(
      'ai-body',
      own(`Protocol games on Steam, ${now.year}`, now, 'is-pen'),
      ...benchmarks.map((b) => barRow({
        label: `All Steam games, ${b.period}`,
        detail: b.source,
        detailHref: safeHttpUrl(b.url),
        value: b.percent,
        max: 100,
        text: fmtPct(b.percent),
      })),
      own('Protocol games on Steam, all years', ai.steam_all, 'is-pen'),
      own('Protocol games on itch.io, all years', ai.itch_all, 'is-pen'),
    );
  }

  // Words

  function renderSimilarWords(csv) {
    const rows = parseCsv(csv);
    const find = (word) => {
      const row = rows.find((r) => r.word === word);
      if (!row) throw new Error(`similar-words.csv has no row for ${word}`);
      return row;
    };
    const count = (row, year) => Number.parseInt(row[year], 10) || 0;
    const sum = (row, list) => list.reduce((n, year) => n + count(row, year), 0);

    const lead = find('protocol');
    const official = find('any official');
    const directive = find('directive');
    const years = Object.keys(lead).filter((key) => /^\d{4}$/.test(key)).sort();
    const before = years.filter((y) => Number(y) < SURGE_START);
    const since = years.filter((y) => Number(y) >= SURGE_START);
    if (before.length === 0 || since.length === 0) throw new Error('similar-words.csv has no yearly counts');

    setText(
      'control-text',
      `From ${before[0]} to ${before.at(-1)}, Steam released ${fmtInt(sum(lead, before))} \u201cProtocol\u201d games and ` +
        `${fmtInt(sum(official, before))} with any of fifteen other official words, such as \u201cDirective\u201d, ` +
        `\u201cMandate\u201d and \u201cContract\u201d. ` +
        `Since ${since[0]} the score is ${fmtInt(sum(lead, since))} to ${fmtInt(sum(official, since))}.`,
    );
    setContent('race-body', ...years.map((year) => el(
      'tr',
      {},
      el('th', { scope: 'row' }, year),
      el('td', {}, ovals([[count(lead, year)]]), ovals([[count(official, year), 'is-before']])),
      el('td', { class: 'num' }, fmtInt(count(lead, year))),
      el('td', { class: 'num' }, fmtInt(count(official, year))),
    )));

    const note = byId('control-note');
    const link = note?.querySelector('a');
    if (link && parseDate(lead.counted)) {
      note.replaceChildren(
        `\u201cDirective\u201d shows the same surge in miniature, from ` +
          `${fmtInt(count(directive, 'before_2019') + sum(directive, before))} games before ${since[0]} to ${fmtInt(sum(directive, since))} since. ` +
          `Counted on ${fmtDate(lead.counted)}. Steam search hides delisted games, so these run a little below the census. `,
        link,
      );
    }

    // The fads: words that also surged, but that tell a shopper what the game is
    const shown = years.slice(-6);
    const last = years.at(-1);
    const fads = rows
      .filter((r) => r.group === 'genre' || r === lead)
      .sort((a, b) => count(b, last) - count(a, last));
    setContent('fad-head', el(
      'tr',
      {},
      el('th', { scope: 'col' }, 'Word'),
      ...shown.map((year) => el('th', { scope: 'col', class: 'num' }, year)),
    ));
    setContent('fad-body', ...fads.map((r) => el(
      'tr',
      { class: r === lead ? 'is-lead' : undefined },
      el('th', { scope: 'row' }, wordLabel(r.word)),
      ...shown.map((year) => el('td', { class: 'num' }, fmtInt(count(r, year)))),
    )));
  }

  function renderPartners(csv, census) {
    const all = parseCsv(csv)
      .map((r) => ({
        key: r.partner_word,
        word: wordLabel(r.partner_word),
        before: Number.parseInt(r.before_2025, 10),
        recent: Number.parseInt(r.in_2025_2026, 10),
      }))
      .filter((r) => r.word && Number.isFinite(r.before) && Number.isFinite(r.recent) && r.recent > 0)
      .sort((a, b) => b.recent - a.recent);
    const words = all.slice(0, PARTNER_ROWS);
    if (words.length === 0) throw new Error('partner-words.csv has no usable rows');

    setText('partner-heading', `Its favourite partners are ${listWords(words.slice(0, 3).map((w) => w.word))}`);
    const fresh = all.filter((w) => w.before === 0 && w.recent >= FRESH_MIN).map((w) => w.word);
    if (fresh.length > 1) {
      setText(
        'partner-text',
        `${listWords(fresh)} have each turned up at least ${numberWord(FRESH_MIN)} times since 2025, and never in a dated title before.`,
      );
    }
    if (census) {
      const ratio = Math.round(census.surge.length / census.before.length);
      setText(
        'partner-note',
        `Some of the growth is plain volume. There are about ${numberWord(ratio)} times as many dated titles from ` +
          `${census.surgeRange} (${fmtInt(census.surge.length)}) as from every year before (${fmtInt(census.before.length)}).`,
      );
    }
    setContent('partner-body', ...words.map((w) => el(
      'tr',
      {},
      el('th', { scope: 'row' }, el('a', { href: `?q=${encodeURIComponent(w.key)}#explorer` }, w.word)),
      el('td', {}, ovals([[w.before, 'is-before'], [w.recent]])),
      el('td', { class: 'num' }, fmtInt(w.before)),
      el('td', { class: 'num' }, fmtInt(w.recent)),
    )));
  }

  function renderNamesakes(census) {
    const keyOf = (game) => game.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const nameOf = (key) => key.split(' ').map(wordLabel).join(' ');
    const counts = new Map();
    for (const game of census.games) counts.set(keyOf(game), (counts.get(keyOf(game)) ?? 0) + 1);
    const repeats = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]));
    if (repeats.length === 0) return;

    const [[top, count], ...rest] = repeats;
    const same = census.games
      .filter((g) => keyOf(g) === top)
      .sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity) || collator.compare(a.storeText, b.storeText))
      .slice(0, NAMESAKES_SHOWN);
    setContent('namesake-heading', `${numberWord(count, true)} unrelated games are called `, el('cite', {}, nameOf(top)));
    setContent('namesake-list', ...same.map((g) => el(
      'li',
      {},
      el('strong', {}, g.title),
      el('span', {}, `${g.storeText}, ${yearText(g).replace(/^N/, 'n')}`),
    )));

    const others = rest.filter(([, n]) => n >= NAMESAKES_MIN).map(([key, n]) => `${nameOf(key)} (${n})`);
    if (others.length > 0) setText('namesake-note', `Other titles used by ${numberWord(NAMESAKES_MIN)} or more games: ${listWords(others)}.`);
  }

  // Search

  function enableExplorer(census, stats) {
    const form = byId('explorer-form');
    const body = byId('explorer-body');
    if (!form || !body) return;
    const { q, store, year, added } = form.elements;
    const clear = byId('explorer-clear');
    const prev = byId('explorer-prev');
    const next = byId('explorer-next');
    // The checkbox shows the latest recount, or everything since the first count
    const baseDate = stats?.baseline?.date;
    const recountDate = stats?.recount?.date;
    const addedText = recountDate ? `added in the ${fmtMonthDay(recountDate)} recount` : `added since ${fmtMonthDay(baseDate)}`;
    let page = 1;

    // Counts beside each choice come from the census, not the markup.
    for (const node of form.querySelectorAll('[data-store-count]')) {
      const key = node.dataset.storeCount;
      const match = census.storeCounts.find((s) => s.key === key);
      node.textContent = fmtInt(match ? match.count : census.elsewhereCount);
    }
    year.replaceChildren(
      el('option', { value: '' }, 'Any year'),
      ...[...census.stacks]
        .filter((s) => /^\d+$/.test(s.filter) && s.games.length > 0)
        .reverse()
        .map((s) => el('option', { value: s.filter }, `${s.label} (${fmtInt(s.games.length)})`)),
      ...census.stacks.slice(-2).filter((s) => s.games.length > 0).map((s) => el(
        'option',
        { value: s.filter },
        `${s.filter === 'later' ? 'Not out yet' : 'No year found'} (${fmtInt(s.games.length)})`,
      )),
    );
    const isNew = (g) => (recountDate ? g.added === recountDate : Boolean(baseDate) && g.added > baseDate);
    setText('added-count', fmtInt(census.games.filter(isNew).length));
    if (recountDate || baseDate) setText('added-label', addedText[0].toUpperCase() + addedText.slice(1));

    // Newest years first, then announced games, then games with no year
    const rank = { dated: 0, later: 1, unknown: 2 };
    const ordered = [...census.games].sort((a, b) => rank[a.group] - rank[b.group]
      || (a.group === 'later' ? (a.year ?? 9999) - (b.year ?? 9999) : b.year - a.year)
      || compareTitles(a, b));

    function filters() {
      return { q: q.value.trim(), store: store.value, year: year.value, added: added.checked };
    }

    function describe(f) {
      const parts = [];
      if (f.q) parts.push(`matching \u201c${f.q}\u201d`);
      if (f.store) parts.push(f.store === ELSEWHERE ? 'in other stores' : `on ${storeLabel(f.store)}`);
      if (f.year === 'unknown') parts.push('with no release year');
      else if (f.year === 'later') parts.push('not out yet');
      else if (f.year) parts.push(`from ${f.year}`);
      if (f.added && (recountDate || baseDate)) parts.push(addedText);
      return parts.join(' ');
    }

    function render({ remember = true } = {}) {
      const f = filters();
      const needle = f.q.toLowerCase();
      const found = ordered.filter((g) => (!needle || g.search.includes(needle))
        && (!f.store || (f.store === ELSEWHERE ? g.elsewhere : g.stores.includes(f.store)))
        && matchesYear(g, f.year)
        && (!f.added || isNew(g)));

      const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
      page = Math.min(Math.max(1, page), pages);
      const start = (page - 1) * PAGE_SIZE;
      const what = describe(f);
      const filtered = what !== '';

      if (found.length === 0) {
        body.replaceChildren(el('tr', {}, el('td', { class: 'empty', colspan: '3' }, `No titles ${what}. Try a shorter word or clear the filters.`)));
      } else {
        body.replaceChildren(...found.slice(start, start + PAGE_SIZE).map((g) => el(
          'tr',
          {},
          el('th', { scope: 'row' }, g.title),
          el('td', {}, g.storeText),
          el('td', { class: 'num' }, yearText(g)),
        )));
      }

      setText('explorer-status', filtered
        ? `${fmtInt(found.length)} ${found.length === 1 ? 'title' : 'titles'} ${what}`
        : `All ${fmtInt(found.length)} titles, newest years first`);
      setText('explorer-page', `Page ${fmtInt(page)} of ${fmtInt(pages)}`);
      clear.hidden = !filtered;
      prev.disabled = page <= 1;
      next.disabled = page >= pages;

      if (remember) {
        const url = new URL(window.location.href);
        url.search = '';
        if (f.q) url.searchParams.set('q', f.q);
        if (f.store) url.searchParams.set('store', f.store);
        if (f.year) url.searchParams.set('year', f.year);
        if (f.added) url.searchParams.set('added', '1');
        if (url.href !== window.location.href) window.history.replaceState(null, '', url);
      }
    }

    function apply(params) {
      q.value = params.get('q') ?? '';
      const wantedStore = params.get('store') ?? '';
      // Assigning '' to a radio group's value does nothing in Chromium, so check the radio itself.
      const choices = [...store];
      (choices.find((r) => r.value === wantedStore) ?? choices.find((r) => r.value === '')).checked = true;
      const wantedYear = params.get('year') ?? '';
      year.value = [...year.options].some((o) => o.value === wantedYear) ? wantedYear : '';
      added.checked = params.get('added') === '1';
      page = 1;
    }

    const refresh = () => { page = 1; render(); };
    form.addEventListener('submit', (e) => { e.preventDefault(); refresh(); });
    form.addEventListener('input', refresh);
    clear.addEventListener('click', () => {
      apply(new URLSearchParams());
      render();
      q.focus();
    });

    function turnPage(step) {
      page += step;
      render();
      byId('explorer-results').scrollIntoView({ block: 'start' });
    }
    prev.addEventListener('click', () => turnPage(-1));
    next.addEventListener('click', () => turnPage(1));

    // Years, stores and partner words elsewhere on the page are links into this list.
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest?.('a[href^="?"][href$="#explorer"]');
      if (!link) return;
      e.preventDefault();
      apply(new URL(link.href).searchParams);
      render();
      byId('explorer').scrollIntoView({ block: 'start' });
      byId('explorer-heading').focus({ preventScroll: true });
    });

    apply(new URLSearchParams(window.location.search));
    render({ remember: false });
  }

  // Store sweep

  function renderSweep(sweep, census) {
    if (!sweep || typeof sweep !== 'object') throw new Error('data.json is not an object');
    const swept = new Date(sweep.last_swept ?? NaN);
    const stores = Array.isArray(sweep.stores_checked) && sweep.stores_checked.length > 0
      ? listWords(sweep.stores_checked)
      : 'Steam, itch.io and App Store';
    if (!Number.isNaN(swept.getTime())) {
      // en-CA times end in "p.m.", which already closes the sentence.
      const when = swept.toLocaleString('en-CA', { dateStyle: 'long', timeStyle: 'short' }).replace(/\.$/, '');
      setText('sweep-when', `${stores} were last searched on ${when}.`);
    }

    const sightings = Array.isArray(sweep.sightings) ? sweep.sightings : [];
    const count = sightings.length;
    const since = census ? fmtMonthDay(census.date) : 'last';
    setText('sweep-heading', count === 0
      ? `Nothing new since the ${since} count`
      : `${numberWord(count, true)} possible new ${count === 1 ? 'game' : 'games'} since the ${since} count`);

    const list = byId('sweep-list');
    if (!list) return;
    list.hidden = count === 0;
    list.replaceChildren(...sightings.map((s) => {
      const title = decodeEntities(s.title);
      const href = s.url ? safeHttpUrl(s.url) : null;
      const seen = String(s.first_seen ?? '').slice(0, 10);
      return el(
        'li',
        {},
        href ? el('a', { href }, title) : el('strong', {}, title),
        el('span', {}, `${s.platform}, first seen ${fmtDate(seen)}`),
      );
    }));
  }

  // Start

  function showNotice(failed) {
    const notice = byId('data-notice');
    if (!notice || failed.length === 0) return;
    notice.textContent = `Could not load ${listWords(failed)}. Those sections show the numbers saved with this page, which may be out of date.`;
    notice.hidden = false;
  }

  async function start() {
    const sources = [
      ['census.json', 'json'],
      ['stats.json', 'json'],
      ['similar-words.csv', 'text'],
      ['partner-words.csv', 'text'],
      ['data.json', 'json'],
    ];
    const results = await Promise.allSettled(sources.map(([url, type]) => load(url, type)));
    const failed = new Set(sources.filter((_, i) => results[i].status === 'rejected').map(([url]) => url));
    const [censusRaw, stats, similarCsv, partnerCsv, sweep] = results.map((r) => (r.status === 'fulfilled' ? r.value : null));

    const attempt = (file, value, render) => {
      if (value === null) return null;
      try {
        return render(value) ?? null;
      } catch (error) {
        console.error(`Could not use ${file}`, error);
        failed.add(file);
        return null;
      }
    };

    const census = attempt('census.json', censusRaw, (raw) => {
      const read = readCensus(raw, stats);
      renderHero(read);
      renderGrowth(read, stats);
      renderStores(read);
      renderNamesakes(read);
      enableStackTips(read);
      enableExplorer(read, stats);
      return read;
    });
    attempt('stats.json', stats, (s) => {
      renderMustache(s);
      renderAi(s);
      if (s.platforms_note) setText('stores-note', s.platforms_note);
    });
    attempt('similar-words.csv', similarCsv, renderSimilarWords);
    attempt('partner-words.csv', partnerCsv, (csv) => renderPartners(csv, census));
    attempt('data.json', sweep, (d) => renderSweep(d, census));
    showNotice([...failed]);
  }

  start();
})();
