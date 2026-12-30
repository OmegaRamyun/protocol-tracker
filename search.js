/*
  Title search for the Protocol Census.

  This is the only script on the site, and it does no arithmetic for the page:
  every number is already in the HTML. It loads titles.json the first time
  someone searches, turns a page or points at an oval.
*/
(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const form = byId('explorer-form');
  const body = byId('explorer-body');
  if (!form || !body) return;

  const { q, store, year, added } = form.elements;
  const status = byId('explorer-status');
  const pager = byId('explorer-page');
  const clear = byId('explorer-clear');
  const prev = byId('explorer-prev');
  const next = byId('explorer-next');
  const pageSize = Number(form.dataset.pageSize) || 20;
  const rowShape = body.rows[0].cloneNode(true);
  const fmt = new Intl.NumberFormat('en-CA');
  const allText = status.textContent;
  const mainStores = [...(store.options ?? store)].map((o) => o.value).filter((v) => v && v !== 'elsewhere');

  let page = 1;
  let loading = null;

  // titles.json: { "groups": [["2026", [["Title", "Store, Store", added, "year text"], ...]], ...] }
  function load() {
    loading ??= fetch(form.dataset.titles || 'titles.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(({ groups }) => {
        const byYear = new Map(groups);
        const games = groups.flatMap(([group, rows]) => rows.map(([title, stores, isNew, when]) => ({
          title, stores, group, isNew: isNew === 1, when: when ?? group, find: title.toLowerCase(), list: stores.split(/[,;] /),
        })));
        return { byYear, games };
      })
      .catch((error) => {
        loading = null;
        status.textContent = 'The title list didn’t load. Check your connection and try again.';
        throw error;
      });
    return loading;
  }

  const filters = () => ({ q: q.value.trim(), store: store.value, year: year.value, added: Boolean(added?.checked) });

  function describe(f) {
    const parts = [];
    if (f.q) parts.push(`matching “${f.q}”`);
    if (f.store) parts.push(f.store === 'elsewhere' ? 'in other stores' : `on ${f.store}`);
    if (f.year === 'unknown') parts.push('with no release year');
    else if (f.year === 'later') parts.push('not out yet');
    else if (f.year) parts.push(`from ${f.year}`);
    if (f.added) parts.push(added.dataset.text);
    return parts.join(' ');
  }

  const inStore = (g, wanted) => (wanted === 'elsewhere'
    ? g.list.some((s) => !mainStores.includes(s))
    : g.list.includes(wanted));

  async function render({ remember = true } = {}) {
    const f = filters();
    const { games } = await load();
    const needle = f.q.toLowerCase();
    const found = games.filter((g) => (!needle || g.find.includes(needle))
      && (!f.store || inStore(g, f.store))
      && (!f.year || g.group === f.year)
      && (!f.added || g.isNew));
    const pages = Math.max(1, Math.ceil(found.length / pageSize));
    page = Math.min(Math.max(1, page), pages);
    const what = describe(f);

    body.replaceChildren(...found.slice((page - 1) * pageSize, page * pageSize).map((g) => {
      const row = rowShape.cloneNode(true);
      row.cells[0].textContent = g.title;
      row.cells[1].textContent = g.stores;
      row.cells[2].textContent = g.when;
      return row;
    }));
    if (found.length === 0) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 3;
      cell.className = 'empty';
      cell.textContent = 'No titles match. Try a shorter word, or clear the filters.';
    }

    status.textContent = what ? `${fmt.format(found.length)} ${found.length === 1 ? 'title' : 'titles'} ${what}` : allText;
    pager.textContent = `Page ${fmt.format(page)} of ${fmt.format(pages)}`;
    clear.hidden = !what;
    prev.disabled = page <= 1;
    next.disabled = page >= pages;

    if (remember) {
      const url = new URL(window.location.href);
      for (const [key, value] of Object.entries({ ...f, added: f.added ? '1' : '' })) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      if (url.href !== window.location.href) window.history.replaceState(null, '', url);
    }
  }

  function apply(params) {
    const choose = (control, wanted) => {
      const options = [...(control.options ?? control)];
      const match = options.find((o) => o.value === wanted) ?? options.find((o) => o.value === '');
      if (control.options) control.value = match.value;
      else match.checked = true;
    };
    q.value = params.get('q') ?? '';
    // Older links use the App Store's full name.
    const wanted = params.get('store') ?? '';
    const known = [...(store.options ?? store)].some((o) => o.value === wanted);
    choose(store, known ? wanted : wanted.replace('Apple App Store', 'App Store'));
    choose(year, params.get('year') ?? '');
    if (added) added.checked = params.get('added') === '1';
    page = 1;
  }

  const update = (options) => render(options).catch(() => {});
  const refresh = () => { page = 1; update(); };
  form.addEventListener('submit', (e) => { e.preventDefault(); refresh(); });
  form.addEventListener('input', refresh);
  form.addEventListener('focusin', () => load().catch(() => {}), { once: true });
  clear.addEventListener('click', () => {
    apply(new URLSearchParams());
    update();
    q.focus();
  });

  // "Pick a word. See if it's taken." at the top of the page.
  const namer = byId('namer');
  const answer = byId('namer-answer');
  namer?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const word = namer.elements.q.value.trim().replace(/\s+/g, ' ').replace(/\s*protocol$/i, '');
    if (!word) { answer.textContent = 'You need a word that isn’t Protocol.'; return; }
    let games;
    try { ({ games } = await load()); } catch { answer.textContent = 'The title list didn’t load. Try again.'; return; }
    const wanted = word.toLowerCase();
    const name = `${word[0].toUpperCase()}${word.slice(1)} Protocol`;
    const same = games.filter((g) => g.find === `${wanted} protocol`).length;
    const near = games.filter((g) => g.find.includes(wanted)).length;
    const link = document.createElement('a');
    link.href = `?q=${encodeURIComponent(word)}#explorer`;
    if (same) {
      link.textContent = near === 1 ? 'See it' : near === same ? 'See them' : `See all ${fmt.format(near)} with “${word}”`;
      answer.replaceChildren(same === 1 ? `Taken. ${name} already exists. ` : `Taken. There are ${fmt.format(same)} games called ${name}. `, link);
    } else if (near) {
      link.textContent = near === 1 ? 'See the one that’s close' : `See ${fmt.format(near)} that are close`;
      answer.replaceChildren(`${name} isn’t in the census yet. `, link);
    } else {
      answer.textContent = `${name} isn’t in the census. Yet.`;
    }
  });
  namer?.addEventListener('focusin', () => load().catch(() => {}), { once: true });

  async function turnPage(step) {
    page += step;
    await update();
    (byId('explorer-results') ?? form).scrollIntoView({ block: 'start' });
  }
  prev.addEventListener('click', () => turnPage(-1));
  next.addEventListener('click', () => turnPage(1));

  // Years, stores and words elsewhere on the page are links into this list.
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest?.('a[href^="?"][href$="#explorer"]');
    if (!link) return;
    e.preventDefault();
    apply(new URL(link.href).searchParams);
    update();
    byId('explorer').scrollIntoView({ block: 'start' });
    byId('explorer-heading').focus({ preventScroll: true });
  });

  // Point at an oval to see which game it is.
  const years = byId('years');
  const figure = years?.closest('figure');
  if (figure) {
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    figure.append(tip);
    const spot = document.createElement('div');
    spot.className = 'spot';
    spot.setAttribute('aria-hidden', 'true');
    spot.hidden = true;
    figure.append(spot);
    let active = '';

    const hide = () => {
      active = '';
      tip.hidden = true;
      spot.hidden = true;
    };

    // Which oval is under the pointer, from its row and column. On wide screens the columns fill from the bottom.
    function find(e) {
      const ovals = e.target.closest?.('.ovals');
      const group = ovals?.closest('.year')?.querySelector('[data-year]')?.dataset.year;
      if (!group) return null;
      const style = getComputedStyle(ovals);
      const wide = parseFloat(style.letterSpacing);
      const tall = parseFloat(style.lineHeight);
      const box = ovals.getBoundingClientRect();
      const top = box.top + parseFloat(style.paddingTop);
      const upward = style.scale === '1 -1';
      const across = Math.floor((box.width + 0.5) / wide);
      const column = Math.floor((e.clientX - box.left) / wide);
      const row = Math.floor((upward ? box.bottom - e.clientY : e.clientY - top) / tall);
      if (column < 0 || column >= across || row < 0) return null;
      const left = box.left + column * wide;
      const y = upward ? box.bottom - (row + 1) * tall : top + row * tall;
      return { group, index: row * across + column, wide, tall, left, top: y, bottom: y + tall };
    }

    const show = async (e) => {
      const at = find(e);
      const key = at ? `${at.group} ${at.index}` : '';
      if (key === active) return;
      active = key;
      if (!at) { hide(); return; }
      const { byYear } = await load();
      if (key !== active) return;
      const game = byYear.get(at.group)?.[at.index];
      if (!game) { hide(); return; }
      const [title, stores, , when = at.group] = game;
      const name = document.createElement('strong');
      name.textContent = title;
      tip.replaceChildren(name, `${stores}, ${when.replace(/^No y/, 'no y').replace(/^Not/, 'not')}`);
      tip.hidden = false;
      spot.hidden = false;
      const box = figure.getBoundingClientRect();
      spot.style.inlineSize = `${at.wide}px`;
      spot.style.blockSize = `${at.tall}px`;
      spot.style.transform = `translate(${at.left - box.left}px, ${at.top - box.top}px)`;
      const x = Math.max(0, Math.min(at.left - box.left + 16, box.width - tip.offsetWidth));
      const above = at.top - tip.offsetHeight - 10;
      const y = above < 0 ? at.bottom - box.top + 10 : above - box.top;
      tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };

    const tryShow = (e) => { show(e).catch(() => {}); };
    years.addEventListener('pointermove', tryShow, { passive: true });
    years.addEventListener('pointerdown', tryShow);
    figure.addEventListener('pointerleave', hide);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
    document.addEventListener('pointerdown', (e) => { if (!years.contains(e.target)) hide(); });
  }

  const params = new URLSearchParams(window.location.search);
  if (['q', 'store', 'year', 'added'].some((key) => params.get(key))) {
    apply(params);
    update({ remember: false });
  }
})();
