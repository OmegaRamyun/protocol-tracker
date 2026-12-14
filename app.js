(() => {
  'use strict';

  const FETCH_TIMEOUT_MS = 10_000;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TOP_PARTNER_LIMIT = 8;
  const EXPLORER_PAGE_SIZE = 12;
  const EXACT_COLLISION_TITLE = 'shadow protocol';
  const SANS_FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', 'Noto Sans', Arial, sans-serif";

  const PALETTE = {
    ink: '#0e1116',
    inkSoft: '#374151',
    inkMuted: '#525c6a',
    accent: '#1447e6',
    accentTint: '#e8eeff',
    surfaceSubtle: '#f4f6f8',
    grid: '#e2e8f0',
    divider: '#cbd5e1',
    slateLight: '#94a3b8',
    slateMid: '#64748b',
    slateDark: '#475569',
    slateDeep: '#334155',
    slateInk: '#1f2937',
  };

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

  function formatCalendarDate(iso, monthStyle = 'long') {
    const parsed = parseCalendarDate(iso);
    if (!parsed) return String(iso ?? '');
    if (parsed.kind === 'temporal') {
      return parsed.plain.toLocaleString('en-CA', {
        month: monthStyle,
        day: 'numeric',
        year: 'numeric',
      });
    }
    return new Intl.DateTimeFormat('en-CA', {
      month: monthStyle,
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

  function parseGamePlatforms(platformsStr) {
    return String(platformsStr || '')
      .split(';')
      .map((p) => p.trim())
      .filter(Boolean);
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
    const upcomingGames = games.filter(
      (g) => typeof g.year === 'number' && Number.isInteger(g.year) && g.year > censusYear,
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
    const upcomingCount = upcomingGames.length;
    const surgeSharePct = datedCount > 0 ? Math.round((surgeCount / datedCount) * 100) : 0;

    const platformMap = new Map();
    for (const g of games) {
      const uniqueForGame = new Set(parseGamePlatforms(g.platforms));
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

    const allPlatforms = [...platformMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const shadowProtocolGames = games
      .filter((g) => String(g.title || '').trim().toLowerCase() === EXACT_COLLISION_TITLE)
      .map((g) => ({
        title: String(g.title || '').trim(),
        platforms: String(g.platforms || '').trim() || 'Unknown',
        year: typeof g.year === 'number' && Number.isInteger(g.year) ? g.year : null,
      }))
      .toSorted((a, b) => {
        const ya = a.year ?? 99999;
        const yb = b.year ?? 99999;
        return ya - yb || a.platforms.localeCompare(b.platforms);
      });

    // Normalized explorer index: current/recent dated releases first, then upcoming, then undated
    const explorerGames = games
      .map((g) => {
        const title = String(g.title || '').trim();
        const platformsRaw = String(g.platforms || '').trim();
        const platformList = parseGamePlatforms(platformsRaw);
        const yearNum = typeof g.year === 'number' && Number.isInteger(g.year) ? g.year : null;
        const isUpcoming = yearNum !== null && yearNum > censusYear;
        const isUndated = yearNum === null;
        const bucketRank = !isUndated && !isUpcoming ? 0 : (isUpcoming ? 1 : 2);
        return {
          title,
          titleLower: title.toLowerCase(),
          platforms: platformsRaw || 'Unknown',
          platformList,
          year: yearNum,
          yearLabel: yearNum !== null ? String(yearNum) : 'Undated',
          isUpcoming,
          isUndated,
          bucketRank,
        };
      })
      .toSorted((a, b) => {
        if (a.bucketRank !== b.bucketRank) return a.bucketRank - b.bucketRank;
        if (a.bucketRank === 0 && a.year !== b.year) return b.year - a.year;
        if (a.bucketRank === 1 && a.year !== b.year) return a.year - b.year;
        return a.titleLower.localeCompare(b.titleLower);
      });

    return {
      total,
      censusDateIso,
      censusYear,
      surgeStartYear,
      datedCount,
      undatedCount,
      upcomingCount,
      yearEntries,
      yearCounts,
      surgeEntries,
      surgeCount,
      surgeSharePct,
      featuredPlatforms,
      allPlatforms,
      shadowProtocolGames,
      shadowProtocolCount: shadowProtocolGames.length,
      explorerGames,
    };
  }

  function renderYearChart(metrics, stats) {
    if (metrics.yearEntries.length === 0) return;

    const minYear = metrics.yearEntries[0].year;
    const maxYear = metrics.yearEntries.at(-1).year;
    const maxCount = Math.max(...metrics.yearEntries.map((e) => e.count), 1);

    // Split timeline into compressed baseline (<=2020) and prominent recent columns (2021..maxYear)
    const recentStart = Math.max(minYear + 1, Math.min(2021, maxYear - 5));
    const baselineYears = [];
    for (let y = minYear; y < recentStart; y += 1) {
      baselineYears.push({ year: y, count: metrics.yearCounts.get(y) ?? 0 });
    }
    const recentYears = [];
    for (let y = recentStart; y <= maxYear; y += 1) {
      recentYears.push({ year: y, count: metrics.yearCounts.get(y) ?? 0 });
    }

    const activeBaselineCounts = baselineYears.map((e) => e.count).filter((c) => c > 0);
    const baseMin = activeBaselineCounts.length ? Math.min(...activeBaselineCounts) : 0;
    const baseMax = activeBaselineCounts.length ? Math.max(...activeBaselineCounts) : 0;

    const niceSteps = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
    const tickStep = niceSteps.find((s) => maxCount / s <= 4.6) ?? Math.ceil(maxCount / 4);
    const yCeiling = Math.max(tickStep, Math.ceil((maxCount * 1.04) / (tickStep / 2)) * (tickStep / 2));

    const surgeRangeLabel = metrics.surgeStartYear === maxYear
      ? String(maxYear)
      : `${metrics.surgeStartYear}\u2013${maxYear}`;
    const surgeSummaryParts = metrics.surgeEntries.map(
      (entry) => `${fmtInt(entry.count)} in ${entry.year}`,
    );

    const mp = stats && stats.mustache_protocol ? stats.mustache_protocol : null;
    const mpTitle = mp && mp.title ? mp.title : 'Mustache Protocol';
    const mpShortDate = mp && mp.live_date
      ? formatCalendarDate(mp.live_date, 'short').replace(/\.$/, '')
      : 'Nov 11, 2026';
    const mpYear = mp && mp.live_date ? parseCalendarDate(mp.live_date)?.year : maxYear;

    // 1. Desktop SVG column chart (flush full-width 1040px viewBox, compressed baseline + thick recent columns + Mustache annotation)
    const svg = document.getElementById('chart-years-svg');
    if (svg) {
      const viewWidth = 1040;
      const viewHeight = 278;
      const plotLeft = 42;
      const plotRight = 1028;
      const plotTop = 26;
      const plotBottom = 228;
      const plotHeight = plotBottom - plotTop;
      const yFor = (val) => plotBottom - (val / yCeiling) * plotHeight;

      const baseZoneRight = baselineYears.length > 0 ? 254 : plotLeft;
      const recentZoneLeft = baselineYears.length > 0 ? 274 : plotLeft + 14;
      const recentZoneRight = plotRight - 6;

      const nodes = [];
      nodes.push(
        svgEl('title', { id: 'chart-years-title' }, `Dated Protocol game releases by year, ${minYear} to ${maxYear}`),
        svgEl(
          'desc',
          { id: 'chart-years-desc' },
          `Vertical column chart of ${fmtInt(metrics.datedCount)} dated Protocol games from ${minYear} to ${maxYear}. ` +
            `Releases stayed low through ${recentStart - 1} (${baseMin} to ${baseMax} per year), then surged to ${surgeSummaryParts.join(' and ')}. ` +
            `Combined, ${fmtInt(metrics.surgeCount)} dated titles (${metrics.surgeSharePct} percent) released in ${surgeRangeLabel}. ` +
            `${mpTitle} launched ${mpShortDate}.`,
        ),
      );

      if (baselineYears.length > 0) {
        nodes.push(
          svgEl('rect', {
            x: plotLeft,
            y: plotTop,
            width: baseZoneRight - plotLeft,
            height: plotHeight,
            fill: PALETTE.surfaceSubtle,
          }),
          svgEl('line', {
            x1: baseZoneRight,
            y1: plotTop,
            x2: baseZoneRight,
            y2: plotBottom,
            stroke: PALETTE.divider,
            'stroke-dasharray': '3 3',
          }),
        );
      }

      // Gridlines & Y-axis labels
      const gridGroup = svgEl('g', { stroke: PALETTE.grid, 'stroke-width': 1 });
      const yAxisGroup = svgEl('g', {
        fill: PALETTE.inkMuted,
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
            ...(tick === 0 ? { stroke: PALETTE.ink, 'stroke-width': 1.25 } : {}),
          }),
        );
        yAxisGroup.appendChild(
          svgEl('text', { x: plotLeft - 8, y: (y + 4).toFixed(1) }, fmtInt(tick)),
        );
      }
      nodes.push(gridGroup, yAxisGroup);

      // Baseline label & compressed columns
      const barsGroup = svgEl('g');
      const valuesGroup = svgEl('g', {
        fill: PALETTE.inkSoft,
        'font-family': SANS_FONT,
        'font-size': 12,
        'font-weight': 600,
        'text-anchor': 'middle',
      });
      const xAxisGroup = svgEl('g', {
        fill: PALETTE.inkMuted,
        'font-family': SANS_FONT,
        'font-size': 11.5,
        'text-anchor': 'middle',
      });

      if (baselineYears.length > 0) {
        const basePad = 8;
        const basePitch = (baseZoneRight - plotLeft - basePad * 2) / baselineYears.length;
        const baseBarW = Math.min(10, Math.max(4, Math.floor(basePitch * 0.6)));
        const baseMidX = (plotLeft + baseZoneRight) / 2;

        nodes.push(
          svgEl(
            'text',
            {
              x: baseMidX.toFixed(1),
              y: plotTop + 18,
              fill: PALETTE.inkMuted,
              'font-family': SANS_FONT,
              'font-size': 11,
              'font-weight': 600,
              'text-anchor': 'middle',
            },
            `${minYear}\u2013${recentStart - 1} baseline (${baseMin}\u2013${baseMax} / yr)`,
          ),
        );

        baselineYears.forEach((entry, idx) => {
          const cx = plotLeft + basePad + basePitch * (idx + 0.5);
          if (entry.count > 0) {
            const h = Math.max(1.5, (entry.count / yCeiling) * plotHeight);
            barsGroup.appendChild(
              svgEl('rect', {
                x: (cx - baseBarW / 2).toFixed(1),
                y: (plotBottom - h).toFixed(1),
                width: baseBarW,
                height: h.toFixed(1),
                fill: PALETTE.slateLight,
                'data-year': entry.year,
                'data-count': entry.count,
              }),
            );
          }

          if (idx === 0 || idx === baselineYears.length - 1 || entry.year === 2015) {
            const lbl = entry.year === 2015 ? '\u201915' : String(entry.year);
            xAxisGroup.appendChild(svgEl('text', { x: cx.toFixed(1), y: 252 }, lbl));
          }
        });
      }

      // Prominent recent columns
      const recentCount = Math.max(1, recentYears.length);
      const recentPitch = (recentZoneRight - recentZoneLeft) / recentCount;
      const recentBarW = Math.min(82, Math.max(26, Math.floor(recentPitch * 0.64)));

      let surgeBoundaryX = null;
      let peakBarLeftX = null;
      let peakBarTopY = null;

      recentYears.forEach((entry, idx) => {
        const cx = recentZoneLeft + recentPitch * (idx + 0.5);
        const rawH = (entry.count / yCeiling) * plotHeight;
        const h = entry.count > 0 ? Math.max(2, rawH) : 0;
        const y = plotBottom - h;
        const isSurge = entry.year >= metrics.surgeStartYear && entry.year <= maxYear;
        const isPeak = entry.year === maxYear;

        if (entry.year === metrics.surgeStartYear) {
          surgeBoundaryX = cx - recentPitch / 2;
        }
        if (entry.year === mpYear || (mpYear === null && isPeak)) {
          peakBarLeftX = cx - recentBarW / 2;
          peakBarTopY = y;
        }

        const preSurgeFills = [PALETTE.slateMid, PALETTE.slateMid, PALETTE.slateDark, PALETTE.slateDeep];
        const fill = isSurge
          ? PALETTE.accent
          : preSurgeFills[Math.min(idx, preSurgeFills.length - 1)];

        if (h > 0) {
          barsGroup.appendChild(
            svgEl('rect', {
              x: (cx - recentBarW / 2).toFixed(1),
              y: y.toFixed(1),
              width: recentBarW,
              height: h.toFixed(1),
              fill,
              'data-year': entry.year,
              'data-count': entry.count,
            }),
          );
        }

        const valAttrs = {
          x: cx.toFixed(1),
          y: Math.max(16, y - 8).toFixed(1),
        };
        if (isPeak) {
          valAttrs.fill = PALETTE.accent;
          valAttrs['font-size'] = 15;
          valAttrs['font-weight'] = 800;
        } else if (isSurge) {
          valAttrs.fill = PALETTE.accent;
          valAttrs['font-size'] = 13.5;
          valAttrs['font-weight'] = 700;
        }
        valuesGroup.appendChild(svgEl('text', valAttrs, fmtInt(entry.count)));

        const xAttrs = { x: cx.toFixed(1), y: 252 };
        if (isSurge) {
          xAttrs.fill = PALETTE.accent;
          xAttrs['font-weight'] = 700;
        }
        xAxisGroup.appendChild(svgEl('text', xAttrs, String(entry.year)));
      });

      // Surge callout + Mustache Protocol annotation
      const annotGroup = svgEl('g');
      if (surgeBoundaryX !== null) {
        annotGroup.append(
          svgEl('line', {
            x1: surgeBoundaryX.toFixed(1),
            y1: 34,
            x2: surgeBoundaryX.toFixed(1),
            y2: plotBottom,
            stroke: PALETTE.accent,
            'stroke-opacity': '0.35',
            'stroke-dasharray': '3 3',
          }),
          svgEl(
            'text',
            {
              x: (surgeBoundaryX - 12).toFixed(1),
              y: 114,
              fill: PALETTE.accent,
              'font-family': SANS_FONT,
              'font-size': 13.5,
              'font-weight': 700,
              'text-anchor': 'end',
            },
            `${fmtInt(metrics.surgeCount)} in ${surgeRangeLabel}`,
          ),
          svgEl(
            'text',
            {
              x: (surgeBoundaryX - 12).toFixed(1),
              y: 131,
              fill: PALETTE.inkSoft,
              'font-family': SANS_FONT,
              'font-size': 11.5,
              'text-anchor': 'end',
            },
            `${metrics.surgeSharePct}% of ${fmtInt(metrics.datedCount)} dated titles`,
          ),
          svgEl('path', {
            d: `M${(surgeBoundaryX - 6).toFixed(1)} 118 L${(surgeBoundaryX + 10).toFixed(1)} 118`,
            fill: 'none',
            stroke: PALETTE.accent,
            'stroke-width': 1.25,
          }),
        );
      }

      if (peakBarLeftX !== null && peakBarTopY !== null) {
        const annotY = Math.min(plotBottom - 70, Math.max(66, peakBarTopY + 32));
        annotGroup.append(
          svgEl(
            'text',
            {
              x: (peakBarLeftX - 18).toFixed(1),
              y: (annotY - 4).toFixed(1),
              fill: PALETTE.ink,
              'font-family': SANS_FONT,
              'font-size': 12,
              'font-weight': 700,
              'text-anchor': 'end',
            },
            mpTitle,
          ),
          svgEl(
            'text',
            {
              x: (peakBarLeftX - 18).toFixed(1),
              y: (annotY + 12).toFixed(1),
              fill: PALETTE.inkMuted,
              'font-family': SANS_FONT,
              'font-size': 11,
              'text-anchor': 'end',
            },
            mpShortDate,
          ),
          svgEl('path', {
            d: `M${(peakBarLeftX - 13).toFixed(1)} ${(annotY + 1).toFixed(1)} L${(peakBarLeftX - 2).toFixed(1)} ${(annotY + 1).toFixed(1)}`,
            fill: 'none',
            stroke: PALETTE.ink,
            'stroke-width': 1.25,
          }),
          svgEl('circle', {
            cx: peakBarLeftX.toFixed(1),
            cy: (annotY + 1).toFixed(1),
            r: 3,
            fill: PALETTE.ink,
          }),
        );
      }

      nodes.push(barsGroup, valuesGroup, annotGroup, xAxisGroup);
      svg.setAttribute('viewBox', `0 0 ${viewWidth} ${viewHeight}`);
      svg.replaceChildren(...nodes);
    }

    // 2. Mobile compact vertical column SVG (few ticks, zero 15-row horizontal track bloat)
    const mSvg = document.getElementById('chart-years-mobile-svg');
    if (mSvg) {
      const mW = 360;
      const mH = 220;
      const mLeft = 30;
      const mRight = 350;
      const mTop = 24;
      const mBottom = 186;
      const mPlotH = mBottom - mTop;
      const mYFor = (val) => mBottom - (val / yCeiling) * mPlotH;

      const mBaseRight = baselineYears.length > 0 ? 104 : mLeft;
      const mRecentLeft = baselineYears.length > 0 ? 112 : mLeft + 6;
      const mNodes = [];

      mNodes.push(
        svgEl('title', { id: 'chart-years-mobile-title' }, `Dated Protocol releases by year, ${minYear} to ${maxYear}`),
        svgEl(
          'desc',
          { id: 'chart-years-mobile-desc' },
          `Compact vertical column chart of ${fmtInt(metrics.datedCount)} dated Protocol games, peaking at ${surgeSummaryParts.join(' and ')}.`,
        ),
      );

      if (baselineYears.length > 0) {
        mNodes.push(
          svgEl('rect', {
            x: mLeft,
            y: mTop,
            width: mBaseRight - mLeft,
            height: mPlotH,
            fill: PALETTE.surfaceSubtle,
          }),
        );
      }

      const mGrid = svgEl('g', { stroke: PALETTE.grid, 'stroke-width': 1 });
      const mYAxis = svgEl('g', {
        fill: PALETTE.inkMuted,
        'font-family': SANS_FONT,
        'font-size': 10,
        'text-anchor': 'end',
      });
      const mobileStep = tickStep * 2;
      for (let t = 0; t <= yCeiling; t += mobileStep) {
        const y = mYFor(t);
        if (y < mTop - 2) break;
        mGrid.appendChild(
          svgEl('line', {
            x1: mLeft,
            y1: y.toFixed(1),
            x2: mRight,
            y2: y.toFixed(1),
            ...(t === 0 ? { stroke: PALETTE.ink, 'stroke-width': 1.25 } : {}),
          }),
        );
        mYAxis.appendChild(svgEl('text', { x: mLeft - 5, y: (y + 3.5).toFixed(1) }, fmtInt(t)));
      }
      mNodes.push(mGrid, mYAxis);

      const mBars = svgEl('g');
      const mVals = svgEl('g', {
        fill: PALETTE.inkSoft,
        'font-family': SANS_FONT,
        'font-size': 11,
        'font-weight': 700,
        'text-anchor': 'middle',
      });
      const mXAxis = svgEl('g', {
        fill: PALETTE.inkMuted,
        'font-family': SANS_FONT,
        'font-size': 10.5,
        'text-anchor': 'middle',
      });

      if (baselineYears.length > 0) {
        const bPitch = (mBaseRight - mLeft - 6) / baselineYears.length;
        const bW = Math.max(3, Math.floor(bPitch * 0.65));
        baselineYears.forEach((entry, idx) => {
          const cx = mLeft + 3 + bPitch * (idx + 0.5);
          if (entry.count > 0) {
            const h = Math.max(1.5, (entry.count / yCeiling) * mPlotH);
            mBars.appendChild(
              svgEl('rect', {
                x: (cx - bW / 2).toFixed(1),
                y: (mBottom - h).toFixed(1),
                width: bW,
                height: h.toFixed(1),
                fill: PALETTE.slateLight,
              }),
            );
          }
          if (idx === 0) {
            mXAxis.appendChild(svgEl('text', { x: Math.max(mLeft + 10, cx).toFixed(1), y: 205 }, String(entry.year)));
          } else if (idx === baselineYears.length - 1) {
            mXAxis.appendChild(svgEl('text', { x: cx.toFixed(1), y: 205 }, `\u2019${String(entry.year).slice(-2)}`));
          }
        });
      }

      const rPitch = (mRight - mRecentLeft) / Math.max(1, recentYears.length);
      const rW = Math.min(30, Math.max(14, Math.floor(rPitch * 0.72)));
      let mPeakLeftX = null;
      let mPeakTopY = null;

      recentYears.forEach((entry, idx) => {
        const cx = mRecentLeft + rPitch * (idx + 0.5);
        const h = entry.count > 0 ? Math.max(2, (entry.count / yCeiling) * mPlotH) : 0;
        const y = mBottom - h;
        const isSurge = entry.year >= metrics.surgeStartYear && entry.year <= maxYear;
        const isPeak = entry.year === maxYear;

        if (entry.year === mpYear || (mpYear === null && isPeak)) {
          mPeakLeftX = cx - rW / 2;
          mPeakTopY = y;
        }

        const fill = isSurge ? PALETTE.accent : (idx >= recentYears.length - 3 ? PALETTE.slateDeep : PALETTE.slateMid);
        if (h > 0) {
          mBars.appendChild(
            svgEl('rect', {
              x: (cx - rW / 2).toFixed(1),
              y: y.toFixed(1),
              width: rW,
              height: h.toFixed(1),
              fill,
            }),
          );
        }

        if (isSurge || entry.year === metrics.surgeStartYear - 1) {
          const vAttrs = { x: cx.toFixed(1), y: Math.max(14, y - 6).toFixed(1) };
          if (isPeak) {
            vAttrs.fill = PALETTE.accent;
            vAttrs['font-size'] = 12.5;
          } else if (isSurge) {
            vAttrs.fill = PALETTE.accent;
          }
          mVals.appendChild(svgEl('text', vAttrs, fmtInt(entry.count)));
        }

        if (isSurge) {
          mXAxis.appendChild(
            svgEl(
              'text',
              { x: cx.toFixed(1), y: 205, fill: PALETTE.accent, 'font-weight': 700 },
              `\u2019${String(entry.year).slice(-2)}`,
            ),
          );
        }
      });

      if (mPeakLeftX !== null && mPeakTopY !== null) {
        const annotY = Math.min(mBottom - 62, Math.max(60, mPeakTopY + 34));
        mNodes.push(
          svgEl(
            'text',
            {
              x: (mPeakLeftX - 12).toFixed(1),
              y: (annotY - 3).toFixed(1),
              fill: PALETTE.ink,
              'font-family': SANS_FONT,
              'font-size': 10.5,
              'font-weight': 700,
              'text-anchor': 'end',
            },
            mpTitle,
          ),
          svgEl(
            'text',
            {
              x: (mPeakLeftX - 12).toFixed(1),
              y: (annotY + 10).toFixed(1),
              fill: PALETTE.inkMuted,
              'font-family': SANS_FONT,
              'font-size': 9.5,
              'text-anchor': 'end',
            },
            mpShortDate,
          ),
          svgEl('path', {
            d: `M${(mPeakLeftX - 9).toFixed(1)} ${(annotY + 1).toFixed(1)} L${(mPeakLeftX - 1).toFixed(1)} ${(annotY + 1).toFixed(1)}`,
            fill: 'none',
            stroke: PALETTE.ink,
            'stroke-width': 1.2,
          }),
        );
      }

      mNodes.push(mBars, mVals, mXAxis);
      mSvg.setAttribute('viewBox', `0 0 ${mW} ${mH}`);
      mSvg.replaceChildren(...mNodes);
    }

    // 3. Screen-reader companion table
    setText('years-table-caption', `Dated Protocol game releases by year (${fmtInt(metrics.datedCount)} titles)`);
    const tbody = document.getElementById('years-table-body');
    if (tbody) {
      const trNodes = metrics.yearEntries.map((entry) => {
        const tr = document.createElement('tr');
        const thYear = el('th', '', String(entry.year));
        thYear.scope = 'row';
        tr.append(thYear, el('td', '', fmtInt(entry.count)));
        return tr;
      });
      tbody.replaceChildren(...trNodes);
    }
  }

  function renderLeadThesis(metrics, stats) {
    const thesisEl = document.getElementById('lead-thesis');
    if (!thesisEl || !metrics) return;

    const maxYear = metrics.yearEntries.length ? metrics.yearEntries.at(-1).year : metrics.censusYear;
    const surgeRange = metrics.surgeStartYear === maxYear
      ? String(maxYear)
      : `${metrics.surgeStartYear}\u2013${maxYear}`;

    const ai26 = stats && stats.ai_disclosure && stats.ai_disclosure.steam_2026
      ? stats.ai_disclosure.steam_2026
      : null;
    const s26Pct = ai26 ? resolvePercent(ai26) : 54.3;
    const s26Year = ai26 && ai26.year ? ai26.year : maxYear;

    const mp = stats && stats.mustache_protocol ? stats.mustache_protocol : null;
    const mpDate = mp && mp.live_date ? formatCalendarDate(mp.live_date) : 'November 11, 2026';
    const mpStar = mp && mp.star ? mp.star : 'Henry Cavill';
    const mpTitle = mp && mp.title ? mp.title : 'Mustache Protocol';

    thesisEl.replaceChildren(
      document.createTextNode(
        `In ${surgeRange}, releases titled \u201cProtocol\u201d surged to ${fmtInt(metrics.surgeCount)} dated games ` +
          `(${metrics.surgeSharePct}% of all dated titles), and ${fmtPct1(s26Pct)} of ${s26Year} Steam entries disclose AI use. ` +
          `On ${mpDate}, Google launched ${mpStar}\u2019s `,
      ),
      el('cite', '', mpTitle),
      document.createTextNode(' straight into the middle of that flood.'),
    );
  }

  function renderBaselineDelta(metrics, stats) {
    const baseCount = stats.baseline.count;
    const baseDate = stats.baseline.date;
    const censusDate = metrics.censusDateIso || stats.census_date;
    const delta = metrics.total - baseCount;
    const days = diffCalendarDays(baseDate, censusDate);
    const sign = delta >= 0 ? '+' : '';
    const baseDateText = formatCalendarDate(baseDate);
    const baseDateShort = baseDateText.replace(/,\s*\d{4}$/, '');

    const datedFmt = fmtInt(metrics.datedCount);
    const undatedFmt = fmtInt(metrics.undatedCount);
    const upcomingFmt = fmtInt(metrics.upcomingCount);

    if (days !== null && days > 0) {
      setText(
        'deck-accounting',
        `${datedFmt} dated, ${undatedFmt} undated, and ${upcomingFmt} upcoming titles across five storefronts ` +
          `(${sign}${fmtInt(delta)} in ${fmtInt(days)} days from the ${fmtInt(baseCount)} ${baseDateShort} baseline).`,
      );
      const dirWord = delta >= 0 ? 'Up' : 'Down';
      setText(
        'timeline-delta-note',
        `${dirWord} ${sign}${fmtInt(delta)} in ${fmtInt(days)} days from the ${fmtInt(baseCount)} baseline on ${baseDateText}.`,
      );
      const perDay = Math.round(Math.abs(delta) / days);
      if (perDay > 0) {
        setText('timeline-bow-phrase', `Roughly ${fmtSmallWord(perDay)} a day, and counting.`);
      }
    } else {
      setText(
        'deck-accounting',
        `${datedFmt} dated, ${undatedFmt} undated, and ${upcomingFmt} upcoming titles across five storefronts ` +
          `(baseline ${fmtInt(baseCount)} on ${baseDateText}).`,
      );
      setText('timeline-delta-note', `Baseline ${fmtInt(baseCount)} on ${baseDateText}.`);
    }

    setText('footer-date-range', formatCalendarRange(baseDate, censusDate));
  }

  function renderCensusSections(metrics, stats) {
    const totalFmt = fmtInt(metrics.total);
    const datedFmt = fmtInt(metrics.datedCount);
    const undatedFmt = fmtInt(metrics.undatedCount);
    const upcomingFmt = fmtInt(metrics.upcomingCount);
    const surgeFmt = fmtInt(metrics.surgeCount);
    const minYear = metrics.yearEntries.length ? metrics.yearEntries[0].year : metrics.censusYear;
    const maxYear = metrics.yearEntries.length ? metrics.yearEntries.at(-1).year : metrics.censusYear;
    const surgeRange = metrics.surgeStartYear === maxYear
      ? String(maxYear)
      : `${metrics.surgeStartYear}\u2013${maxYear}`;

    document.title = `The Protocol Census: ${totalFmt} Games Named "Protocol"`;

    if (metrics.censusDateIso) {
      setText('census-eyebrow-date', `Verified census \u00b7 ${formatCalendarDate(metrics.censusDateIso)}`);
    }

    setText('hero-h1-count', totalFmt);
    setText('explorer-total', totalFmt);
    setText('dossier-total', totalFmt);
    setText('dossier-csv-total', totalFmt);

    setText(
      'deck-accounting',
      `${datedFmt} dated, ${undatedFmt} undated, and ${upcomingFmt} upcoming titles across five storefronts.`,
    );

    renderLeadThesis(metrics, stats);

    // Inline platform presence strip (replaces standalone Platform Presences chart)
    const platSummary = metrics.featuredPlatforms
      .map((p) => `${p.label} ${fmtInt(p.count)}`)
      .join(' \u00b7 ');
    setText('platforms-inline-values', `${platSummary}.`);

    // Timeline header & chart
    const surgeHeadlineParts = metrics.surgeEntries.map(
      (entry) => `${fmtInt(entry.count)} in ${entry.year}`,
    );
    if (surgeHeadlineParts.length > 0) {
      setText('timeline-heading', `Releases by year: ${surgeHeadlineParts.join(', ')}`);
    }
    setText(
      'timeline-scope',
      `${datedFmt} dated releases \u00b7 ${minYear}\u2013${maxYear} (${undatedFmt} undated, ${upcomingFmt} upcoming excluded)`,
    );
    renderYearChart(metrics, stats);

    // Partner scope + Shadow Protocol exact-title list & bow count
    setText('partner-eyebrow', `Of ${surgeFmt} dated ${surgeRange} titles`);
    const shadowWord = fmtSmallWord(metrics.shadowProtocolCount, true);
    setText('shadow-heading-count', shadowWord);
    setText('shadow-protocol-count', shadowWord);

    const shadowBody = document.getElementById('shadow-table-body');
    if (shadowBody) {
      const trs = metrics.shadowProtocolGames.map((game) => {
        const tr = document.createElement('tr');
        const th = el('th', '', game.title);
        th.scope = 'row';
        tr.append(
          th,
          el('td', '', game.platforms),
          el('td', 'num', game.year !== null ? String(game.year) : 'Undated'),
        );
        return tr;
      });
      if (trs.length > 0) {
        shadowBody.replaceChildren(...trs);
      } else {
        const tr = document.createElement('tr');
        const td = el('td', '', 'No exact-title Shadow Protocol entries found.');
        td.colSpan = 3;
        tr.appendChild(td);
        shadowBody.replaceChildren(tr);
      }
    }

    if (stats && stats.baseline && Number.isFinite(stats.baseline.count)) {
      renderBaselineDelta(metrics, stats);
    }

    initExplorer(metrics);
  }

  function resolvePercent(entry) {
    if (Number.isFinite(entry.percent)) return entry.percent;
    if (Number.isFinite(entry.disclosed) && Number.isFinite(entry.total) && entry.total > 0) {
      return Number(((entry.disclosed / entry.total) * 100).toFixed(1));
    }
    return null;
  }

  function renderAiChart(ai) {
    const svg = document.getElementById('chart-ai-svg');
    if (!svg) return;

    const s26Pct = resolvePercent(ai.steam_2026);
    const sAllPct = resolvePercent(ai.steam_all);
    const iAllPct = resolvePercent(ai.itch_all);
    if (s26Pct === null || sAllPct === null || iAllPct === null) return;

    const cohortYear = ai.steam_2026.year;
    const multMin = ai.steam_2026.benchmark_multiplier_min;
    const multMax = ai.steam_2026.benchmark_multiplier_max;

    const maxVal = Math.max(s26Pct, sAllPct, iAllPct);
    const axisMax = maxVal > 72 ? 100 : 80;
    const xLeft = 188;
    const xRight = 548;
    const plotW = xRight - xLeft;
    const xFor = (pct) => xLeft + (Math.min(axisMax, Math.max(0, pct)) / axisMax) * plotW;

    const hasBand = Number.isFinite(multMin) && Number.isFinite(multMax) && multMin > 0 && multMax >= multMin;
    const bandLowPct = hasBand ? s26Pct / multMax : null;
    const bandHighPct = hasBand ? s26Pct / multMin : null;

    const nodes = [];
    nodes.push(
      svgEl('title', { id: 'chart-ai-title' }, `AI disclosure rates for Protocol games against wider ${cohortYear} Steam benchmarks`),
      svgEl(
        'desc',
        { id: 'chart-ai-desc' },
        `Horizontal chart comparing Protocol AI disclosure rates against the wider ${cohortYear} Steam benchmark band. ` +
          `${cohortYear} Steam Protocol games disclose at ${fmtPct1(s26Pct)} (${fmtInt(ai.steam_2026.disclosed)} of ${fmtInt(ai.steam_2026.total)}), ` +
          `running ${multMin} to ${multMax} times above wider ${cohortYear} Steam benchmarks. ` +
          `All Steam Protocol games disclose at ${fmtPct1(sAllPct)} (${fmtInt(ai.steam_all.disclosed)} of ${fmtInt(ai.steam_all.total)}), ` +
          `and itch.io Protocol games disclose at ${fmtPct1(iAllPct)} (${fmtInt(ai.itch_all.disclosed)} of ${fmtInt(ai.itch_all.total)}).`,
      ),
    );

    const topY = 34;
    const bottomY = 182;

    // Shaded benchmark band
    if (hasBand) {
      const bx1 = xFor(bandLowPct);
      const bx2 = xFor(bandHighPct);
      const bMid = (bx1 + bx2) / 2;
      nodes.push(
        svgEl('rect', {
          x: bx1.toFixed(1),
          y: topY,
          width: Math.max(2, bx2 - bx1).toFixed(1),
          height: bottomY - topY,
          fill: PALETTE.accentTint,
        }),
        svgEl('line', {
          x1: bx1.toFixed(1),
          y1: topY,
          x2: bx1.toFixed(1),
          y2: bottomY,
          stroke: PALETTE.accent,
          'stroke-opacity': '0.45',
          'stroke-dasharray': '3 2',
        }),
        svgEl('line', {
          x1: bx2.toFixed(1),
          y1: topY,
          x2: bx2.toFixed(1),
          y2: bottomY,
          stroke: PALETTE.accent,
          'stroke-opacity': '0.45',
          'stroke-dasharray': '3 2',
        }),
        svgEl(
          'text',
          {
            x: bMid.toFixed(1),
            y: 17,
            fill: PALETTE.accent,
            'font-family': SANS_FONT,
            'font-size': 10.5,
            'font-weight': 700,
            'text-anchor': 'middle',
          },
          `Wider ${cohortYear} Steam`,
        ),
        svgEl(
          'text',
          {
            x: bMid.toFixed(1),
            y: 29,
            fill: PALETTE.accent,
            'font-family': SANS_FONT,
            'font-size': 10.5,
            'font-weight': 600,
            'text-anchor': 'middle',
          },
          'benchmark band',
        ),
      );
    }

    // Gridlines & x-axis ticks
    const gridG = svgEl('g', { stroke: PALETTE.grid, 'stroke-width': 1 });
    const axisG = svgEl('g', {
      fill: PALETTE.inkMuted,
      'font-family': SANS_FONT,
      'font-size': 11,
      'text-anchor': 'middle',
    });
    const tickStep = axisMax === 100 ? 25 : 20;
    for (let t = 0; t <= axisMax; t += tickStep) {
      const tx = xFor(t);
      gridG.appendChild(
        svgEl('line', {
          x1: tx.toFixed(1),
          y1: topY,
          x2: tx.toFixed(1),
          y2: bottomY,
          ...(t === 0 ? { stroke: PALETTE.ink, 'stroke-width': 1.25 } : {}),
        }),
      );
      axisG.appendChild(svgEl('text', { x: tx.toFixed(1), y: 202 }, `${t}%`));
    }
    nodes.push(gridG);

    // Multiplier gap connector between benchmark band upper edge and 2026 bar tip
    if (hasBand) {
      const bx2 = xFor(bandHighPct);
      const tipX = xFor(s26Pct);
      if (tipX - bx2 > 14) {
        nodes.push(
          svgEl('path', {
            d: `M${bx2.toFixed(1)} 52 L${tipX.toFixed(1)} 52`,
            fill: 'none',
            stroke: PALETTE.accent,
            'stroke-width': 1.4,
          }),
          svgEl(
            'text',
            {
              x: ((bx2 + tipX) / 2).toFixed(1),
              y: 46,
              fill: PALETTE.accent,
              'font-family': SANS_FONT,
              'font-size': 11,
              'font-weight': 700,
              'text-anchor': 'middle',
            },
            `${multMin}\u00d7\u2013${multMax}\u00d7`,
          ),
        );
      }
    }

    const rows = [
      {
        label: `${cohortYear} Steam Protocol`,
        sub: `${fmtInt(ai.steam_2026.disclosed)} of ${fmtInt(ai.steam_2026.total)} titles`,
        pct: s26Pct,
        y: 62,
        h: 18,
        fill: PALETTE.accent,
        valFill: PALETTE.accent,
        labelWeight: 700,
        valSize: 13.5,
        valWeight: 800,
      },
      {
        label: 'All Steam Protocol',
        sub: `${fmtInt(ai.steam_all.disclosed)} of ${fmtInt(ai.steam_all.total)} titles`,
        pct: sAllPct,
        y: 110,
        h: 16,
        fill: PALETTE.slateInk,
        valFill: PALETTE.ink,
        labelWeight: 600,
        valSize: 12.5,
        valWeight: 700,
      },
      {
        label: 'itch.io Protocol',
        sub: `${fmtInt(ai.itch_all.disclosed)} of ${fmtInt(ai.itch_all.total)} pages`,
        pct: iAllPct,
        y: 156,
        h: 16,
        fill: PALETTE.slateMid,
        valFill: PALETTE.inkSoft,
        labelWeight: 600,
        valSize: 12.5,
        valWeight: 700,
      },
    ];

    for (const row of rows) {
      const barW = Math.max(2, xFor(row.pct) - xLeft);
      nodes.push(
        svgEl(
          'text',
          {
            x: xLeft - 10,
            y: row.y + 8,
            fill: PALETTE.ink,
            'font-family': SANS_FONT,
            'font-size': row.labelWeight === 700 ? 12.5 : 12,
            'font-weight': row.labelWeight,
            'text-anchor': 'end',
          },
          row.label,
        ),
        svgEl(
          'text',
          {
            x: xLeft - 10,
            y: row.y + 23,
            fill: PALETTE.inkMuted,
            'font-family': SANS_FONT,
            'font-size': 11,
            'text-anchor': 'end',
          },
          row.sub,
        ),
        svgEl('rect', {
          x: xLeft,
          y: row.y,
          width: barW.toFixed(1),
          height: row.h,
          fill: row.fill,
        }),
        svgEl(
          'text',
          {
            x: (xLeft + barW + 8).toFixed(1),
            y: row.y + row.h - 4,
            fill: row.valFill,
            'font-family': SANS_FONT,
            'font-size': row.valSize,
            'font-weight': row.valWeight,
          },
          fmtPct1(row.pct),
        ),
      );
    }

    nodes.push(axisG);
    svg.setAttribute('viewBox', '0 0 600 218');
    svg.replaceChildren(...nodes);

    // Compact stacked-label mobile SVG (360px wide -> full-size legible typography at 390px)
    const mSvg = document.getElementById('chart-ai-mobile-svg');
    if (mSvg) {
      const mLeft = 6;
      const mRight = 346;
      const mPlotW = mRight - mLeft;
      const mXFor = (pct) => mLeft + (Math.min(axisMax, Math.max(0, pct)) / axisMax) * mPlotW;
      const mTop = 34;
      const mBottom = 224;

      const mNodes = [
        svgEl('title', { id: 'chart-ai-mobile-title' }, `AI disclosure rates against wider ${cohortYear} Steam benchmark`),
        svgEl(
          'desc',
          { id: 'chart-ai-mobile-desc' },
          `${cohortYear} Steam Protocol: ${fmtPct1(s26Pct)} (${fmtInt(ai.steam_2026.disclosed)} of ${fmtInt(ai.steam_2026.total)}), ` +
            `${multMin} to ${multMax} times wider ${cohortYear} Steam benchmarks. All Steam Protocol: ${fmtPct1(sAllPct)}. itch.io Protocol: ${fmtPct1(iAllPct)}.`,
        ),
      ];

      if (hasBand) {
        const bx1 = mXFor(bandLowPct);
        const bx2 = mXFor(bandHighPct);
        const bMid = (bx1 + bx2) / 2;
        mNodes.push(
          svgEl('rect', {
            x: bx1.toFixed(1),
            y: mTop,
            width: Math.max(2, bx2 - bx1).toFixed(1),
            height: mBottom - mTop,
            fill: PALETTE.accentTint,
          }),
          svgEl('line', {
            x1: bx1.toFixed(1),
            y1: mTop,
            x2: bx1.toFixed(1),
            y2: mBottom,
            stroke: PALETTE.accent,
            'stroke-opacity': '0.45',
            'stroke-dasharray': '3 2',
          }),
          svgEl('line', {
            x1: bx2.toFixed(1),
            y1: mTop,
            x2: bx2.toFixed(1),
            y2: mBottom,
            stroke: PALETTE.accent,
            'stroke-opacity': '0.45',
            'stroke-dasharray': '3 2',
          }),
          svgEl(
            'text',
            {
              x: bMid.toFixed(1),
              y: 15,
              fill: PALETTE.accent,
              'font-family': SANS_FONT,
              'font-size': 11,
              'font-weight': 700,
              'text-anchor': 'middle',
            },
            `Wider ${cohortYear} Steam`,
          ),
          svgEl(
            'text',
            {
              x: bMid.toFixed(1),
              y: 28,
              fill: PALETTE.accent,
              'font-family': SANS_FONT,
              'font-size': 11,
              'font-weight': 600,
              'text-anchor': 'middle',
            },
            'benchmark band',
          ),
        );
      }

      const mGrid = svgEl('g', { stroke: PALETTE.grid, 'stroke-width': 1 });
      const mAxis = svgEl('g', {
        fill: PALETTE.inkMuted,
        'font-family': SANS_FONT,
        'font-size': 11,
        'text-anchor': 'middle',
      });
      for (let t = 0; t <= axisMax; t += tickStep) {
        const tx = mXFor(t);
        mGrid.appendChild(
          svgEl('line', {
            x1: tx.toFixed(1),
            y1: mTop,
            x2: tx.toFixed(1),
            y2: mBottom,
            ...(t === 0 ? { stroke: PALETTE.ink, 'stroke-width': 1.25 } : {}),
          }),
        );
        const labelX = t === 0 ? tx + 6 : (t === axisMax ? tx - 6 : tx);
        mAxis.appendChild(svgEl('text', { x: labelX.toFixed(1), y: 242 }, `${t}%`));
      }
      mNodes.push(mGrid);

      const mRows = [
        {
          label: `${cohortYear} Steam Protocol (${fmtInt(ai.steam_2026.disclosed)} of ${fmtInt(ai.steam_2026.total)})`,
          pct: s26Pct,
          labelY: 56,
          barY: 64,
          barH: 16,
          fill: PALETTE.accent,
          valFill: PALETTE.accent,
          weight: 700,
          valWeight: 800,
          valSize: 13.5,
          isLead: true,
        },
        {
          label: `All Steam Protocol (${fmtInt(ai.steam_all.disclosed)} of ${fmtInt(ai.steam_all.total)})`,
          pct: sAllPct,
          labelY: 124,
          barY: 132,
          barH: 15,
          fill: PALETTE.slateInk,
          valFill: PALETTE.ink,
          weight: 600,
          valWeight: 700,
          valSize: 12.5,
          isLead: false,
        },
        {
          label: `itch.io Protocol (${fmtInt(ai.itch_all.disclosed)} of ${fmtInt(ai.itch_all.total)})`,
          pct: iAllPct,
          labelY: 178,
          barY: 186,
          barH: 15,
          fill: PALETTE.slateMid,
          valFill: PALETTE.inkSoft,
          weight: 600,
          valWeight: 700,
          valSize: 12.5,
          isLead: false,
        },
      ];

      for (const row of mRows) {
        const barW = Math.max(2, mXFor(row.pct) - mLeft);
        mNodes.push(
          svgEl(
            'text',
            {
              x: mLeft + 6,
              y: row.labelY,
              fill: PALETTE.ink,
              'font-family': SANS_FONT,
              'font-size': row.isLead ? 12.5 : 12,
              'font-weight': row.weight,
            },
            row.label,
          ),
          svgEl('rect', {
            x: mLeft,
            y: row.barY,
            width: barW.toFixed(1),
            height: row.barH,
            fill: row.fill,
          }),
          svgEl(
            'text',
            {
              x: Math.min(314, mLeft + barW + 7).toFixed(1),
              y: row.barY + row.barH - 3,
              fill: row.valFill,
              'font-family': SANS_FONT,
              'font-size': row.valSize,
              'font-weight': row.valWeight,
            },
            fmtPct1(row.pct),
          ),
        );
        if (row.isLead && hasBand) {
          mNodes.push(
            svgEl(
              'text',
              {
                x: Math.min(344, mLeft + barW).toFixed(1),
                y: row.barY + row.barH + 16,
                fill: PALETTE.accent,
                'font-family': SANS_FONT,
                'font-size': 11,
                'font-weight': 700,
                'text-anchor': 'end',
              },
              `${multMin}\u00d7\u2013${multMax}\u00d7 above band`,
            ),
          );
        }
      }

      mNodes.push(mAxis);
      mSvg.setAttribute('viewBox', '0 0 360 250');
      mSvg.replaceChildren(...mNodes);
    }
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
            el('td', 'num is-strong', fmtInt(item.end)),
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
      const cohortYear = ai.steam_2026.year;
      const multMin = ai.steam_2026.benchmark_multiplier_min;
      const multMax = ai.steam_2026.benchmark_multiplier_max;

      if (s26Pct !== null) {
        setText('ai-heading', `${fmtPct1(s26Pct)} of ${cohortYear} Steam Protocol games disclose AI`);
        renderAiChart(ai);

        const benchEl = document.getElementById('ai-benchmark-note');
        if (benchEl) {
          benchEl.replaceChildren(
            document.createTextNode(`${cohortYear} Steam Protocol titles disclose AI use at `),
            el('strong', '', `${multMin}\u00d7 to ${multMax}\u00d7`),
            document.createTextNode(` wider ${cohortYear} Steam benchmarks, plotted as the shaded band on the axis.`),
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
      setText('star-eyebrow', `Cultural anchor \u00b7 ${liveDateText}`);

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
      setText('star-quote-attr', 'Mustache Protocol: the star of a trend nobody saw coming.');
    }

    if (censusMetrics) {
      renderLeadThesis(censusMetrics, stats);
      renderYearChart(censusMetrics, stats);
      if (stats.baseline && Number.isFinite(stats.baseline.count)) {
        renderBaselineDelta(censusMetrics, stats);
      }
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

    // 1:1 unit-grid SVG (40 squares per row -> 402 vs 28 vs 25 at true visual area scale)
    const svg = document.getElementById('chart-control-svg');
    if (svg) {
      const maxCount = Math.max(...items.map((i) => i.count), 1);
      const unitValue = maxCount > 1200 ? Math.ceil(maxCount / 800) : 1;
      const cols = 40;
      const cell = 9;
      const gap = 3;
      const pitch = cell + gap;
      const viewW = cols * pitch;

      const nodes = [];
      nodes.push(
        svgEl(
          'title',
          { id: 'chart-control-title' },
          `Steam titles matching ${items.map((i) => `${i.word} (${fmtInt(i.count)})`).join(', ')} at 1:1 scale`,
        ),
        svgEl(
          'desc',
          { id: 'chart-control-desc' },
          `Proportional unit-grid comparison of Steam title counts: ${items.map((i) => `${fmtInt(i.count)} for ${i.word}`).join(', ')}.`,
        ),
      );

      let cursorY = 16;
      items.forEach((item, idx) => {
        const isLead = idx === 0;
        const unitCount = Math.max(1, Math.round(item.count / unitValue));
        const rowCount = Math.ceil(unitCount / cols);

        nodes.push(
          svgEl(
            'text',
            {
              x: 0,
              y: cursorY,
              fill: isLead ? PALETTE.ink : PALETTE.inkSoft,
              'font-family': SANS_FONT,
              'font-size': 13,
              'font-weight': isLead ? 700 : 600,
            },
            `\u201c${item.word}\u201d`,
          ),
          svgEl(
            'text',
            {
              x: viewW,
              y: cursorY,
              fill: isLead ? PALETTE.accent : PALETTE.inkSoft,
              'font-family': SANS_FONT,
              'font-size': isLead ? 14 : 13,
              'font-weight': isLead ? 800 : 700,
              'text-anchor': 'end',
            },
            `${fmtInt(item.count)}${isLead ? ' Steam titles' : ''}`,
          ),
        );

        const gridStartY = cursorY + 8;
        const group = svgEl('g', {
          fill: isLead ? PALETTE.accent : PALETTE.slateMid,
          'data-word': item.word,
          'data-count': item.count,
        });

        for (let u = 0; u < unitCount; u += 1) {
          const col = u % cols;
          const row = Math.floor(u / cols);
          group.appendChild(
            svgEl('rect', {
              x: col * pitch,
              y: gridStartY + row * pitch,
              width: cell,
              height: cell,
              rx: 1,
            }),
          );
        }
        nodes.push(group);

        cursorY = gridStartY + rowCount * pitch + 24;
      });

      const finalH = Math.max(120, cursorY - 6);
      svg.setAttribute('viewBox', `0 0 ${viewW} ${finalH}`);
      svg.replaceChildren(...nodes);
    }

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
              `${fmtInt(lead.count)} ${lead.word} titles against ${otherSummary}. Published in `,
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

    const tbody = document.getElementById('partner-table-body');
    if (tbody) {
      const trs = items.map((item) => {
        const isNew = item.before === 0;
        const tr = document.createElement('tr');
        if (isNew) tr.className = 'is-new-partner';
        const th = el('th', '', item.word);
        th.scope = 'row';
        tr.append(
          th,
          el('td', 'num', fmtInt(item.before)),
          el('td', isNew ? 'num is-accent' : 'num is-strong', fmtInt(item.recent)),
        );
        return tr;
      });
      tbody.replaceChildren(...trs);
    }

    const newWords = items.filter((item) => item.before === 0).map((item) => item.word);
    const legendEl = document.getElementById('partner-new-legend');
    if (legendEl) {
      const csvLink = el('a', '', 'partner-words.csv');
      csvLink.href = 'partner-words.csv';
      if (newWords.length > 0) {
        legendEl.replaceChildren(
          document.createTextNode(
            `Highlighted rows (${formatWordList(newWords)}) recorded zero appearances before 2025. Full counts in `,
          ),
          csvLink,
          document.createTextNode('.'),
        );
      } else {
        legendEl.replaceChildren(
          document.createTextNode('Full partner-word counts in '),
          csvLink,
          document.createTextNode('.'),
        );
      }
    }
  }

  function initExplorer(metrics) {
    const form = document.getElementById('explorer-form');
    const searchInput = document.getElementById('explorer-search');
    const storeSelect = document.getElementById('explorer-store');
    const yearSelect = document.getElementById('explorer-year');
    const resetBtn = document.getElementById('explorer-reset');
    const tbody = document.getElementById('explorer-body');
    const prevBtn = document.getElementById('explorer-prev');
    const nextBtn = document.getElementById('explorer-next');
    const pillButtons = [...document.querySelectorAll('.filter-pill[data-pill-query], .filter-pill[data-pill-year]')];

    if (!searchInput || !storeSelect || !yearSelect || !tbody) return;

    // Populate storefront select from live census.json
    const storeOpts = [el('option', '', 'All storefronts')];
    storeOpts[0].value = '';
    for (const p of metrics.allPlatforms) {
      const opt = el('option', '', `${p.name} (${fmtInt(p.count)})`);
      opt.value = p.name;
      storeOpts.push(opt);
    }
    storeSelect.replaceChildren(...storeOpts);

    // Populate release-year select from live census.json
    const yearOpts = [el('option', '', 'All years')];
    yearOpts[0].value = '';
    for (const entry of metrics.yearEntries.toReversed()) {
      const opt = el('option', '', `${entry.year} (${fmtInt(entry.count)})`);
      opt.value = String(entry.year);
      yearOpts.push(opt);
    }
    if (metrics.upcomingCount > 0) {
      const upOpt = el('option', '', `Upcoming (${metrics.censusYear + 1}+) (${fmtInt(metrics.upcomingCount)})`);
      upOpt.value = 'upcoming';
      yearOpts.push(upOpt);
    }
    if (metrics.undatedCount > 0) {
      const unOpt = el('option', '', `Undated (${fmtInt(metrics.undatedCount)})`);
      unOpt.value = 'undated';
      yearOpts.push(unOpt);
    }
    yearSelect.replaceChildren(...yearOpts);

    let currentPage = 1;

    function syncPills() {
      const q = searchInput.value.trim().toLowerCase();
      const st = storeSelect.value;
      const yr = yearSelect.value;

      for (const btn of pillButtons) {
        const pq = (btn.dataset.pillQuery || '').toLowerCase();
        const py = btn.dataset.pillYear || '';
        const isActive =
          (pq !== '' && q === pq && st === '' && yr === '') ||
          (py !== '' && yr === py && q === '' && st === '');
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      }

      if (resetBtn) {
        resetBtn.hidden = !(q !== '' || st !== '' || yr !== '');
      }
    }

    function renderExplorerPage() {
      const q = searchInput.value.trim().toLowerCase();
      const storeVal = storeSelect.value;
      const yearVal = yearSelect.value;

      const filtered = metrics.explorerGames.filter((g) => {
        if (q && !g.titleLower.includes(q) && !g.platforms.toLowerCase().includes(q)) {
          return false;
        }
        if (storeVal && !g.platformList.includes(storeVal)) {
          return false;
        }
        if (yearVal === 'upcoming') {
          if (!g.isUpcoming) return false;
        } else if (yearVal === 'undated') {
          if (!g.isUndated) return false;
        } else if (yearVal !== '') {
          if (String(g.year) !== yearVal) return false;
        }
        return true;
      });

      const totalFiltered = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalFiltered / EXPLORER_PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;

      const startIdx = (currentPage - 1) * EXPLORER_PAGE_SIZE;
      const pageItems = filtered.slice(startIdx, startIdx + EXPLORER_PAGE_SIZE);

      if (pageItems.length === 0) {
        const tr = document.createElement('tr');
        const td = el('td', 'explorer-empty', 'No titles match the current filter.');
        td.colSpan = 3;
        tr.appendChild(td);
        tbody.replaceChildren(tr);
        setText('explorer-status', `0 of ${fmtInt(metrics.total)} titles`);
      } else {
        const trs = pageItems.map((game) => {
          const tr = document.createElement('tr');
          const th = el('th', '', game.title);
          th.scope = 'row';
          tr.append(
            th,
            el('td', '', game.platforms),
            el('td', 'num', game.yearLabel),
          );
          return tr;
        });
        tbody.replaceChildren(...trs);
        const endIdx = startIdx + pageItems.length;
        setText(
          'explorer-status',
          `Showing ${fmtInt(startIdx + 1)}\u2013${fmtInt(endIdx)} of ${fmtInt(totalFiltered)} ${totalFiltered === 1 ? 'title' : 'titles'}`,
        );
      }

      if (prevBtn) prevBtn.disabled = currentPage <= 1;
      if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
      setText('explorer-page-info', `Page ${fmtInt(currentPage)} of ${fmtInt(totalPages)}`);
      syncPills();
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        currentPage = 1;
        renderExplorerPage();
      });
    }

    searchInput.addEventListener('input', () => {
      currentPage = 1;
      renderExplorerPage();
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        currentPage = 1;
        renderExplorerPage();
      }
    });

    storeSelect.addEventListener('change', () => {
      currentPage = 1;
      renderExplorerPage();
    });

    yearSelect.addEventListener('change', () => {
      currentPage = 1;
      renderExplorerPage();
    });

    for (const btn of pillButtons) {
      btn.addEventListener('click', () => {
        const alreadyActive = btn.getAttribute('aria-pressed') === 'true';
        searchInput.value = '';
        storeSelect.value = '';
        yearSelect.value = '';
        if (!alreadyActive) {
          if (btn.dataset.pillQuery) searchInput.value = btn.dataset.pillQuery;
          if (btn.dataset.pillYear) yearSelect.value = btn.dataset.pillYear;
        }
        currentPage = 1;
        renderExplorerPage();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        searchInput.value = '';
        storeSelect.value = '';
        yearSelect.value = '';
        currentPage = 1;
        renderExplorerPage();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage -= 1;
          renderExplorerPage();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage += 1;
        renderExplorerPage();
      });
    }

    renderExplorerPage();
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
