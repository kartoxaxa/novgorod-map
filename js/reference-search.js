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

    (data.tables || []).forEach((row) => {
      const first = normalize((row.cells || [])[0] || '');
      if (first.includes(query)) rows.push(row);
    });
    (data.paragraphs || []).forEach((paragraph) => {
      const text = normalize(paragraph.text || '');
      if (text.includes(query)) paragraphs.push(paragraph);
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

  function buildSummary(name, data) {
    const result = findAll(data, name);
    const rows = result.rows.slice(0, 3);
    const paragraphs = result.paragraphs.slice(0, 2);
    const pages = new Set();
    const parts = [];

    if (!rows.length && !paragraphs.length) {
      return {
        summary: 'В справочнике административно-территориального деления точных упоминаний «' + name + '» не найдено.',
        pages: [],
        found: false
      };
    }

    if (!result.exact) {
      parts.push('Точного совпадения нет; ниже — совпадения по однокоренным словам.');
    }

    rows.forEach((row) => {
      const cells = (row.cells || []).map((cell) => String(cell || '').trim()).filter(Boolean);
      if (!cells.length) return;
      const page = pageOf(row);
      if (page) pages.add(page);
      const tail = cells.length > 1 ? cells.slice(1).join(' · ') : '';
      const line = cells[0] + (tail ? ' — ' + tail : '') + (page ? ' (стр. ' + page + ')' : '');
      parts.push('• ' + (line.length > 260 ? line.slice(0, 260).trim() + '…' : line));
    });

    paragraphs.forEach((paragraph) => {
      const page = pageOf(paragraph);
      if (page) pages.add(page);
      const text = String(paragraph.text || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      const short = text.length > 260 ? text.slice(0, 260).trim() + '…' : text;
      parts.push('• ' + short + (page ? ' (стр. ' + page + ')' : ''));
    });

    return {
      summary: parts.join('\n'),
      pages: Array.from(pages).sort((a, b) => a - b),
      found: true
    };
  }

  async function summarize(name) {
    const data = await load();
    return buildSummary(name, data);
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
    let matches = pool.filter((row) => normalize((row.cells || [])[0] || '').includes(query));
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
    findLost: findLost
  };
})();
