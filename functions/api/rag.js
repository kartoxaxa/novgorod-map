const DATA_URL = '/data/ate.json';
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const MAX_CHARS = 20000;
const MAX_FRAGMENT = 1500;

let dataPromise = null;

const SYSTEM = (
  'Ты помощник по истории административно-территориального деления Новгородской области. ' +
  'Тебе даны фрагменты справочника, каждый с пометкой [стр. N; раздел]. ' +
  'Используй только эти фрагменты и ничего не добавляй от себя. ' +
  'Задача: составить хронологическую историю преобразований указанного населённого пункта: ' +
  'образование, переименования, передачи между сельсоветами и районами, объединения, ' +
  'упразднение, снятие с учёта. ' +
  'К каждому факту указывай дату и номер документа, если они есть, и страницу в формате (стр. N). ' +
  'Строки таблиц даны через « | »: обычно наименование пункта, сельсовет, район, ' +
  'распорядительный документ с датой и номером. ' +
  'Если во фрагментах речь о нескольких разных пунктах с одним названием, не смешивай их: ' +
  'разделяй по сельсовету и району. Если по фрагменту нельзя понять, о каком пункте речь, ' +
  'так и пометь. Если упоминание относится не к самому пункту, а, например, к сельсовету ' +
  'с похожим названием, скажи об этом. Если данных мало, так и скажи. ' +
  'Пиши по-русски, кратко, списком по годам.'
);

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

function pageOf(item) {
  return item.book_page || item.page || '';
}

function rowText(row) {
  return (row.cells || []).join(' | ');
}

function find(data, name) {
  const query = normalize(name);
  const stems = words(name).map(stem).filter(Boolean);
  const rows = [];
  const paragraphs = [];
  let exact = true;

  if (!query) return { rows, paragraphs, exact };
  (data.tables || []).forEach((row) => {
    if (normalize((row.cells || [])[0] || '').includes(query)) rows.push(row);
  });
  (data.paragraphs || []).forEach((paragraph) => {
    if (normalize(paragraph.text || '').includes(query)) paragraphs.push(paragraph);
  });

  if (!rows.length && !paragraphs.length && stems.length) {
    exact = false;
    (data.tables || []).forEach((row) => {
      const text = normalize(rowText(row));
      if (stems.every((part) => text.includes(part))) rows.push(row);
    });
    (data.paragraphs || []).forEach((paragraph) => {
      const text = normalize((paragraph.section || '') + ' ' + (paragraph.text || ''));
      if (stems.every((part) => text.includes(part))) paragraphs.push(paragraph);
    });
  }
  return { rows, paragraphs, exact };
}

function clip(text, query, limit) {
  if (text.length <= limit) return text;
  const index = normalize(text).indexOf(normalize(query));
  const center = index >= 0 ? index : 0;
  let start = Math.max(0, center - Math.floor(limit / 2));
  const end = Math.min(text.length, start + limit);
  start = Math.max(0, end - limit);
  return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

function pack(name, data) {
  const result = find(data, name);
  const selectedRows = result.rows.slice(0, 10);
  const selectedParagraphs = result.paragraphs.slice(0, 6);
  const parts = [];
  const pages = new Set();
  let total = 0;

  selectedRows.forEach((row) => {
    const cells = (row.cells || []).map((cell) => String(cell || '').trim()).filter(Boolean);
    const page = pageOf(row);
    const line = `[стр. ${page}; ${row.section || ''}] ${cells.join(' | ')}`;
    if (total + line.length > MAX_CHARS) return;
    parts.push(line);
    if (page) pages.add(page);
    total += line.length;
  });

  selectedParagraphs.forEach((paragraph) => {
    const page = pageOf(paragraph);
    const text = clip(String(paragraph.text || '').replace(/\s+/g, ' ').trim(), name, MAX_FRAGMENT);
    const line = `[стр. ${page}; ${paragraph.section || ''}] ${text}`;
    if (total + line.length > MAX_CHARS) return;
    parts.push(line);
    if (page) pages.add(page);
    total += line.length;
  });

  return {
    context: parts.join('\n\n'),
    pages: Array.from(pages).sort((a, b) => a - b),
    used: parts.length,
    total: selectedRows.length + selectedParagraphs.length,
    found: parts.length > 0,
    loose: !result.exact
  };
}

async function loadData(request, env) {
  if (!dataPromise) {
    const dataUrl = new URL(DATA_URL, request.url);
    const responsePromise = env && env.ASSETS
      ? env.ASSETS.fetch(dataUrl)
      : fetch(dataUrl, { cf: { cacheTtl: 300 } });
    dataPromise = responsePromise
      .then((response) => {
        if (!response.ok) throw new Error('Не удалось загрузить справочник');
        return response.json();
      })
      .catch((error) => {
        dataPromise = null;
        throw error;
      });
  }
  return dataPromise;
}

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    }
  });
}

export async function handleRag(request, env) {
  const url = new URL(request.url);
  const name = (url.searchParams.get('name') || '').trim();
  if (!name) return json(400, { error: 'Не указано название населённого пункта' });
  if (!env || !env.AI) return json(503, { error: 'Не подключён Workers AI binding AI' });

  try {
    const data = await loadData(request, env);
    const packed = pack(name, data);
    if (!packed.found) {
      return json(200, {
        summary: null,
        pages: [],
        message: 'В справочнике точных упоминаний не найдено'
      });
    }

    const notes = [];
    if (packed.loose) {
      notes.push('Точных упоминаний названия нет, найдены только однокоренные слова. Не выдавай их за историю самого пункта.');
    }
    const prompt = `Населённый пункт: ${name}\n${notes.join('\n')}\n\nФрагменты:\n${packed.context}\n\nСоставь историю преобразований.`;
    const answer = await env.AI.run(MODEL, {
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: prompt }
      ],
      max_tokens: 1500,
      temperature: 0.2
    });

    return json(200, {
      summary: answer.response || answer.result?.response || '',
      pages: packed.pages,
      used: packed.used,
      total: packed.total
    });
  } catch (error) {
    return json(503, { error: String(error && error.message ? error.message : error) });
  }
}

export async function onRequestGet(context) {
  return handleRag(context.request, context.env);
}
