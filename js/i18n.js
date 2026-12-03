(function () {
  'use strict';

  const STORAGE_KEY = 'novgorod-lang';
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE', 'SVG']);
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  const DICT = {
    "Н": "N",
    "ГИС Атлас Великого Новгорода": "GIS Atlas of Veliky Novgorod",
    "ГИС Атлас": "GIS Atlas",
    "ГИС-атлас": "GIS Atlas",
    "Великого Новгорода": "of Veliky Novgorod",
    "Карта": "Map",
    "Карты": "Maps",
    "Редактировать карту": "Edit map",
    "О проекте": "About the project",
    "О проекте — ГИС-атлас Великого Новгорода": "About — GIS Atlas of Veliky Novgorod",
    "Карта — ГИС Атлас Великого Новгорода": "Map — GIS Atlas of Veliky Novgorod",
    "История · География · Развитие": "History · Geography · Development",
    "Интерактивная карта города с историческими и современными данными. Исследуйте границы уездов, находите города и смотрите, как менялась территория края.": "An interactive map of the city with historical and modern data. Explore district borders, find towns and villages, and see how the territory of the region changed.",
    "Перейти к карте": "Go to map",
    "Узнать больше": "Learn more",
    "стартовый год": "starting year",
    "уезда в архиве": "districts in the archive",
    "линий границы": "border lines",
    "Архив, который можно исследовать": "An archive to explore",
    "Три направления объединены в одном атласе: источники, территория и люди.": "Three themes are combined in one atlas: sources, territory and people.",
    "Исторические контуры": "Historical outlines",
    "Границы построены по исходным файлам MapInfo: без приблизительных линий и случайных контуров.": "Borders are built from the original MapInfo files: no approximate lines or random outlines.",
    "Открыть карту →": "Open map →",
    "Поиск места": "Search for a place",
    "Введите город или деревню — атлас поставит маркер и подсветит уезд либо район.": "Enter a town or village — the atlas will place a marker and highlight the district or county.",
    "Открыть поиск →": "Open search →",
    "Хронология границ": "Chronology of borders",
    "Шкала лет помогает сравнивать административные изменения и видеть, как менялась территория.": "The timeline helps compare administrative changes and see how the territory changed.",
    "О проекте →": "About the project →",
    "Подложка: © OpenStreetMap · © EvaMaps": "Base map: © OpenStreetMap · © EvaMaps",
    "Подложка: © OpenStreetMap · © EvaMaps. Границы и пункты: © OpenStreetMap contributors (ODbL).": "Base map: © OpenStreetMap · © EvaMaps. Borders and places: © OpenStreetMap contributors (ODbL).",
    "© ГИС Атлас Великого Новгорода": "© GIS Atlas of Veliky Novgorod",
    "© ГИС-атлас Великого Новгорода": "© GIS Atlas of Veliky Novgorod",
    "Год": "Year",
    "Место, город, деревня или уезд": "Place, town, village or district",
    "Показать на карте": "Show on map",
    "Сводка по справочнику": "Reference summary",
    "Сводка": "Summary",
    "Введите название уезда — он подсветится целиком. Или введите деревню: маркер появится в любом случае, а подсветка уезда — если точка попала в загруженный контур.": "Enter a district name to highlight it entirely. Or enter a village: a marker will appear in any case, and the district will be highlighted if the point falls within the loaded outline.",
    "Вернуться к Новгородской области": "Back to Novgorod Oblast",
    "Обозначения на карте": "Map legend",
    "Граница из загруженных файлов": "Border from loaded files",
    "Искомый пункт": "Searched place",
    "Контуры из загруженных файлов": "Outlines from loaded files",
    "Рисуется только то, что загружено в выбранной карте. Выбранный контур подсвечивается ярче.": "Only what is loaded in the selected map is drawn. The selected outline is highlighted brighter.",
    "Выберите место на карте или в поиске": "Select a place on the map or via search",
    "Обозначения": "Legend",
    "Прототип проекта": "Project prototype",
    "Возможности ГИС-атласа": "GIS Atlas features",
    "Источники": "Sources",
    "Исторический ГИС-атлас": "Historical GIS Atlas",
    "Новгородской губернии и области": "of Novgorod Governorate and Oblast",
    "XVIII-XXI веков": "18th–21st centuries",
    "Исторический ГИС-атлас позволяет собрать в одном месте старые карты с административно-территориальным делением Новгородской губернии и области, проследить изменения границ и получить сведения об относящихся населённых пунктах. Сайт позволяет посмотреть карту за нужный год, найти искомый уезд или деревню и установить к какой области или району они относились в разные периоды исторического времени относительно современного административно-территориального деления Новгорода XVIII-XXI веков.": "The Historical GIS Atlas brings together old maps of the administrative-territorial division of Novgorod Governorate and Oblast, traces border changes and provides information about the settlements concerned. The site lets you view the map for a chosen year, find a district or village and see which oblast or district it belonged to in different historical periods, compared with the modern administrative-territorial division of Novgorod in the 18th–21st centuries.",
    "Сайт Государственного архива Новгородской области": "Website of the State Archive of Novgorod Oblast",
    "Что уже работает": "What already works",
    "В основу проекта положены 7 исторических карт Новгородской области и губернии, отображающих изменения в административно-территориальных границах за период XVIII-XXI веков.": "The project is based on 7 historical maps of Novgorod Oblast and Governorate showing changes in administrative-territorial borders from the 18th to the 21st century.",
    "Карта 1789–1919": "Map 1789–1919",
    "Десять уездов Новгородского наместничества и линии границ показываются одними контурами для всего периода.": "Ten districts of the Novgorod Viceroyalty and border lines are shown with the same outlines for the entire period.",
    "Поиск по местам": "Search by place",
    "Система находит область, район, уезд, сельсовет или населённый пункт. Маркер ставится для любого найденного места, а исторический контур подсвечивается, если точка попала в загруженную карту.": "The system finds an oblast, district, county, selsoviet or settlement. A marker is placed for any found place, and the historical outline is highlighted if the point falls within the loaded map.",
    "Перейти в поисковую систему →": "Go to search →",
    "Редактирование карт": "Map editing",
    "Редактор открывается сразу, без пароля: можно редактировать границы, создавать слои и сохранять несколько карт прямо на сайте.": "The editor opens immediately, without a password: you can edit borders, create layers and save several maps directly on the site.",
    "Открыть редактор →": "Open editor →",
    "Откуда берутся данные": "Where the data comes from",
    "В качестве основных источников были использованы «Справочник административно-территориального деления Новгородской губернии и области» (2009 г.) и отсканированные исторические карты Новгородской губернии и области за период XVIII–XXI веков.": "The main sources were the “Reference Book on the Administrative-Territorial Division of Novgorod Governorate and Oblast” (2009) and scanned historical maps of Novgorod Governorate and Oblast from the 18th–21st centuries.",
    "Архивные файлы": "Archive files",
    "Геометрия уездов собрана из файлов MapInfo: точки переводятся в широту и долготу и сохраняются в формате сайта. Оригинальные координаты остаются в архиве.": "District geometry is assembled from MapInfo files: points are converted to latitude and longitude and saved in the site format. The original coordinates remain in the archive.",
    "Современная подложка": "Modern base map",
    "Карта EvaMaps служит фоном. Поверх неё отрисовываются границы исторических областей Новгорода XVIII-XX веков.": "The EvaMaps map serves as the background. Historical borders of Novgorod from the 18th–20th centuries are drawn on top.",
    "Хранилище карт": "Map storage",
    "В редакторе есть раздел «Карты»: в нем можно сохранить текущую карту, открыть любую копию для правки, сделать её активной или удалить.": "The editor has a “Maps” section where you can save the current map, open any copy for editing, make it active or delete it.",
    "Редактор карт": "Map editor",
    "Редактор доступен без входа. Ссылка «Редактировать карту» находится в шапке на всех страницах сайта.": "The editor is available without signing in. The “Edit map” link is in the header on every page of the site.",
    "Из истории изменений административно-территориальных границ Новгородской губернии и области в XVIII-XXI веках": "From the history of changes in the administrative-territorial borders of Novgorod Governorate and Oblast in the 18th–21st centuries",
    "Сканы исторических карт Новгородской губернии и области в хронологическом порядке.": "Scans of historical maps of Novgorod Governorate and Oblast in chronological order.",
    "Новгородское наместничество (1785 г.)": "Novgorod Viceroyalty (1785)",
    "Новгородское наместничество (1789 г.)": "Novgorod Viceroyalty (1789)",
    "Новгородская губерния (1850-1918 гг.)": "Novgorod Governorate (1850–1918)",
    "Новгородская губерния (1919 г.)": "Novgorod Governorate (1919)",
    "Новгородский и Боровичский округ Ленинградской области (1927 г.)": "Novgorod and Borovichi Okrugs of Leningrad Oblast (1927)",
    "Ленинградская область как часть Новгородской области (1935 г.)": "Leningrad Oblast as part of Novgorod Oblast (1935)",
    "Новгородская область (1945 г.)": "Novgorod Oblast (1945)",
    "Место для текстового описания": "Space for a text description",
    "Сканы пока не добавлены.": "Scans have not been added yet.",
    "Далее": "Next",
    "Что планируется": "What is planned",
    "Все исторические карты за период XVIII-XXI веков полностью отрисованы и подключены к поисковой системе.": "All historical maps from the 18th–21st centuries are fully drawn and connected to the search system.",
    "Вернуться к карте": "Back to map",
    "На главную": "Home",
    "Основная навигация": "Main navigation",
    "Ссылки подвала": "Footer links",
    "Скрыть поиск": "Hide search",
    "Скрыть сводку": "Hide summary",
    "Карта Новгородской области": "Map of Novgorod Oblast",
    "Свернуть обозначения": "Collapse legend",
    "Год и место на карте": "Year and place on the map",
    "Свернуть ползунок": "Collapse timeline",
    "Год показа границ": "Year shown on the map",
    "Показать поиск": "Show search",
    "Показать ползунок": "Show timeline",
    "Открыть сводку": "Open summary",
    "Закрыть сводку": "Close summary",
    "Например, Валдай, Мясной Бор или Белозерский уезд": "For example, Valday, Myasnoy Bor or Belozersky district",
    "Разделы страницы": "Page sections",
    "Населённый пункт утрачен": "The settlement has been lost",
    "Деревня утрачена": "The village has been lost",
    "Город утрачен": "The town has been lost",
    "Снят с учёта": "Decommissioned",
    "Снята с учёта": "Decommissioned",
    "Снята с регистрации": "Removed from registration",
    "Сельсовет": "Selsoviet",
    "Район": "District",
    "Страница": "Page",
    "стр.": "p.",
    "Справочник": "Reference book",
    "Закрыть": "Close",

    "Админ карт — ГИС Атлас Великого Новгорода": "Map admin — GIS Atlas of Veliky Novgorod",
    "Папка с файлами": "Folder with files",
    "Создать новую карту": "Create a new map",
    "Сохранить на сайте": "Save on the site",
    "Очистить карту": "Clear map",
    "Проверить": "Check",
    "Слои": "Layers",
    "+ Добавить слой": "+ Add layer",
    "Свойства слоя": "Layer properties",
    "Название": "Name",
    "Роль": "Role",
    "Граница (чёрная)": "Border (black)",
    "Уезд (заливка)": "District (fill)",
    "Правки пользователя": "User edits",
    "Не показывать": "Do not show",
    "Подпись на карте": "Label on map",
    "Цвет линии": "Line color",
    "Заливка": "Fill",
    "Удалить слой": "Delete layer",
    "Инструменты редактирования": "Editing tools",
    "Редактировать мышью": "Edit with mouse",
    "Добавлять точки кликом": "Add points by click",
    "Удалить вершину (Delete)": "Delete vertex (Delete)",
    "Привязка к точкам": "Snap to points",
    "Создать линию по точкам": "Create line from points",
    "Удалить линию по точкам": "Delete line by points",
    "Переместить все": "Move all",
    "Точки фигуры": "Shape points",
    "Все точки слоя": "All layer points",
    "Перетаскивание точек доступно после включения режима.": "Dragging points is available after enabling the mode.",
    "Удалить фигуру": "Delete shape",
    "Заменить точки фигуры": "Replace shape points",
    "Добавить точки в конец": "Add points to the end",
    "Проверка слоёв": "Layer check",
    "Нажмите «Проверить».": "Click “Check”.",
    "Несохранённые изменения": "Unsaved changes",
    "Вы переходите на другую страницу. Сохранить данные перед уходом?": "You are leaving the page. Save your data before leaving?",
    "Сохранить и перейти": "Save and continue",
    "Выйти без сохранения": "Leave without saving",
    "Отмена": "Cancel",
    "Карты сайта": "Site maps",
    "Название карты": "Map name",
    "Год от": "Year from",
    "Год до": "Year to",
    "Сохранить текущую как новую": "Save current as new",
    "Сохранить текущую карту": "Save current map",
    "Скачать карты для сайта": "Download maps for the site",
    "Изменить ширину панели слоёв": "Resize the layers panel",
    "Предпросмотр карты": "Map preview",
    "Изменить высоту карты": "Resize the map height",
    "Фигура": "Shape",
    "Каждая строка: долгота широта. Пустая строка — новая фигура": "Each line: longitude latitude. An empty line starts a new shape",
    "Закрыть уведомление": "Close notification",
    "Например, Карта 1785–1788": "For example, Map 1785–1788"
  };

  const PHRASES = [
    ["Сводка по справочнику", "Reference summary"],
    ["Ищу в справочнике административно-территориального деления…", "Searching the administrative-territorial reference…"],
    ["Модуль поиска по справочнику не загрузился.", "The reference search module failed to load."],
    ["Не удалось загрузить справочник. Проверьте подключение и обновите страницу.", "Could not load the reference. Check your connection and refresh the page."],
    ["Показана карта", "Map shown"],
    ["Карта за этот год пока не загружена", "The map for this year is not loaded yet"],
    ["доступные диапазоны", "available ranges"],
    ["Вернуться к Новгородской области", "Back to Novgorod Oblast"],
    ["Выберите место на карте или в поиске", "Select a place on the map or via search"],
    ["Населённый пункт утрачен", "The settlement has been lost"],
    ["Деревня утрачена", "The village has been lost"],
    ["Город утрачен", "The town has been lost"],
    ["решением облисполкома", "by decision of the regional executive committee"],
    ["Решением облисполкома", "By decision of the regional executive committee"],
    ["Снята с регистрации", "Removed from registration"],
    ["Снята с учёта", "Decommissioned"],
    ["Снят с учёта", "Decommissioned"],
    ["снята с регистрации", "removed from registration"],
    ["снята с учёта", "decommissioned"],
    ["снят с учёта", "decommissioned"],
    ["облисполкома", "regional executive committee"],
    ["сельсовет", "selsoviet"],
    ["район", "district"],
    ["стр.", "p."],
    ["№", "No."],
    ["Сельсовет", "Selsoviet"],
    ["Страница", "Page"],
    ["Справочник", "Reference book"],
    ["Новгородское наместничество", "Novgorod Viceroyalty"],
    ["Новгородская губерния", "Novgorod Governorate"],
    ["Новгородская область", "Novgorod Oblast"],
    ["Современная область/район", "Modern oblast/district"],
    ["Современная область", "Modern oblast"],
    ["Современный регион", "Modern region"],
    ["Исторический уезд", "Historical district"],
    ["Вне Новгородской области", "Outside Novgorod Oblast"],
    ["Новгородская область", "Novgorod Oblast"],
    ["Онлайн-проверка недоступна", "Online check unavailable"],
    ["Не удалось получить регион", "Could not determine the region"],
    ["Сервис Nominatim не ответил", "Nominatim did not respond"],
    ["Ищем современный регион через онлайн-справочник…", "Looking up the modern region online…"],
    ["Проверка", "Checking"],
    ["Найдено", "Found"],
    ["Не найдено", "Not found"],
    ["Другие варианты", "Other options"],
    ["Показать на карте", "Show on map"],
    ["Обозначения", "Legend"],
    ["Сводка", "Summary"],
    ["Закрыть", "Close"],
    ["Открыть карту", "Open map"],
    ["О проекте", "About the project"],
    ["Карта", "Map"]
  ].sort((a, b) => b[0].length - a[0].length);

  const originalText = new WeakMap();
  const originalAttrs = new WeakMap();
  let currentLang = localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ru';
  let translating = false;
  let button = null;

  function normalize(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function translateString(value) {
    const text = String(value == null ? '' : value);
    const key = normalize(text);
    if (!key) return text;
    if (DICT[key]) return DICT[key];
    if (key.length > 220) return text;
    let result = text;
    PHRASES.forEach((pair) => {
      if (result.indexOf(pair[0]) !== -1) result = result.split(pair[0]).join(pair[1]);
    });
    return result;
  }

  function shouldSkip(element) {
    if (!element) return true;
    if (SKIP_TAGS.has(element.tagName)) return true;
    if (element.closest('[data-i18n-skip]')) return true;
    return false;
  }

  function translateTextNode(node) {
    if (!node || !node.nodeValue || !/\S/.test(node.nodeValue)) return;
    if (shouldSkip(node.parentElement)) return;
    const current = node.nodeValue;
    if (currentLang === 'en') {
      let source = originalText.get(node);
      if (/[А-Яа-яЁё]/.test(current)) {
        source = current;
        originalText.set(node, source);
      }
      if (!source) return;
      const leading = source.match(/^\s*/)[0];
      const trailing = source.match(/\s*$/)[0];
      const core = source.trim();
      const translated = translateString(core);
      const next = leading + translated + trailing;
      if (next !== current) node.nodeValue = next;
    } else {
      const source = originalText.get(node);
      if (source && node.nodeValue !== source) node.nodeValue = source;
    }
  }

  function translateAttributes(element) {
    if (!element || element.nodeType !== 1 || shouldSkip(element)) return;
    let saved = originalAttrs.get(element);
    ATTRS.forEach((attr) => {
      if (!element.hasAttribute(attr)) return;
      const current = element.getAttribute(attr);
      if (currentLang === 'en') {
        if (!saved) {
          saved = {};
          originalAttrs.set(element, saved);
        }
        if (/[А-Яа-яЁё]/.test(current)) saved[attr] = current;
        const source = saved[attr] || current;
        const translated = translateString(source);
        if (translated !== current) element.setAttribute(attr, translated);
      } else if (saved && saved[attr]) {
        element.setAttribute(attr, saved[attr]);
      }
    });
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (shouldSkip(root)) return;
    translateAttributes(root);
    Array.prototype.forEach.call(root.childNodes, walk);
  }

  function updateButton() {
    if (!button) return;
    button.textContent = currentLang === 'en' ? 'RU' : 'EN';
    button.setAttribute('aria-label', currentLang === 'en' ? 'Переключить на русский' : 'Switch to English');
    button.setAttribute('title', currentLang === 'en' ? 'Переключить на русский' : 'Switch to English');
  }

  function apply(nextLang) {
    if (translating) return;
    translating = true;
    currentLang = nextLang === 'en' ? 'en' : 'ru';
    localStorage.setItem(STORAGE_KEY, currentLang);
    document.documentElement.lang = currentLang === 'en' ? 'en' : 'ru';
    walk(document.body);
    const title = document.querySelector('title');
    if (title) {
      const originalTitle = title.dataset.i18nOriginal || title.textContent;
      if (!title.dataset.i18nOriginal) title.dataset.i18nOriginal = originalTitle;
      title.textContent = currentLang === 'en' ? translateString(originalTitle) : originalTitle;
    }
    updateButton();
    translating = false;
    document.dispatchEvent(new CustomEvent('novgorod:langchange', { detail: { lang: currentLang } }));
  }

  function addButton() {
    const nav = document.querySelector('.site-nav');
    if (!nav) return;
    if (nav.querySelector('.lang-toggle')) {
      button = nav.querySelector('.lang-toggle');
      updateButton();
      return;
    }
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'lang-toggle';
    button.setAttribute('data-i18n-skip', '1');
    button.addEventListener('click', () => {
      apply(currentLang === 'en' ? 'ru' : 'en');
    });
    nav.appendChild(button);
    updateButton();
  }

  function init() {
    addButton();
    if (currentLang === 'en') apply('en');
    const observer = new MutationObserver((mutations) => {
      if (currentLang !== 'en') return;
      mutations.forEach((mutation) => {
        if (mutation.type === 'characterData') {
          translateTextNode(mutation.target);
        } else if (mutation.type === 'childList') {
          Array.prototype.forEach.call(mutation.addedNodes, walk);
        } else if (mutation.type === 'attributes') {
          translateAttributes(mutation.target);
        }
      });
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  window.NovgorodI18n = {
    t: (text) => currentLang === 'en' ? translateString(text) : String(text || ''),
    apply: apply,
    get lang() { return currentLang; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
