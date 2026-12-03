(function () {
  'use strict';

  const DATA_URL = 'data/ate.json';
  let dataPromise = null;

  function normalize(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[.,;:!?()[\]"«»]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function words(value) {
    return normalize(value).split(/[\s-]+/).filter((word) => word.length > 1);
  }

  function stem(word) {
    const result = word.replace(/(аеёиоуыэюяьй)+$/i, '');
    return result.length >= 4 ? result : word;
  }

  const LAT_TO_CYR = [
    ['shch', 'щ'], ['sch', 'щ'], ['zh', 'ж'], ['kh', 'х'], ['ts', 'ц'],
    ['ch', 'ч'], ['sh', 'ш'], ['yu', 'ю'], ['ya', 'я'], ['yo', 'ё'],
    ['ye', 'е'], ['iy', 'ий'], ['ay', 'ай'], ['ey', 'ей'], ['oy', 'ой'],
    ['uy', 'уй'], ['a', 'а'], ['b', 'б'], ['c', 'к'], ['d', 'д'], ['e', 'е'],
    ['f', 'ф'], ['g', 'г'], ['h', 'х'], ['i', 'и'], ['j', 'й'], ['k', 'к'],
    ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['q', 'к'],
    ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['v', 'в'], ['w', 'в'],
    ['x', 'кс'], ['y', 'й'], ['z', 'з']
  ];

  function transliterateToCyrillic(value) {
    const source = String(value || '').toLowerCase();
    let result = '';
    let index = 0;
    while (index < source.length) {
      const pair = LAT_TO_CYR.find((entry) => source.startsWith(entry[0], index));
      if (pair) {
        result += pair[1];
        index += pair[0].length;
      } else {
        result += source[index];
        index += 1;
      }
    }
    return result;
  }

  function editDistance(a, b) {
    const left = String(a || '');
    const right = String(b || '');
    if (!left.length) return right.length;
    if (!right.length) return left.length;
    const previous = [];
    for (let j = 0; j <= right.length; j += 1) previous[j] = j;
    for (let i = 1; i <= left.length; i += 1) {
      let diagonal = previous[0];
      previous[0] = i;
      for (let j = 1; j <= right.length; j += 1) {
        const above = previous[j];
        const cost = left[i - 1] === right[j - 1] ? 0 : 1;
        previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + cost);
        diagonal = above;
      }
    }
    return previous[right.length];
  }

  function containsWord(source, target) {
    if (!source || !target) return false;
    return (' ' + source + ' ').indexOf(' ' + target + ' ') !== -1;
  }

  function nameMatchScore(candidate, query) {
    const source = normalize(candidate);
    const target = normalize(query);
    if (!source || !target) return null;
    if (containsWord(source, target)) return 0;
    if (!/[a-z]/.test(target)) return null;
    const cyrillic = transliterateToCyrillic(target);
    if (cyrillic && containsWord(source, cyrillic)) return 0;
    const sourceName = source.split(/[,\s]+/).filter(Boolean)[0] || source;
    const targetName = cyrillic.split(/\s+/).filter(Boolean)[0] || cyrillic;
    if (sourceName.length < 3 || targetName.length < 3 ||
        Math.abs(sourceName.length - targetName.length) > 2) return null;
    const distance = editDistance(sourceName, targetName);
    return distance <= 2 ? distance : null;
  }

  function nameMatches(candidate, query) {
    return nameMatchScore(candidate, query) !== null;
  }

  function englishSnippet(value) {
    return String(value || '')
      .replace(/Снята с регистрации/gi, 'Removed from registration')
      .replace(/Снята с учёта/gi, 'Decommissioned')
      .replace(/Снят с учёта/gi, 'Decommissioned')
      .replace(/решением облисполкома/gi, 'by decision of the regional executive committee')
      .replace(/решением/gi, 'by decision')
      .replace(/облисполкома/gi, 'regional executive committee')
      .replace(/сельсовет/gi, 'selsoviet')
      .replace(/район/gi, 'district')
      .replace(/стр\./gi, 'p.')
      .replace(/№/g, 'No.');
  }

  const CYR_TO_LAT = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo',
    'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
    'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
    'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch',
    'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya'
  };

  function transliterateToLatin(value) {
    let result = '';
    for (const char of String(value || '')) {
      const lower = char.toLowerCase();
      const mapped = CYR_TO_LAT[lower];
      if (mapped === undefined) {
        result += char;
      } else if (char !== lower && mapped) {
        result += mapped[0].toUpperCase() + mapped.slice(1);
      } else {
        result += mapped;
      }
    }
    return result;
  }

  function toEnglish(value) {
    return transliterateToLatin(englishSnippet(value))
      .replace(/,\s*d\./gi, ' village')
      .replace(/,\s*s\./gi, ' selo')
      .replace(/,\s*pos\./gi, ' settlement')
      .replace(/,\s*rp\./gi, ' urban settlement')
      .replace(/,\s*kh\./gi, ' farm');
  }

  function load() {
    if (!dataPromise) {
      dataPromise = fetch(DATA_URL, { cache: 'no-cache' })
        .then((response) => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .catch((error) => {
          dataPromise = null;
          throw error;
        });
    }
    return dataPromise;
  }

  function findAll(data, name) {
    const query = normalize(name);
    const stems = words(name).map(stem).filter(Boolean);
    if (!query) return { exact: true, rows: [], paragraphs: [] };

    const rows = [];
    const paragraphs = [];
    let exact = true;

    const cyrillicQuery = /[a-z]/.test(query) ? transliterateToCyrillic(query) : '';
    const scoredRows = [];
    (data.tables || []).forEach((row) => {
      const score = nameMatchScore((row.cells || [])[0] || '', name);
      if (score !== null) scoredRows.push({ row: row, score: score });
    });
    if (scoredRows.length) {
      const best = Math.min.apply(null, scoredRows.map((item) => item.score));
      scoredRows.filter((item) => item.score === best).forEach((item) => rows.push(item.row));
    }
    (data.paragraphs || []).forEach((paragraph) => {
      const text = normalize(paragraph.text || '');
      if (containsWord(text, query) || (cyrillicQuery && containsWord(text, cyrillicQuery))) paragraphs.push(paragraph);
    });

    if (!rows.length && !paragraphs.length && stems.length) {
      exact = false;
      (data.tables || []).forEach((row) => {
        const text = normalize((row.cells || []).join(' '));
        if (stems.every((part) => text.includes(part))) rows.push(row);
      });
      (data.paragraphs || []).forEach((paragraph) => {
        const text = normalize((paragraph.section || '') + ' ' + (paragraph.text || ''));
        if (stems.every((part) => text.includes(part))) paragraphs.push(paragraph);
      });
    }

    return { exact: exact, rows: rows, paragraphs: paragraphs };
  }

  function pageOf(item) {
    return item.book_page || item.page || '';
  }

  function hasDate(text) {
    return /(\d{1,2}[.\s]\d{1,2}[.\s]\d{4})|(\d{4})/.test(text || '');
  }

  function buildSummary(name, data, lang) {
    const isEn = lang === 'en';
    const result = findAll(data, name);
    const rows = result.rows.slice(0, 3);
    // В локальной аварийной сводке не показываем длинные абзацы,
    // если уже есть точные строки справочника.
    const paragraphs = rows.length ? [] : result.paragraphs.slice(0, 1);
    const pages = new Set();
    const parts = [];

    if (!rows.length && !paragraphs.length) {
      return {
        summary: isEn
          ? 'No exact mentions of “' + name + '” were found in the administrative-territorial reference.'
          : 'В справочнике административно-территориального деления точных упоминаний «' + name + '» не найдено.',
        pages: [],
        found: false
      };
    }

    if (!result.exact) {
      parts.push(isEn
        ? 'No exact match; below are matches by the same root.'
        : 'Точного совпадения нет; ниже — совпадения по однокоренным словам.');
    }

    rows.forEach((row) => {
      const cells = (row.cells || []).map((cell) => String(cell || '').trim()).filter(Boolean);
      if (!cells.length) return;
      const page = pageOf(row);
      if (page) pages.add(page);
      const tail = cells.length > 1 ? cells.slice(1).join(' · ') : '';
      let line = cells[0] + (tail ? ' — ' + tail : '') + (page ? (isEn ? ' (p. ' : ' (стр. ') + page + ')' : '');
      if (isEn) line = toEnglish(line);
      parts.push('• ' + (line.length > 260 ? line.slice(0, 260).trim() + '…' : line));
    });

    paragraphs.forEach((paragraph) => {
      const page = pageOf(paragraph);
      if (page) pages.add(page);
      let text = String(paragraph.text || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      if (isEn) text = toEnglish(text);
      const short = text.length > 260 ? text.slice(0, 260).trim() + '…' : text;
      parts.push('• ' + short + (page ? (isEn ? ' (p. ' : ' (стр. ') + page + ')' : ''));
    });

    return {
      summary: parts.join('\n'),
      pages: Array.from(pages).sort((a, b) => a - b),
      found: true
    };
  }

  async function summarize(name, lang) {
    const data = await load();
    return buildSummary(name, data, lang === 'en' ? 'en' : 'ru');
  }

  function cleanLostName(value) {
    return String(value || '')
      .replace(/[,\s]+(д|с|п|х|м|пос|рп|ст-ца|хутор|колония)\.?\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isLostRow(row) {
    const text = normalize((row.section || '') + ' ' + (row.cells || []).join(' '));
    return /приложение\s*4/.test(text) ||
      /снят[аы]?\s+с\s+(учёта|регистрации)|исключ|упраздн|ликвидир/i.test(text);
  }

  async function findLost(name) {
    const data = await load();
    const query = normalize(name);
    if (!query) return { found: false, items: [] };
    const allRows = (data.tables || []).filter(isLostRow);
    const appendix4 = allRows.filter((row) => normalize(row.section || '').includes('приложение 4'));
    const pool = appendix4.length ? appendix4 : allRows;
    const scored = [];
    pool.forEach((row) => {
      const score = nameMatchScore((row.cells || [])[0] || '', name);
      if (score !== null) scored.push({ row: row, score: score });
    });
    let matches = [];
    if (scored.length) {
      const best = Math.min.apply(null, scored.map((item) => item.score));
      matches = scored.filter((item) => item.score === best).map((item) => item.row);
    }
    if (!matches.length) {
      const stems = words(name).map(stem).filter(Boolean);
      if (stems.length) {
        matches = pool.filter((row) => {
          const value = normalize((row.cells || [])[0] || '');
          return stems.every((part) => value.includes(part));
        });
      }
    }
    return {
      found: matches.length > 0,
      items: matches.slice(0, 4).map((row) => {
        const cells = (row.cells || []).map((cell) => String(cell || '').trim()).filter(Boolean);
        return {
          name: cleanLostName(cells[0] || ''),
          selsoviet: cells[1] || '',
          district: cells[2] || '',
          event: cells.slice(3).join(' · '),
          page: pageOf(row)
        };
      })
    };
  }

  window.NovgorodReference = {
    load: load,
    summarize: summarize,
    findLost: findLost,
    toEnglish: toEnglish
  };
})();
