const DATA_URL = '/data/ate.json';
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const MAX_CHARS = 20000;
const MAX_FRAGMENT = 1500;

let dataPromise = null;

const SYSTEM_RU = (
  'Ты редактор краткой исторической справки. ' +
  'По фрагментам справочника дай только точные факты об указанном населённом пункте. ' +
  'Формат: 1–4 пункта, каждый с новой строки и с года или даты. ' +
  'В каждом пункте: что произошло, документ с датой и номером, страница в формате (стр. N). ' +
  'Без вступления, без выводов, без общих слов и без пересказа всего справочника. ' +
  'Не добавляй ничего, чего нет во фрагментах. ' +
  'Если фрагменты относятся к разным пунктам с одинаковым названием, укажи в скобках сельсовет или район. ' +
  'Если фактов мало, дай 1–2 пункта. Если точных сведений нет, напиши: «Точных сведений не найдено». ' +
  'Пиши по-русски, максимально коротко.'
);

const SYSTEM_EN = (
  'You are an editor of a concise historical reference. ' +
  'Using only the reference fragments, give exact facts about the requested settlement. ' +
  'Format: 1–4 bullet points, one per line, each starting with a year or date. ' +
  'Each point must state what happened, the document with its date and number, and the page as (p. N). ' +
  'No introduction, no conclusions, no general wording, and no retelling of the whole reference book. ' +
  'Do not add anything that is not in the fragments. ' +
  'If the fragments concern different places with the same name, put the selsoviet or district in brackets. ' +
  'If facts are few, give 1–2 points. If no exact information is found, write: “No exact information found.” ' +
  'Translate all Russian terms and names into English or standard Latin transliteration. ' +
  'Do not leave Cyrillic text, abbreviations such as “oblispolkom”, or the sign “№” in the answer. ' +
  'Write in English, as briefly as possible.'
);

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

function englishSummary(value) {
  return String(value || '')
    .replace(/\boblispolkom\b/gi, 'regional executive committee')
    .replace(/\braispolkom\b/gi, 'district executive committee')
    .replace(/\bispolkom\b/gi, 'executive committee')
    .replace(/№/g, 'No.')
    .replace(/\(стр\.\s*(\d+)\)/g, '(p. $1)')
    .replace(/\bстр\.\s*/g, 'p. ');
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
  const lang = (url.searchParams.get('lang') || 'ru').toLowerCase() === 'en' ? 'en' : 'ru';
  if (!name) return json(400, { error: lang === 'en' ? 'Settlement name is required' : 'Не указано название населённого пункта' });
  if (!env || !env.AI) return json(503, { error: lang === 'en' ? 'Workers AI binding AI is not configured' : 'Не подключён Workers AI binding AI' });

  try {
    const data = await loadData(request, env);
    const packed = pack(name, data);
    if (!packed.found) {
      return json(200, {
        summary: null,
        pages: [],
        message: lang === 'en' ? 'No exact mentions found in the reference book' : 'В справочнике точных упоминаний не найдено'
      });
    }

    const notes = [];
    if (packed.loose) {
      notes.push(lang === 'en'
        ? 'There are no exact mentions of the name; only words with the same root were found. Do not present them as the history of the settlement itself.'
        : 'Точных упоминаний названия нет, найдены только однокоренные слова. Не выдавай их за историю самого пункта.');
    }
    const prompt = lang === 'en'
      ? `Settlement: ${name}\n${notes.join('\n')}\n\nFragments:\n${packed.context}\n\nGive a short reference: 1–4 points, facts only, in English.`
      : `Населённый пункт: ${name}\n${notes.join('\n')}\n\nФрагменты:\n${packed.context}\n\nДай короткую справку: 1–4 пункта, только факты.`;
    const answer = await env.AI.run(MODEL, {
      messages: [
        { role: 'system', content: lang === 'en' ? SYSTEM_EN : SYSTEM_RU },
        { role: 'user', content: prompt }
      ],
      max_tokens: 500,
      temperature: 0.1
    });

    const summary = answer.response || answer.result?.response || '';
    return json(200, {
      summary: lang === 'en' ? englishSummary(summary) : summary,
      pages: packed.pages,
      used: packed.used,
      total: packed.total,
      lang: lang
    });
  } catch (error) {
    return json(503, { error: String(error && error.message ? error.message : error) });
  }
}

export async function onRequestGet(context) {
  return handleRag(context.request, context.env);
}
