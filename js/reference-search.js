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
    const rows = result.rows.slice(0, 10);
    const paragraphs = result.paragraphs.slice(0, 6);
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
      parts.push('• ' + cells[0] + (tail ? ' — ' + tail : '') + (page ? ' (стр. ' + page + ')' : ''));
    });

    paragraphs.forEach((paragraph) => {
      const page = pageOf(paragraph);
      if (page) pages.add(page);
      const text = String(paragraph.text || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      const short = text.length > 700 ? text.slice(0, 700).trim() + '…' : text;
      parts.push('• ' + short + (page ? ' (стр. ' + page + ')' : ''));
    });

    if (rows.length === 10) parts.push('Показаны первые 10 строк таблицы.');
    if (paragraphs.length === 6) parts.push('Показаны первые 6 фрагментов текста.');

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

  window.NovgorodReference = {
    load: load,
    summarize: summarize
  };
})();
