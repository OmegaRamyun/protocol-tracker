(() => {
  'use strict';

  const FETCH_TIMEOUT_MS = 10_000;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TOP_PARTNER_LIMIT = 8;
  const EXACT_COLLISION_TITLE = 'shadow protocol';
  const SANS_FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";

  const FEATURED_PLATFORMS = [
    { key: 'itch.io', label: 'itch.io' },
    { key: 'Steam', label: 'Steam' },
    { key: 'Game Jolt', label: 'Game Jolt' },
    { key: 'Apple App Store', label: 'App Store' },
  ];

  const SMALL_NUMBER_WORDS = [
    'zero', 'one', 'two', 'three', 'four', 'five',
    'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  ];

  const intFmt = new Intl.NumberFormat('en-CA');
  const usdFmt = new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  });

  function fmtInt(n) {
    return Number.isFinite(n) ? intFmt.format(n) : '';
  }

  function fmtPct1(n) {
    return Number.isFinite(n) ? `${n.toFixed(1)}%` : '';
  }

  function fmtSmallWord(n, capitalize = false) {
    const raw = Number.isInteger(n) && n >= 0 && n < SMALL_NUMBER_WORDS.length
      ? SMALL_NUMBER_WORDS[n]
      : fmtInt(n);
    return capitalize && raw.length > 0
      ? raw[0].toUpperCase() + raw.slice(1)
      : raw;
  }

  function formatWordList(words) {
    if (words.length === 0) return '';
    if (words.length === 1) return words[0];
    if (words.length === 2) return `${words[0]} and ${words[1]}`;
    return `${words.slice(0, -1).join(', ')}, and ${words.at(-1)}`;
  }

  function titleCaseWord(word) {
    const trimmed = String(word || '').trim();
    if (!trimmed) return '';
    if (/^(ai|scp|exe)$/i.test(trimmed)) return trimmed.toUpperCase();
    return trimmed[0].toUpperCase() + trimmed.slice(1).toLowerCase();
  }

  function decodeBasicEntities(text) {
    return String(text ?? '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function safeHttpUrl(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    try {
      const parsed = new URL(raw, window.location.href);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch {
      return null;
    }
    return null;
  }

  // Location-agnostic calendar dates: use Temporal.PlainDate when available,
  // with a zero-dependency UTC calendar fallback so YYYY-MM-DD never shifts
  // across time zones.
  function parseCalendarDate(iso) {
    if (typeof iso !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (typeof globalThis.Temporal !== 'undefined' && globalThis.Temporal.PlainDate) {
      try {
        const plain = globalThis.Temporal.PlainDate.from(iso.trim());
        return { kind: 'temporal', plain, year: plain.year, month: plain.month, day: plain.day };
      } catch {
        return null;
      }
    }

    const utcMs = Date.UTC(year, month - 1, day);
    const check = new Date(utcMs);
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return { kind: 'utc', utcMs, year, month, day };
  }

  function formatCalendarDate(iso) {
    const parsed = parseCalendarDate(iso);
    if (!parsed) return String(iso ?? '');
    if (parsed.kind === 'temporal') {
      return parsed.plain.toLocaleString('en-CA', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return new Intl.DateTimeFormat('en-CA', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(parsed.utcMs));
  }

  function formatCalendarRange(startIso, endIso) {
    const a = parseCalendarDate(startIso);
    const b = parseCalendarDate(endIso);
    if (!a || !b) return `${formatCalendarDate(startIso)}\u2013${formatCalendarDate(endIso)}`;

    const monthName = (parsed) => {
      if (parsed.kind === 'temporal') {
        return parsed.plain.toLocaleString('en-CA', { month: 'long' });
      }
      return new Intl.DateTimeFormat('en-CA', { month: 'long', timeZone: 'UTC' })
        .format(new Date(parsed.utcMs));
    };

    if (a.year === b.year && a.month === b.month) {
      return `${monthName(a)} ${a.day}\u2013${b.day}`;
    }
    if (a.year === b.year) {
      return `${monthName(a)} ${a.day}\u2013${monthName(b)} ${b.day}, ${b.year}`;
    }
    return `${formatCalendarDate(startIso)}\u2013${formatCalendarDate(endIso)}`;
  }

  function diffCalendarDays(startIso, endIso) {
    const a = parseCalendarDate(startIso);
    const b = parseCalendarDate(endIso);
    if (!a || !b) return null;
    if (a.kind === 'temporal' && b.kind === 'temporal') {
      return a.plain.until(b.plain, { largestUnit: 'day' }).days;
    }
    return Math.round((b.utcMs - a.utcMs) / 86_400_000);
  }

  async function fetchResource(url, asType) {
    try {
      const options = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }
        : {};
      const response = await fetch(url, options);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} loading ${url}`);
      }
      return asType === 'json' ? await response.json() : await response.text();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'TimeoutError') {
        throw new Error(`Request to ${url} timed out after ${FETCH_TIMEOUT_MS}ms`, { cause: err });
      }
      throw new Error(`Failed to load ${url}: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
    }
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i += 1;
        row.push(field.trim());
        field = '';
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
      } else {
        field += ch;
      }
    }
    if (field !== '' || row.length > 0) {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
    }

    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.replace(/^\uFEFF/, ''));
    return rows.slice(1).map((cells) => {
      const record = Object.create(null);
      for (let i = 0; i < headers.length; i += 1) {
        record[headers[i]] = cells[i] ?? '';
      }
      return record;
    });
  }

  function setText(id, value) {
    const elNode = document.getElementById(id);
    if (elNode) elNode.textContent = value;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function deriveCensusMetrics(census, stats) {
    if (!census || !Array.isArray(census.games) || census.games.length === 0) {
      throw new Error('census.json missing non-empty games array');
    }

    const games = census.games;
    const total = games.length;
    const censusDateIso = parseCalendarDate(census.generated)
      ? census.generated
      : (stats && parseCalendarDate(stats.census_date) ? stats.census_date : null);

    const parsedCensusDate = censusDateIso ? parseCalendarDate(censusDateIso) : null;
    const numericYears = games
      .map((g) => (typeof g.year === 'number' && Number.isInteger(g.year) ? g.year : null))
      .filter((y) => y !== null);

    const censusYear = parsedCensusDate
      ? parsedCensusDate.year
      : (numericYears.length ? Math.max(...numericYears) : new Date().getUTCFullYear());

    const surgeStartYear =
      stats && Number.isInteger(stats.surge_start_year)
        ? stats.surge_start_year
        : censusYear - 1;

    const datedGames = games.filter(
      (g) => typeof g.year === 'number' && Number.isInteger(g.year) && g.year <= censusYear,
    );
    const undatedCount = games.filter(
      (g) => g.year === null || g.year === undefined || g.year === '',
    ).length;

    const groupedByYear = typeof Map.groupBy === 'function'
      ? Map.groupBy(datedGames, (g) => g.year)
      : (() => {
        const m = new Map();
        for (const g of datedGames) {
          const bucket = m.get(g.year) ?? [];
          bucket.push(g);
          m.set(g.year, bucket);
        }
        return m;
      })();

    const yearEntries = [...groupedByYear.entries()]
      .map(([year, list]) => ({ year, count: list.length }))
      .toSorted((a, b) => a.year - b.year);

    const yearCounts = new Map(yearEntries.map((entry) => [entry.year, entry.count]));
    const surgeEntries = yearEntries.filter(
      (entry) => entry.year >= surgeStartYear && entry.year <= censusYear,
    );
    const surgeCount = surgeEntries.reduce((sum, entry) => sum + entry.count, 0);
    const datedCount = datedGames.length;
    const surgeSharePct = datedCount > 0 ? Math.round((surgeCount / datedCount) * 100) : 0;

    const platformMap = new Map();
    for (const g of games) {
      const parts = String(g.platforms || '')
        .split(';')
        .map((p) => p.trim())
        .filter(Boolean);
      const uniqueForGame = new Set(parts);
      for (const plat of uniqueForGame) {
        platformMap.set(plat, (platformMap.get(plat) ?? 0) + 1);
      }
    }

    const featuredPlatforms = FEATURED_PLATFORMS
      .map((cfg) => ({
        ...cfg,
        count: platformMap.get(cfg.key) ?? 0,
      }))
      .toSorted((a, b) => b.count - a.count);

    const shadowProtocolCount = games.filter(
      (g) => String(g.title || '').trim().toLowerCase() === EXACT_COLLISION_TITLE,
    ).length;

    return {
      total,
      censusDateIso,
      censusYear,
      surgeStartYear,
      datedCount,
      undatedCount,
      yearEntries,
      yearCounts,
      surgeEntries,
      surgeCount,
      surgeSharePct,
      featuredPlatforms,
      shadowProtocolCount,
    };
  }

  function renderYearChart(metrics) {
    if (metrics.yearEntries.length === 0) return;

    const minYear = metrics.yearEntries[0].year;
    const maxYear = metrics.yearEntries.at(-1).year;
    const slotCount = Math.max(1, maxYear - minYear + 1);
    const maxCount = Math.max(...metrics.yearEntries.map((e) => e.count), 1);

    const niceSteps = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
    const tickStep = niceSteps.find((s) => maxCount / s <= 4.6) ?? Math.ceil(maxCount / 4);
    const yCeiling = Math.max(tickStep, Math.ceil((maxCount * 1.04) / (tickStep / 2)) * (tickStep / 2));

    const surgeRangeLabel = metrics.surgeStartYear === maxYear
      ? String(maxYear)
      : `${metrics.surgeStartYear}\u2013${maxYear}`;

    const surgeSummaryParts = metrics.surgeEntries.map(
      (entry) => `${fmtInt(entry.count)} in ${entry.year}`,
    );

    // 1. Desktop SVG column chart (single editorial crimson accent + warm neutral grey)
    const svg = document.getElementById('chart-years-svg');
    if (svg) {
      const viewWidth = 740;
      const viewHeight = 288;
      const plotLeft = 46;
      const plotRight = 726;
      const plotTop = 32;
      const plotBottom = 244;
      const plotHeight = plotBottom - plotTop;
      const innerPad = 8;
      const usableWidth = plotRight - plotLeft - innerPad * 2;
      const pitch = usableWidth / slotCount;
      const barWidth = Math.min(24, Math.max(8, Math.floor(pitch * 0.62)));

      const slotCenter = (idx) => plotLeft + innerPad + pitch * (idx + 0.5);
      const yFor = (val) => plotBottom - (val / yCeiling) * plotHeight;

      const nodes = [];

      nodes.push(
        svgEl('title', { id: 'chart-years-title' }, `Dated Protocol game releases by year, ${minYear} to ${maxYear}`),
        svgEl(
          'desc',
          { id: 'chart-years-desc' },
          `Column chart of ${fmtInt(metrics.datedCount)} dated Protocol games from ${minYear} to ${maxYear}. ` +
            `Surge window (${surgeRangeLabel}): ${surgeSummaryParts.join(', ')}. ` +
            `Combined, ${fmtInt(metrics.surgeCount)} dated titles (${metrics.surgeSharePct} percent) released in ${surgeRangeLabel}.`,
        ),
      );

      // Subtle dashed separator at start of surge window
      const surgeStartIdx = Math.max(0, metrics.surgeStartYear - minYear);
      const surgeLeftX = Math.max(plotLeft, slotCenter(surgeStartIdx) - pitch / 2);
      nodes.push(
        svgEl('line', {
          x1: surgeLeftX.toFixed(1),
          y1: 24,
          x2: surgeLeftX.toFixed(1),
          y2: plotBottom,
          stroke: '#9e1b1e',
          'stroke-opacity': '0.55',
          'stroke-dasharray': '3 3',
        }),
      );

      // Horizontal gridlines and Y-axis ticks
      const gridGroup = svgEl('g', { stroke: '#e0ddd5', 'stroke-width': 1 });
      const yAxisGroup = svgEl('g', {
        fill: '#5c5a54',
        'font-family': SANS_FONT,
        'font-size': 11.5,
        'text-anchor': 'end',
      });

      for (let tick = 0; tick <= yCeiling; tick += tickStep) {
        const y = yFor(tick);
        if (y < plotTop - 2) break;
        gridGroup.appendChild(
          svgEl('line', {
            x1: plotLeft,
            y1: y.toFixed(1),
            x2: plotRight,
            y2: y.toFixed(1),
            ...(tick === 0 ? { stroke: '#1b1a18', 'stroke-width': 1.25 } : {}),
          }),
        );
        yAxisGroup.appendChild(
          svgEl('text', { x: 38, y: (y + 4).toFixed(1) }, fmtInt(tick)),
        );
      }
      nodes.push(gridGroup, yAxisGroup);

      // Direct callout to the left of the surge separator
      if (surgeLeftX > 250) {
        const calloutGroup = svgEl('g');
        const textAnchorX = surgeLeftX - 22;
        calloutGroup.append(
          svgEl(
            'text',
            {
              x: textAnchorX.toFixed(1),
              y: 66,
              fill: '#9e1b1e',
              'font-family': SANS_FONT,
              'font-size': 13,
              'font-weight': 700,
              'text-anchor': 'end',
            },
            `${fmtInt(metrics.surgeCount)} releases in ${surgeRangeLabel}`,
          ),
          svgEl(
            'text',
            {
              x: textAnchorX.toFixed(1),
              y: 84,
              fill: '#4f4d47',
              'font-family': SANS_FONT,
              'font-size': 12,
              'text-anchor': 'end',
            },
            `${metrics.surgeSharePct}% of ${fmtInt(metrics.datedCount)} dated titles`,
          ),
          svgEl('path', {
            d: `M${(textAnchorX + 6).toFixed(1)} 62 L${(surgeLeftX - 3).toFixed(1)} 62`,
            fill: 'none',
            stroke: '#9e1b1e',
            'stroke-width': 1.25,
          }),
        );
        nodes.push(calloutGroup);
      }

      // Bars, direct value labels, and X-axis year labels
      const barsGroup = svgEl('g');
      const valuesGroup = svgEl('g', {
        fill: '#4a4842',
        'font-family': SANS_FONT,
        'font-size': 11,
        'text-anchor': 'middle',
      });
      const xAxisGroup = svgEl('g', {
        fill: '#5c5a54',
        'font-family': SANS_FONT,
        'font-size': 11.5,
        'text-anchor': 'middle',
      });

      for (let yr = minYear; yr <= maxYear; yr += 1) {
        const idx = yr - minYear;
        const cx = slotCenter(idx);
        const count = metrics.yearCounts.get(yr) ?? 0;

        if (count === 0) {
          barsGroup.appendChild(
            svgEl('line', {
              x1: cx.toFixed(1),
              y1: plotBottom,
              x2: cx.toFixed(1),
              y2: plotBottom + 4,
              stroke: '#9b9890',
            }),
          );
          continue;
        }

        const rawHeight = (count / yCeiling) * plotHeight;
        const barHeight = Math.max(1.5, rawHeight);
        const barY = plotBottom - barHeight;
        const isPeakYear = yr === maxYear;
        const isSurgeYear = yr >= metrics.surgeStartYear && yr <= maxYear;

        const fill = isSurgeYear ? '#9e1b1e' : '#827f77';

        barsGroup.appendChild(
          svgEl('rect', {
            x: (cx - barWidth / 2).toFixed(1),
            y: barY.toFixed(1),
            width: barWidth,
            height: barHeight.toFixed(1),
            fill,
            'data-year': yr,
            'data-count': count,
          }),
        );

        const valAttrs = {
          x: cx.toFixed(1),
          y: Math.max(16, barY - 7).toFixed(1),
        };
        if (isPeakYear) {
          valAttrs.fill = '#9e1b1e';
          valAttrs['font-size'] = 13.5;
          valAttrs['font-weight'] = 700;
        } else if (isSurgeYear) {
          valAttrs.fill = '#9e1b1e';
          valAttrs['font-size'] = 12.5;
          valAttrs['font-weight'] = 700;
        }
        valuesGroup.appendChild(svgEl('text', valAttrs, fmtInt(count)));

        const showFullYear = yr === minYear || yr % 10 === 0 || isSurgeYear;
        const yearLabel = showFullYear ? String(yr) : `\u2019${String(yr).slice(-2)}`;
        const xAttrs = { x: cx.toFixed(1), y: 266 };
        if (isSurgeYear) {
          xAttrs.fill = '#9e1b1e';
          xAttrs['font-weight'] = 700;
        }
        xAxisGroup.appendChild(svgEl('text', xAttrs, yearLabel));
      }

      nodes.push(barsGroup, valuesGroup, xAxisGroup);
      svg.setAttribute('viewBox', `0 0 ${viewWidth} ${viewHeight}`);
      svg.replaceChildren(...nodes);
    }

    // 2. Mobile horizontal bar list (legible at 390px without shrinking SVG text)
    const mobileCallout = document.getElementById('mobile-surge-callout');
    if (mobileCallout) {
      mobileCallout.replaceChildren(
        el('strong', '', `${fmtInt(metrics.surgeCount)} releases in ${surgeRangeLabel}:`),
        document.createTextNode(` ${metrics.surgeSharePct}% of ${fmtInt(metrics.datedCount)} dated titles.`),
      );
    }

    const mobileList = document.getElementById('chart-years-mobile-list');
    if (mobileList) {
      const rows = metrics.yearEntries.map((entry) => {
        const isSurge = entry.year >= metrics.surgeStartYear && entry.year <= maxYear;
        const li = el('li', isSurge ? 'year-bar-row is-surge' : 'year-bar-row');
        const label = el('span', 'year-bar-label', String(entry.year));
        const track = el('span', 'year-bar-track');
        track.setAttribute('aria-hidden', 'true');
        const fill = el('span', isSurge ? 'year-bar-fill is-accent' : 'year-bar-fill');
        const pct = Math.max(0.4, (entry.count / maxCount) * 100);
        fill.style.setProperty('--w', `${pct.toFixed(1)}%`);
        track.appendChild(fill);
        const val = el('span', 'year-bar-val', fmtInt(entry.count));
        li.append(label, track, val);
        return li;
      });
      mobileList.replaceChildren(...rows);
    }

    // 3. Accessible companion data table
    setText('years-table-caption', `Dated Protocol game releases by year (${fmtInt(metrics.datedCount)} titles)`);
    const tbody = document.getElementById('years-table-body');
    if (tbody) {
      const trNodes = metrics.yearEntries.map((entry) => {
        const tr = document.createElement('tr');
        if (entry.year >= metrics.surgeStartYear && entry.year <= maxYear) {
          tr.className = 'surge-row';
        }
        const thYear = el('th', '', String(entry.year));
        thYear.scope = 'row';
        const tdCount = el('td', 'num', fmtInt(entry.count));
        tr.append(thYear, tdCount);
        return tr;
      });
      tbody.replaceChildren(...trNodes);
    }

    setText(
      'chart-years-caption',
      `${fmtInt(metrics.datedCount)} verified Protocol games have a confirmed release year. ` +
        `${fmtInt(metrics.surgeCount)} of them (${metrics.surgeSharePct}%) appeared in ${surgeRangeLabel}: ` +
        `${surgeSummaryParts.join(' and ')}. ` +
        `${fmtInt(metrics.undatedCount)} titles in the ${fmtInt(metrics.total)}-game census have no verified release year and are excluded from this timeline.`,
    );
  }

  function renderCensusSections(metrics, stats) {
    const totalFmt = fmtInt(metrics.total);
    const datedFmt = fmtInt(metrics.datedCount);
    const undatedFmt = fmtInt(metrics.undatedCount);
    const surgeFmt = fmtInt(metrics.surgeCount);
    const maxYear = metrics.yearEntries.length ? metrics.yearEntries.at(-1).year : metrics.censusYear;
    const surgeRange = metrics.surgeStartYear === maxYear
      ? String(maxYear)
      : `${metrics.surgeStartYear}\u2013${maxYear}`;

    document.title = `The Protocol Census: ${totalFmt} Games Named "Protocol"`;

    if (metrics.censusDateIso) {
      const formattedDate = formatCalendarDate(metrics.censusDateIso);
      setText('census-eyebrow-date', `Verified census \u00b7 ${formattedDate}`);
    }

    // Say the headline count once above the fold (in h1), plus lower-page data notes
    setText('hero-h1-count', totalFmt);
    setText('dossier-total', totalFmt);
    setText('dossier-csv-total', totalFmt);
    setText('platform-total-count', totalFmt);

    setText(
      'deck-dated-note',
      `${datedFmt} titles carry a confirmed release year and ${undatedFmt} have none.`,
    );

    setText('cell-surge-label', `${surgeRange} share`);
    setText('cell-surge-pct', `${metrics.surgeSharePct}%`);
    setText(
      'cell-surge-desc',
      `${surgeFmt} of ${datedFmt} dated releases appeared in ${surgeRange}.`,
    );

    setText('timeline-dated-eyebrow', `Release timeline \u00b7 ${datedFmt} dated titles`);
    setText('timeline-undated-eyebrow', `${undatedFmt} titles have no verified release year`);
    const surgeHeadlineParts = metrics.surgeEntries.map(
      (entry) => `${fmtInt(entry.count)} in ${entry.year}`,
    );
    if (surgeHeadlineParts.length > 0) {
      setText('timeline-heading', `Releases by year: ${surgeHeadlineParts.join(', ')}`);
    }

    renderYearChart(metrics);

    setText('partner-eyebrow', `Partner words \u00b7 of ${surgeFmt} dated ${surgeRange} titles`);
    setText('shadow-protocol-count', fmtSmallWord(metrics.shadowProtocolCount, true));

    // Platform presences bars (monochrome editorial grey scale)
    const platList = document.getElementById('platform-bars-list');
    if (platList) {
      const maxPlat = Math.max(...metrics.featuredPlatforms.map((p) => p.count), 1);
      const items = metrics.featuredPlatforms.map((plat, idx) => {
        const li = document.createElement('li');
        const meta = el('div', 'bar-meta');
        meta.append(
          el('span', 'bar-label', plat.label),
          el('span', 'bar-num', fmtInt(plat.count)),
        );
        const track = el('div', 'bar-track');
        track.setAttribute('aria-hidden', 'true');
        const fillClass = idx === 0 ? 'bar-fill is-ink' : (idx === 1 ? 'bar-fill' : 'bar-fill is-muted');
        const fill = el('div', fillClass);
        fill.style.setProperty('--w', `${((plat.count / maxPlat) * 100).toFixed(2)}%`);
        track.appendChild(fill);
        li.append(meta, track);
        return li;
      });
      platList.replaceChildren(...items);
    }

    if (stats && stats.baseline && Number.isFinite(stats.baseline.count)) {
      renderBaselineDelta(metrics, stats);
    }
  }

  function renderBaselineDelta(metrics, stats) {
    const baseCount = stats.baseline.count;
    const baseDate = stats.baseline.date;
    const censusDate = metrics.censusDateIso || stats.census_date;
    const delta = metrics.total - baseCount;
    const days = diffCalendarDays(baseDate, censusDate);
    const sign = delta >= 0 ? '+' : '';
    const baseDateText = formatCalendarDate(baseDate);

    setText('cell-delta-num', `${sign}${fmtInt(delta)}`);

    if (days !== null && days > 0) {
      setText('cell-delta-label', delta >= 0 ? `Added in ${fmtInt(days)} days` : `Change in ${fmtInt(days)} days`);
      const perDay = Math.round(Math.abs(delta) / days);
      const perDayPhrase = perDay > 0 ? `, roughly ${fmtSmallWord(perDay)} a day` : '';
      const dirWord = delta >= 0 ? 'Up' : 'Down';
      setText(
        'cell-delta-desc',
        `${dirWord} from the ${fmtInt(baseCount)} baseline on ${baseDateText}${perDayPhrase}.`,
      );
    } else {
      setText('cell-delta-label', 'Since baseline');
      setText('cell-delta-desc', `Baseline ${fmtInt(baseCount)} on ${baseDateText}.`);
    }

    setText('footer-date-range', formatCalendarRange(baseDate, censusDate));
  }

  function resolvePercent(entry) {
    if (Number.isFinite(entry.percent)) return entry.percent;
    if (Number.isFinite(entry.disclosed) && Number.isFinite(entry.total) && entry.total > 0) {
      return Number(((entry.disclosed / entry.total) * 100).toFixed(1));
    }
    return null;
  }

  function renderTemplateWords(templateData, controlItems) {
    if (!templateData || !Array.isArray(templateData.words) || templateData.words.length === 0) {
      return;
    }

    const startYear = templateData.start_year;
    const endYear = templateData.end_year;
    if (Number.isInteger(startYear)) setText('template-start-year', String(startYear));
    if (Number.isInteger(endYear)) setText('template-end-year', String(endYear));

    if (Number.isInteger(startYear) && Number.isInteger(endYear)) {
      setText(
        'template-words-caption',
        `${templateData.scope || 'Steam titles by year'} for storefront template words, ${startYear} versus ${endYear}`,
      );
    }

    const tbody = document.getElementById('template-words-body');
    if (tbody) {
      const trNodes = templateData.words
        .filter((item) => item && typeof item.word === 'string' && Number.isFinite(item.start) && Number.isFinite(item.end))
        .map((item) => {
          const tr = document.createElement('tr');
          const th = el('th', '', item.word);
          th.scope = 'row';
          tr.append(
            th,
            el('td', 'num', fmtInt(item.start)),
            el('td', 'num', fmtInt(item.end)),
          );
          return tr;
        });
      if (trNodes.length > 0) {
        tbody.replaceChildren(...trNodes);
      }
    }

    const wordNames = templateData.words
      .map((w) => (w && typeof w.word === 'string' ? w.word.trim() : ''))
      .filter(Boolean);

    if (wordNames.length > 0) {
      const peersText = Array.isArray(controlItems) && controlItems.length >= 2
        ? controlItems.slice(1).map((c) => `${c.word} ${fmtInt(c.count)}`).join(', ')
        : 'Directive 28, Initiative 25';
      const leadWord = Array.isArray(controlItems) && controlItems.length >= 1
        ? controlItems[0].word
        : 'Protocol';
      setText(
        'template-words-framing',
        `Words like ${formatWordList(wordNames)} tell Steam\u2019s search box a genre, setting, or format. ` +
          `\u201c${leadWord}\u201d files a game nowhere, and its peer institutional nouns (${peersText}) never moved.`,
      );
    }

    const sourceParts = [];
    if (typeof templateData.source === 'string' && templateData.source.trim()) {
      sourceParts.push(templateData.source.trim());
    }
    if (typeof templateData.scope === 'string' && templateData.scope.trim()) {
      sourceParts.push(`(${templateData.scope.trim()})`);
    }
    if (sourceParts.length > 0) {
      setText('template-words-source', `Source: ${sourceParts.join(' ')}.`);
    }
  }

  function renderStatsSections(stats, censusMetrics, controlItems) {
    if (!stats || typeof stats !== 'object') {
      throw new Error('stats.json is not a valid object');
    }

    const ai = stats.ai_disclosure;
    if (ai && ai.steam_2026 && ai.steam_all && ai.itch_all) {
      const s26Pct = resolvePercent(ai.steam_2026);
      const sAllPct = resolvePercent(ai.steam_all);
      const iAllPct = resolvePercent(ai.itch_all);
      const cohortYear = ai.steam_2026.year;
      const multMin = ai.steam_2026.benchmark_multiplier_min;
      const multMax = ai.steam_2026.benchmark_multiplier_max;

      if (s26Pct !== null && sAllPct !== null && iAllPct !== null) {
        setText('cell-ai-label', `${cohortYear} Steam AI disclosure`);
        setText('cell-ai-pct', fmtPct1(s26Pct));
        setText(
          'cell-ai-desc',
          `${fmtInt(ai.steam_2026.disclosed)} of ${fmtInt(ai.steam_2026.total)} titles disclose AI use, ${multMin}\u00d7 to ${multMax}\u00d7 wider ${cohortYear} Steam benchmarks.`,
        );
        setText('ai-heading', `${fmtPct1(s26Pct)} of ${cohortYear} Steam Protocol games disclose AI`);

        const aiRows = [
          {
            label: `${cohortYear} Steam Protocol games`,
            sub: `(${fmtInt(ai.steam_2026.disclosed)} of ${fmtInt(ai.steam_2026.total)})`,
            pct: s26Pct,
            numClass: 'is-accent',
            fillClass: 'is-accent',
          },
          {
            label: 'All Steam Protocol games',
            sub: `(${fmtInt(ai.steam_all.disclosed)} of ${fmtInt(ai.steam_all.total)})`,
            pct: sAllPct,
            numClass: '',
            fillClass: '',
          },
          {
            label: 'itch.io Protocol games',
            sub: `(${fmtInt(ai.itch_all.disclosed)} of ${fmtInt(ai.itch_all.total)})`,
            pct: iAllPct,
            numClass: '',
            fillClass: 'is-muted',
          },
        ];

        const aiList = document.getElementById('ai-bars-list');
        if (aiList) {
          const items = aiRows.map((row) => {
            const li = document.createElement('li');
            const meta = el('div', 'bar-meta');
            const labelSpan = el('span', 'bar-label');
            labelSpan.append(
              document.createTextNode(`${row.label} `),
              el('span', 'bar-sub', row.sub),
            );
            meta.append(
              labelSpan,
              el('span', row.numClass ? `bar-num ${row.numClass}` : 'bar-num', fmtPct1(row.pct)),
            );
            const track = el('div', 'bar-track with-mid');
            track.setAttribute('aria-hidden', 'true');
            const fill = el('div', row.fillClass ? `bar-fill ${row.fillClass}` : 'bar-fill');
            fill.style.setProperty('--w', `${row.pct.toFixed(1)}%`);
            track.appendChild(fill);
            li.append(meta, track);
            return li;
          });
          aiList.replaceChildren(...items);
        }

        const benchEl = document.getElementById('ai-benchmark-note');
        if (benchEl) {
          benchEl.replaceChildren(
            document.createTextNode(`${cohortYear} Steam Protocol titles disclose AI use at `),
            el('strong', '', `${multMin}\u00d7 to ${multMax}\u00d7`),
            document.createTextNode(` wider ${cohortYear} Steam benchmarks.`),
          );
        }
      }
    }

    if (stats.template_words) {
      renderTemplateWords(stats.template_words, controlItems);
    }

    if (typeof stats.platforms_note === 'string' && stats.platforms_note.trim()) {
      setText('platform-coverage-note', stats.platforms_note.trim());
    }

    const mp = stats.mustache_protocol;
    if (mp && typeof mp === 'object') {
      const liveDateText = formatCalendarDate(mp.live_date);
      const campaignRange = formatCalendarRange(mp.campaign_start, mp.campaign_end);
      setText('star-eyebrow', `The star of the census \u00b7 ${liveDateText}`);

      const starHeading = document.getElementById('star-heading');
      if (starHeading) {
        starHeading.replaceChildren(
          document.createTextNode(`${mp.star} in `),
          el('cite', '', mp.title),
        );
      }

      setText(
        'star-facts',
        `${mp.star} built it with ${mp.built_with} for ${mp.cause}. ` +
          `Live ${liveDateText}, with ${usdFmt.format(mp.donation_per_play_usd)} per play going to ${mp.cause} ` +
          `from ${campaignRange}, up to ${usdFmt.format(mp.donation_cap_usd)}.`,
      );

      setText('star-quote-text', `\u201c${mp.hook_line}\u201d`);
    }

    if (censusMetrics && stats.baseline && Number.isFinite(stats.baseline.count)) {
      renderBaselineDelta(censusMetrics, stats);
    } else if (stats.baseline && stats.census_date) {
      setText('footer-date-range', formatCalendarRange(stats.baseline.date, stats.census_date));
    }
  }

  function renderControlWords(csvText) {
    const records = parseCsv(csvText);
    const items = records
      .map((r) => ({
        word: titleCaseWord(r.word),
        count: Number.parseInt(r.steam_titles_containing_word, 10),
      }))
      .filter((r) => r.word && Number.isFinite(r.count))
      .toSorted((a, b) => b.count - a.count);

    if (items.length === 0) {
      throw new Error('control-words.csv contains no valid rows');
    }

    const maxCount = Math.max(...items.map((item) => item.count), 1);

    // Summary strip comparison figure
    setText('cell-control-ratio', items.map((i) => fmtInt(i.count)).join(' vs. '));
    if (items.length >= 2) {
      const lead = items[0];
      const others = items.slice(1);
      setText(
        'cell-control-desc',
        `Steam titles matching ${lead.word} against ${formatWordList(others.map((o) => o.word))}.`,
      );
    }

    // Control words section bars (single accent for lead word + neutral grey for controls)
    const list = document.getElementById('control-bars-list');
    if (list) {
      const liNodes = items.map((item, idx) => {
        const li = document.createElement('li');
        const meta = el('div', 'bar-meta');
        meta.append(
          el('span', 'bar-label', `\u201c${item.word}\u201d`),
          el('span', idx === 0 ? 'bar-num is-accent' : 'bar-num', fmtInt(item.count)),
        );
        const track = el('div', 'bar-track');
        track.setAttribute('aria-hidden', 'true');
        const fill = el('div', idx === 0 ? 'bar-fill is-accent' : 'bar-fill is-muted');
        fill.style.setProperty('--w', `${((item.count / maxCount) * 100).toFixed(2)}%`);
        track.appendChild(fill);
        li.append(meta, track);
        return li;
      });
      list.replaceChildren(...liNodes);
    }

    setText('control-scale-max', `${fmtInt(maxCount)} titles`);

    if (items.length >= 2) {
      const lead = items[0];
      const others = items.slice(1);
      setText(
        'control-heading',
        `${lead.word} outnumbers ${formatWordList(others.map((o) => o.word))} on Steam`,
      );
      const summaryNote = document.getElementById('control-summary-note');
      if (summaryNote) {
        const otherSummary = formatWordList(
          others.map((o) => `${fmtInt(o.count)} for ${o.word}`),
        );
        const csvLink = el('a', '', 'control-words.csv');
        csvLink.href = 'control-words.csv';
        summaryNote.replaceChildren(
          document.createTextNode(
            `All ${fmtSmallWord(items.length)} words were checked on Steam with the same title-matching method: ` +
              `${fmtInt(lead.count)} ${lead.word} titles against ${otherSummary}. The comparison table is published in `,
          ),
          csvLink,
          document.createTextNode('.'),
        );
      }
    }

    return items;
  }

  function renderPartnerWords(csvText) {
    const records = parseCsv(csvText);
    const items = records
      .map((r) => ({
        word: titleCaseWord(r.partner_word),
        before: Number.parseInt(r.before_2025, 10),
        recent: Number.parseInt(r.in_2025_2026, 10),
      }))
      .filter((r) => r.word && Number.isFinite(r.before) && Number.isFinite(r.recent) && r.recent > 0)
      .toSorted((a, b) => b.recent - a.recent)
      .slice(0, TOP_PARTNER_LIMIT);

    if (items.length === 0) {
      throw new Error('partner-words.csv contains no valid rows');
    }

    const maxRecent = Math.max(...items.map((item) => item.recent), 1);
    const list = document.getElementById('partner-list');
    if (list) {
      const rows = items.map((item) => {
        const isNew = item.before === 0;
        const li = el('li', 'partner-row');
        const wordSpan = el('span', 'partner-word');
        wordSpan.appendChild(document.createTextNode(item.word));
        if (isNew) {
          wordSpan.append(document.createTextNode(' '), el('span', 'new-mark', 'New'));
        }
        const track = el('span', 'partner-track');
        track.setAttribute('aria-hidden', 'true');
        const fill = el('span', isNew ? 'partner-fill is-new' : 'partner-fill');
        fill.style.setProperty('--w', `${((item.recent / maxRecent) * 100).toFixed(2)}%`);
        track.appendChild(fill);
        const val = el('span', isNew ? 'partner-val is-accent' : 'partner-val', fmtInt(item.recent));
        li.append(wordSpan, track, val);
        return li;
      });
      list.replaceChildren(...rows);
    }

    const newWords = items.filter((item) => item.before === 0).map((item) => item.word);
    const legendRow = document.getElementById('partner-new-legend-row');
    if (legendRow) {
      if (newWords.length > 0) {
        legendRow.hidden = false;
        setText(
          'partner-new-legend',
          `${formatWordList(newWords)} recorded zero appearances before 2025.`,
        );
      } else {
        legendRow.hidden = true;
      }
    }
  }

  function renderSweepData(d) {
    if (!d || typeof d !== 'object') {
      throw new Error('data.json is not a valid object');
    }

    if (d.last_swept) {
      const swept = new Date(d.last_swept);
      if (!Number.isNaN(swept.getTime())) {
        setText(
          'swept',
          swept.toLocaleString('en-CA', { dateStyle: 'long', timeStyle: 'short' }),
        );
        const mins = Math.max(0, Math.round((Date.now() - swept.getTime()) / 60_000));
        setText(
          'ago',
          `(${mins < 60 ? `${mins} min ago` : `${Math.round(mins / 60)} h ago`})`,
        );
      }
    }

    if (Array.isArray(d.stores_checked) && d.stores_checked.length > 0) {
      setText('sweep-stores', d.stores_checked.join(', '));
    }

    const ul = document.getElementById('cand');
    if (!ul) return;

    const sightings = Array.isArray(d.sightings) ? d.sightings : [];
    if (sightings.length === 0) {
      ul.replaceChildren(el('li', '', 'No new candidates since the last census.'));
      return;
    }

    const items = sightings.map((s) => {
      const li = document.createElement('li');
      const left = document.createElement('span');
      const titleText = decodeBasicEntities(s.title);
      const safeUrl = safeHttpUrl(s.url);

      if (safeUrl) {
        const a = el('a', '', titleText);
        a.href = safeUrl;
        left.appendChild(a);
      } else {
        left.textContent = titleText;
      }

      const seenDate = new Date(s.first_seen);
      const seenStr = Number.isNaN(seenDate.getTime())
        ? String(s.first_seen ?? '')
        : seenDate.toLocaleDateString('en-CA');
      const right = el('span', 'sighting-plat', `${s.platform} \u00b7 first seen ${seenStr}`);

      li.append(left, right);
      return li;
    });

    ul.replaceChildren(...items);
  }

  function showLoadNotice(failedFiles) {
    const notice = document.getElementById('data-notice');
    const text = document.getElementById('data-notice-text');
    if (!notice || !text) return;

    if (failedFiles.length === 0) {
      notice.hidden = true;
      return;
    }

    text.textContent =
      `Live data from ${formatWordList(failedFiles)} could not be loaded. ` +
      'Showing the built-in snapshot for affected sections.';
    notice.hidden = false;
  }

  async function init() {
    const [censusRes, statsRes, controlRes, partnerRes, sweepRes] = await Promise.allSettled([
      fetchResource('census.json', 'json'),
      fetchResource('stats.json', 'json'),
      fetchResource('control-words.csv', 'text'),
      fetchResource('partner-words.csv', 'text'),
      fetchResource('data.json', 'json'),
    ]);

    const failedFiles = [];
    let statsData = null;
    let censusMetrics = null;
    let controlItems = null;

    if (statsRes.status === 'fulfilled') {
      statsData = statsRes.value;
    } else {
      failedFiles.push('stats.json');
    }

    if (censusRes.status === 'fulfilled') {
      try {
        censusMetrics = deriveCensusMetrics(censusRes.value, statsData);
        renderCensusSections(censusMetrics, statsData);
      } catch {
        failedFiles.push('census.json');
      }
    } else {
      failedFiles.push('census.json');
    }

    if (controlRes.status === 'fulfilled') {
      try {
        controlItems = renderControlWords(controlRes.value);
      } catch {
        failedFiles.push('control-words.csv');
      }
    } else {
      failedFiles.push('control-words.csv');
    }

    if (statsData !== null) {
      try {
        renderStatsSections(statsData, censusMetrics, controlItems);
      } catch {
        if (!failedFiles.includes('stats.json')) failedFiles.push('stats.json');
      }
    }

    if (partnerRes.status === 'fulfilled') {
      try {
        renderPartnerWords(partnerRes.value);
      } catch {
        failedFiles.push('partner-words.csv');
      }
    } else {
      failedFiles.push('partner-words.csv');
    }

    if (sweepRes.status === 'fulfilled') {
      try {
        renderSweepData(sweepRes.value);
      } catch {
        failedFiles.push('data.json');
        const ul = document.getElementById('cand');
        if (ul) ul.replaceChildren(el('li', '', 'Sweep data unavailable.'));
      }
    } else {
      failedFiles.push('data.json');
      const ul = document.getElementById('cand');
      if (ul) ul.replaceChildren(el('li', '', 'Sweep data unavailable.'));
    }

    showLoadNotice(failedFiles);
  }

  init();
})();
