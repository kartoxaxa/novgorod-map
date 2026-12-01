// js/admin.js  (полная замена)
(function () {
  'use strict';

  const PASSWORD = 'admin';
  const STORAGE_KEY = 'novgorod_map_admin_layers_v1';
  const AUTH_KEY = 'novgorod_map_admin_auth';
  const PUBLISHED_KEY = 'novgorod_map_published_1789';
  const SAVED_KEY = 'novgorod_map_saved_maps_v1';
  const ACTIVE_KEY = 'novgorod_map_active_map_v1';
  const EDITOR_KEY = 'novgorod_map_editor_map_v1';
  const UI_KEY = 'novgorod_map_admin_ui_v1';
  const SEEDED_KEY = 'novgorod_map_defaults_seeded_v1';
  const DEFAULT_1919_NAME = 'Карта 1919–1926';
  const BUILTIN_1919_VERSION = '4';
  const SNAP_PIXELS = 10;

  const ROLE_STYLE = {
    boundary: { color: '#000000', fill: '#000000', label: 'Граница' },
    uezd: { color: '#a63e30', fill: '#d8b184', label: 'Уезд / район' },
    patch: { color: '#7d2f24', fill: '#d8b184', label: 'Правка' },
    ignored: { color: '#9ca3af', fill: '#ffffff', label: 'Скрыт' }
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    loginView: $('loginView'),
    workspace: $('workspace'),
    loginForm: $('adminLoginForm'),
    password: $('adminPassword'),
    loginMessage: $('adminLoginMessage'),
    logout: $('adminLogout'),
    folderInput: $('folderInput'),
    addLayerBottomBtn: $('addLayerBottomBtn'),
    newMapBtn: $('newMapBtn'),
    savedMapsBtn: $('savedMapsBtn'),
    saveSiteBtn: $('saveSiteBtn'),
    resetSiteBtn: $('resetSiteBtn'),
    validateBtn: $('validateBtn'),
    currentMapInfo: $('currentMapInfo'),
    mapsModal: $('mapsModal'),
    mapsList: $('mapsList'),
    mapsName: $('mapsName'),
    mapYearFrom: $('mapYearFrom'),
    mapYearTo: $('mapYearTo'),
    createMapBtn: $('createMapBtn'),
    saveAsNewBtn: $('saveAsNewBtn'),
    saveAsBtn: $('saveAsBtn'),
    copyMapsJsonBtn: $('copyMapsJsonBtn'),
    mapsJsonOutput: $('mapsJsonOutput'),
    closeMapsBtn: $('closeMapsBtn'),
    mouseEditBtn: $('mouseEditBtn'),
    addPointModeBtn: $('addPointModeBtn'),
    deleteVertexBtn: $('deleteVertexBtn'),
    snapBtn: $('snapBtn'),
    pointsToggleBtn: $('pointsToggleBtn'),
    editAllBtn: $('editAllBtn'),
    selectPointsBtn: $('selectPointsBtn'),
    deleteLineBtn: $('deleteLineBtn'),
    moveAllBtn: $('moveAllBtn'),
    selectedPointsCount: $('selectedPointsCount'),
    pointChecklist: $('pointChecklist'),
    linkPointsBtn: $('linkPointsBtn'),
    clearPointSelectionBtn: $('clearPointSelectionBtn'),
    shapeChecklist: $('shapeChecklist'),
    deleteCheckedShapesBtn: $('deleteCheckedShapesBtn'),
    pointsPanel: $('pointsPanel'),
    mouseHint: $('mouseHint'),
    sidebarSplitter: $('sidebarSplitter'),
    mapSplitter: $('mapSplitter'),
    layerList: $('layerList'),
    layerEditor: $('layerEditor'),
    layerName: $('layerName'),
    layerRole: $('layerRole'),
    layerShortName: $('layerShortName'),
    layerYearFrom: $('layerYearFrom'),
    layerYearTo: $('layerYearTo'),
    layerModernArea: $('layerModernArea'),
    layerColor: $('layerColor'),
    layerFill: $('layerFill'),
    deleteLayerBtn: $('deleteLayerBtn'),
    shapeSelect: $('shapeSelect'),
    deleteShapeBtn: $('deleteShapeBtn'),
    pointsText: $('pointsText'),
    applyPointsBtn: $('applyPointsBtn'),
    appendPointsBtn: $('appendPointsBtn'),
    validationList: $('validationList'),
    toast: $('toast'),
    toastText: $('toastText'),
    toastClose: $('toastClose'),
    leaveModal: $('leaveModal'),
    leaveSaveBtn: $('leaveSaveBtn'),
    leaveDiscardBtn: $('leaveDiscardBtn'),
    leaveCancelBtn: $('leaveCancelBtn')
  };

  let state = { layers: [] };
  let selectedLayerId = null;
  let selectedShapeIndex = 0;
  let selectedVertexIndex = -1;
  const selectedPointIndices = new Set();
  const checkedShapeIndices = new Set();
  let mouseEdit = false;
  let mouseMode = null;
  let moveStart = null;
  let moveOriginal = null;
  let snapEnabled = true;
  let snapTargets = [];
  let editAllShapes = false;
  let dirty = false;
  let editorMapId = null;
  let pendingHref = null;
  let toastTimer = null;
  let ui = { sidebarWidth: 330, mapHeight: 380 };
  let map = null;
  const previewSlot = { current: null };
  const vertexSlot = { current: null };
  const moveHandleSlot = { current: null };
  let vertexMarkers = [];

  function authGet() {
    try {
      let value = localStorage.getItem(AUTH_KEY);
      if (value !== '1' && sessionStorage.getItem(AUTH_KEY) === '1') {
        localStorage.setItem(AUTH_KEY, '1');
        value = '1';
      }
      return value;
    } catch (error) { return null; }
  }
  function authSet(value) {
    try { localStorage.setItem(AUTH_KEY, value); } catch (error) { /* file:// */ }
    try { sessionStorage.setItem(AUTH_KEY, value); } catch (error) { /* file:// */ }
  }
  function authClear() {
    try { localStorage.removeItem(AUTH_KEY); } catch (error) { /* file:// */ }
    try { sessionStorage.removeItem(AUTH_KEY); } catch (error) { /* file:// */ }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(value, max));
  }

  function loadArchive(data, label) {
    const geo = window.NovgorodGeoIndex;
    if (geo && typeof geo.normalizeMapData === 'function') data = geo.normalizeMapData(data);
    if (!data || !Array.isArray(data.districts) || !Array.isArray(data.boundary)) return false;
    state.layers = [];
    addLayer({
      sourceName: label + ' · граница',
      name: 'Граница',
      role: 'boundary',
      yearFrom: data.yearFrom || data.year || 1789,
      yearTo: data.yearTo || 1919,
      shapes: data.boundary.map((line) => ({ type: 'polyline', points: line }))
    });
    data.districts.forEach((district) => {
      const shapes = [];
      if (district.ring && district.ring.length >= 2) {
        shapes.push({ type: 'region', points: closeRing(district.ring) });
      }
      (district.lines || []).forEach((line) => {
        if (line.length >= 2) shapes.push({ type: 'polyline', points: line });
      });
      if (!shapes.length) shapes.push({ type: 'region', points: closeRing(district.ring || []) });
      addLayer({
        sourceName: label + ' · ' + district.name,
        name: district.name,
        shortName: district.shortName || district.name,
        role: 'uezd',
        modernArea: district.modernArea || '',
        color: district.color || '#a63e30',
        fill: district.fill || '#d8b184',
        label: district.label,
        yearFrom: district.yearFrom || data.yearFrom || data.year || 1789,
        yearTo: district.yearTo || data.yearTo || 1919,
        shapes: shapes
      });
    });
    (data.patches || []).forEach((patch, index) => {
      addLayer({
        sourceName: label + ' · правка ' + (index + 1),
        name: patch.name || 'Правка ' + (index + 1),
        role: 'patch',
        shapes: [{ type: 'polyline', points: patch.points || [] }]
      });
    });
    selectedShapeIndex = 0;
    selectedVertexIndex = -1;
    return true;
  }

  function loadPublishedIntoEditor() {
    try {
      const raw = localStorage.getItem(PUBLISHED_KEY);
      if (!raw) return false;
      const activeId = localStorage.getItem(ACTIVE_KEY);
      const activeItem = activeId ? getSavedMaps().find((saved) => saved && saved.id === activeId) : null;
      // Встроенную карту не «приклеиваем» к редактору: иначе импорт папки
      // и сохранение уйдут в неё, и на следующем старте seedDefaultMaps
      // «восстановит» её из файла — появится карта, которую не создавали.
      if (activeItem && !activeItem.builtIn) saveEditorMapId(activeId);
      return loadArchive(JSON.parse(raw), 'Сохранённая карта');
    } catch (error) {
      console.warn('Не удалось загрузить сохранённую карту в редактор', error);
      return false;
    }
  }

  function warnIfBuiltIn(current) {
    if (!current || !current.builtIn) return true;
    return window.confirm(
      'Вы сохраняете во встроенную карту «' + current.name + '». Она будет перезаписана, ' +
      'и при следующем старте может восстановиться из файла data/. Продолжить?'
    );
  }

  function saveToSite() {
    const detected = autoDetectModernAreas();
    const current = getEditorMapItem() || getActiveSavedMapItem();
    if (!current) {
      const message = 'Сначала откройте нужную карту в разделе «Карты» или создайте новую с нужными годами. Сохранение без выбранной карты больше не создаёт копию с чужими годами.';
      setValidation([{ text: message, warn: true }]);
      showToast(message, 6000);
      return;
    }
    if (!warnIfBuiltIn(current)) return;
    const built = buildExport();
    if (!built.data.districts.length && !built.data.boundary.length && !built.data.patches.length) {
      window.alert('Нечего сохранять: нет ни уездов, ни границы, ни загруженных областей.');
      return;
    }
    built.data.yearFrom = Number(current.yearFrom);
    built.data.yearTo = Number(current.yearTo);
    built.data.year = Number(current.yearFrom);
    try {
      localStorage.setItem(PUBLISHED_KEY, JSON.stringify(built.data));
      const saved = upsertSavedMap(current.name, built.data, { id: current.id });
      saveEditorMapId(saved.id);
      localStorage.setItem(ACTIVE_KEY, saved.id);
      markClean();
      updateCurrentMapInfo();
      const autoText = detected.length ? ' Определены районы: ' + detected.map((item) => item.text).join(' ') : '';
      const message = 'Все корректно сохранилось на сайте (' + saved.yearFrom + '–' + saved.yearTo + '). Перезагрузите map.html, чтобы увидеть карту.' + autoText;
      setValidation([{ text: message, warn: false }]);
      showToast(message, 5000);
    } catch (error) {
      window.alert('Не удалось сохранить изменения: ' + error.message);
    }
  }

  function resetSite() {
    if (!window.confirm('Вернуть исходную карту 1789? Сохранённые правки будут удалены.')) return;
    try {
      localStorage.removeItem(PUBLISHED_KEY);
      localStorage.removeItem(ACTIVE_KEY);
    } catch (error) { /* file:// */ }
    saveEditorMapId(null);
    if (window.ARCHIVE_1789) loadArchive(window.ARCHIVE_1789, 'Текущая карта 1789');
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* ignore */ }
    markClean();
    updateCurrentMapInfo();
    setValidation([{ text: 'Исходная карта 1789 восстановлена.', warn: false }]);
    showToast('Исходная карта 1789 восстановлена.', 4000);
    renderAll();
    fitPreviewToLayers();
  }

  function getSavedMaps() {
    try {
      const list = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function setSavedMaps(list) {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch (error) { /* file:// */ }
  }

  function loadEditorMapId() {
    try { editorMapId = localStorage.getItem(EDITOR_KEY) || null; } catch (error) { editorMapId = null; }
  }

  function saveEditorMapId(id) {
    editorMapId = id || null;
    try {
      if (editorMapId) localStorage.setItem(EDITOR_KEY, editorMapId);
      else localStorage.removeItem(EDITOR_KEY);
    } catch (error) { /* file:// */ }
    updateCurrentMapInfo();
  }

  function getEditorMapItem() {
    if (!editorMapId) return null;
    const found = getSavedMaps().find((saved) => saved && saved.id === editorMapId);
    if (!found) saveEditorMapId(null);
    return found || null;
  }

  // Карта, которая сейчас показана на сайте. Используется как источник годов,
  // чтобы сохранение не создавало копию с годами из случайно выбранного слоя.
  function getActiveSavedMapItem() {
    let activeId = null;
    try { activeId = localStorage.getItem(ACTIVE_KEY); } catch (error) { /* ignore */ }
    if (!activeId) return null;
    return getSavedMaps().find((saved) => saved && saved.id === activeId) || null;
  }

  function getFormYears() {
    const from = els.mapYearFrom ? Number(els.mapYearFrom.value) : NaN;
    const to = els.mapYearTo ? Number(els.mapYearTo.value) : NaN;
    return { from: from, to: to };
  }

  function seedDefaultMaps() {
    try {
      const data = window.ARCHIVE_1919;
      if (!data || !Array.isArray(data.boundary) || !data.boundary.length) return;
      const list = getSavedMaps();
      const index = list.findIndex((saved) => saved && (saved.id === 'map_builtin_1919_1926' || saved.name === DEFAULT_1919_NAME));
      const stored = list[index];
      const hasUyezd = !!(stored && stored.data && Array.isArray(stored.data.districts) && stored.data.districts.some(
        (district) => district && district.name === 'Старорусский уезд' && Array.isArray(district.lines) && district.lines.length
      ));
      if (localStorage.getItem(SEEDED_KEY) === BUILTIN_1919_VERSION && stored && stored.dataVersion === BUILTIN_1919_VERSION && hasUyezd) return;

      const item = {
        id: stored && stored.id ? stored.id : 'map_builtin_1919_1926',
        name: DEFAULT_1919_NAME,
        yearFrom: 1919,
        yearTo: 1926,
        updated: new Date().toISOString(),
        builtIn: true,
        dataVersion: BUILTIN_1919_VERSION,
        data: JSON.parse(JSON.stringify(data))
      };
      if (index >= 0) list[index] = item;
      else list.push(item);
      setSavedMaps(list);
      localStorage.setItem(SEEDED_KEY, BUILTIN_1919_VERSION);
    } catch (error) { /* file:// */ }
  }

  function upsertSavedMap(name, data, options) {
    const opts = options || {};
    const cleanName = String(name || '').trim() || ('Карта ' + (data.yearFrom || 1789) + '-' + (data.yearTo || 1919));
    const list = getSavedMaps();
    const index = opts.id
      ? list.findIndex((saved) => saved && saved.id === opts.id)
      : list.findIndex((saved) => saved && saved.name === cleanName);
    const existing = index >= 0 ? list[index] : null;
    const item = {
      id: existing && existing.id ? existing.id : 'map_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: cleanName,
      yearFrom: Number(data.yearFrom) || 1789,
      yearTo: Number(data.yearTo) || 1919,
      updated: new Date().toISOString(),
      data: JSON.parse(JSON.stringify(data))
    };
    if (existing && existing.builtIn) item.builtIn = true;
    if (existing && existing.dataVersion) item.dataVersion = existing.dataVersion;
    if (existing) list[index] = item;
    else list.push(item);
    setSavedMaps(list);
    // Пользовательские правки отменяют автоподсев встроенной 1919: иначе
    // seedDefaultMaps при следующем старте может добавить копию поверх.
    try { localStorage.setItem(SEEDED_KEY, BUILTIN_1919_VERSION); } catch (error) { /* file:// */ }
    if (els.mapsList && !els.mapsModal.hidden) renderMapsList();
    return item;
  }

  function renderMapsList() {
    if (!els.mapsList) return;
    els.mapsList.textContent = '';
    const list = getSavedMaps();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'saved-map-empty';
      empty.textContent = 'Сохранённых карт пока нет. Нажмите «Создать новую карту», задайте года и загрузите данные.';
      els.mapsList.appendChild(empty);
      return;
    }
    list.slice().reverse().forEach((item) => {
      const row = document.createElement('div');
      row.className = 'saved-map-item';
      const info = document.createElement('div');
      info.className = 'saved-map-info';
      const title = document.createElement('strong');
      title.textContent = item.name;
      const meta = document.createElement('span');
      const districts = item.data && item.data.districts ? item.data.districts.length : 0;
      const boundary = item.data && item.data.boundary ? item.data.boundary.length : 0;
      const date = new Date(item.updated).toLocaleString('ru-RU');
      meta.textContent = item.yearFrom + '–' + item.yearTo + ' · ' + districts + ' уездов · ' + boundary + ' линий · ' + date +
        (item.builtIn ? ' · из файла' : '') + (item.id === editorMapId ? ' · открыта в редакторе' : '') +
        (item.id === (localStorage.getItem(ACTIVE_KEY) || '') ? ' · на сайте' : '');
      info.appendChild(title);
      info.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'admin-actions saved-map-actions';
      const open = document.createElement('button');
      open.type = 'button';
      open.textContent = 'Открыть для правки';
      open.addEventListener('click', () => openSavedMap(item));
      const activate = document.createElement('button');
      activate.type = 'button';
      activate.textContent = 'Показать на сайте';
      activate.addEventListener('click', () => activateSavedMap(item));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Удалить';
      remove.addEventListener('click', () => deleteSavedMap(item));
      actions.appendChild(open);
      actions.appendChild(activate);
      actions.appendChild(remove);

      row.appendChild(info);
      row.appendChild(actions);
      els.mapsList.appendChild(row);
    });
  }

  function openSavedMap(item) {
    if (dirty && !window.confirm('Открыть другую карту? Несохранённые правки будут потеряны.')) return;
    if (!loadArchive(item.data, item.name)) {
      window.alert('Не удалось открыть карту «' + item.name + '».');
      return;
    }
    saveEditorMapId(item.id);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* ignore */ }
    markClean();
    renderAll();
    fitPreviewToLayers();
    if (els.mapsModal) els.mapsModal.hidden = true;
    setValidation([{ text: 'Карта «' + item.name + '» открыта для редактирования.', warn: false }]);
    showToast('Карта «' + item.name + '» открыта для редактирования.', 4000);
  }

  function activateSavedMap(item) {
    try {
      localStorage.setItem(PUBLISHED_KEY, JSON.stringify(item.data));
      localStorage.setItem(ACTIVE_KEY, item.id);
      updateCurrentMapInfo();
      setValidation([{ text: 'Карта «' + item.name + '» теперь показывается на сайте.', warn: false }]);
      showToast('Карта «' + item.name + '» теперь показывается на сайте. Перезагрузите map.html.', 5000);
    } catch (error) {
      window.alert('Не удалось активировать карту: ' + error.message);
    }
  }

  function deleteSavedMap(item) {
    if (!window.confirm('Удалить карту «' + item.name + '» из хранилища сайта?')) return;
    const list = getSavedMaps().filter((saved) => !(saved.id === item.id && saved.updated === item.updated));
    setSavedMaps(list);
    if (editorMapId === item.id) saveEditorMapId(null);
    try {
      if (localStorage.getItem(ACTIVE_KEY) === item.id) {
        localStorage.removeItem(PUBLISHED_KEY);
        localStorage.removeItem(ACTIVE_KEY);
      }
    } catch (error) { /* ignore */ }
    renderMapsList();
    updateCurrentMapInfo();
    showToast('Карта «' + item.name + '» удалена.', 4000);
  }

  function readMapForm() {
    let name = els.mapsName ? els.mapsName.value.trim() : '';
    let from = els.mapYearFrom ? Number(els.mapYearFrom.value) : NaN;
    let to = els.mapYearTo ? Number(els.mapYearTo.value) : NaN;
    if (!Number.isFinite(from) || !Number.isFinite(to)) {
      window.alert('Укажите года «от» и «до» цифрами.');
      return null;
    }
    from = Math.round(from);
    to = Math.round(to);
    if (to < from) { const swap = from; from = to; to = swap; }
    if (from < 1700 || to > 2100) {
      window.alert('Года должны быть в пределах 1700–2100.');
      return null;
    }
    name = name || ('Карта ' + from + '-' + to);
    return { name: name, from: from, to: to };
  }

  function saveCurrentAsSaved() {
    const current = getEditorMapItem();
    if (!current) {
      const message = 'Нет открытой карты. Откройте карту в списке или нажмите «Сохранить текущую как новую», чтобы создать отдельную копию.';
      setValidation([{ text: message, warn: true }]);
      showToast(message, 6000);
      return;
    }
    if (!warnIfBuiltIn(current)) return;
    const built = buildExport();
    if (!built.data.districts.length && !built.data.boundary.length && !built.data.patches.length) {
      window.alert('Нечего сохранять: нет ни уездов, ни границы, ни загруженных областей.');
      return;
    }
    const form = readMapForm();
    if (!form) return;
    built.data.yearFrom = form.from;
    built.data.yearTo = form.to;
    built.data.year = form.from;
    const saved = upsertSavedMap(form.name || current.name, built.data, { id: current.id });
    saveEditorMapId(saved.id);
    if (els.mapsName) els.mapsName.value = '';
    markClean();
    renderMapsList();
    showToast('Карта «' + saved.name + '» обновлена в разделе «Карты».', 4000);
  }

  function createNewMap() {
    const form = readMapForm();
    if (!form) return;
    if (dirty && !window.confirm('Создать новую карту? Несохранённые правки текущей карты будут потеряны.')) return;
    const existing = getSavedMaps().find((saved) => saved && saved.name === form.name);
    if (existing && !window.confirm('Карта с названием «' + form.name + '» уже есть. Заменить её пустой картой?')) return;

    const data = {
      year: form.from,
      yearFrom: form.from,
      yearTo: form.to,
      source: 'Редактор карт ГИС Атласа',
      boundary: [],
      districts: [],
      patches: [],
      view: [30, 57, 40, 61]
    };
    const item = upsertSavedMap(form.name, data, { id: existing ? existing.id : null });
    saveEditorMapId(item.id);
    state = { layers: [] };
    selectedLayerId = null;
    selectedShapeIndex = 0;
    selectedVertexIndex = -1;
    selectedPointIndices.clear();
    checkedShapeIndices.clear();
    mouseMode = null;
    snapTargets = [];
    editAllShapes = false;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* file:// */ }
    markClean();
    renderAll();
    fitPreviewToLayers();
    if (els.mapsModal) els.mapsModal.hidden = true;
    if (els.mapsName) els.mapsName.value = '';
    setValidation([{
      text: 'Новая карта «' + item.name + '» (' + item.yearFrom + '–' + item.yearTo + ') создана. Загрузите файлы или добавьте слой, затем нажмите «Сохранить на сайте».',
      warn: false
    }]);
    showToast('Новая карта «' + item.name + '» создана. Загрузите данные для неё.', 5000);
  }

  function saveCurrentAsNewMap() {
    const built = buildExport();
    if (!built.data.districts.length && !built.data.boundary.length && !built.data.patches.length) {
      window.alert('Нечего сохранять: нет ни уездов, ни границы, ни загруженных областей.');
      return;
    }
    const form = readMapForm();
    if (!form) return;
    const existing = getSavedMaps().find((saved) => saved && saved.name === form.name);
    if (existing && !window.confirm('Карта с названием «' + form.name + '» уже есть. Перезаписать её текущими контурами?')) return;
    built.data.yearFrom = form.from;
    built.data.yearTo = form.to;
    built.data.year = form.from;
    const item = upsertSavedMap(form.name, built.data, { id: existing ? existing.id : null });
    saveEditorMapId(item.id);
    if (els.mapsName) els.mapsName.value = '';
    markClean();
    renderMapsList();
    updateCurrentMapInfo();
    showToast('Текущая карта сохранена как «' + item.name + '».', 5000);
  }

  function loadUiSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(UI_KEY) || 'null');
      if (saved) {
        ui.sidebarWidth = Number(saved.sidebarWidth) || 330;
        ui.mapHeight = Number(saved.mapHeight) || 380;
      }
    } catch (error) { /* ignore */ }
  }

  function saveUiSettings() {
    try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (error) { /* file:// */ }
  }

  function applyUiSettings() {
    const grid = document.querySelector('.admin-grid');
    const main = document.querySelector('.admin-main');
    const sidebarMax = grid && grid.clientWidth > 700 ? grid.clientWidth - 420 : 600;
    const mapMax = main && main.clientHeight > 320 ? main.clientHeight - 220 : 600;
    ui.sidebarWidth = clamp(ui.sidebarWidth, 240, Math.max(240, sidebarMax));
    ui.mapHeight = clamp(ui.mapHeight, 180, Math.max(180, mapMax));
    document.documentElement.style.setProperty('--sidebar-w', ui.sidebarWidth + 'px');
    document.documentElement.style.setProperty('--map-h', ui.mapHeight + 'px');
  }

  function initSplitters() {
    setupSplitter(els.sidebarSplitter, 'x');
    setupSplitter(els.mapSplitter, 'y');
    window.addEventListener('resize', applyUiSettings);
  }

  function setupSplitter(element, axis) {
    if (!element) return;
    element.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      element.classList.add('is-dragging');
      try { element.setPointerCapture(event.pointerId); } catch (error) { /* synthetic events */ }
      const start = axis === 'x' ? event.clientX : event.clientY;
      const initial = axis === 'x' ? ui.sidebarWidth : ui.mapHeight;
      const grid = document.querySelector('.admin-grid');
      const main = document.querySelector('.admin-main');

      const move = (moveEvent) => {
        if (axis === 'x') {
          const max = grid && grid.clientWidth > 700 ? grid.clientWidth - 420 : 600;
          ui.sidebarWidth = clamp(initial + moveEvent.clientX - start, 240, Math.max(240, max));
        } else {
          const max = main && main.clientHeight > 320 ? main.clientHeight - 220 : 600;
          ui.mapHeight = clamp(initial + moveEvent.clientY - start, 180, Math.max(180, max));
        }
        applyUiSettings();
      };

      const end = () => {
        element.classList.remove('is-dragging');
        element.removeEventListener('pointermove', move);
        element.removeEventListener('pointerup', end);
        element.removeEventListener('pointercancel', end);
        saveUiSettings();
        applyUiSettings();
      };

      element.addEventListener('pointermove', move);
      element.addEventListener('pointerup', end);
      element.addEventListener('pointercancel', end);
    });
  }

  function openMapsModal(mode) {
    const current = getEditorMapItem();
    const built = buildExport();
    // Для «Сохранить как новую» оставляем года пустыми: иначе сохранение
    // молча создаёт карту с дефолтными 1789–1919, которых не заказывали.
    if (mode === 'save' && current) {
      if (els.mapsName) els.mapsName.value = current.name;
      if (els.mapYearFrom) els.mapYearFrom.value = String(current.yearFrom);
      if (els.mapYearTo) els.mapYearTo.value = String(current.yearTo);
    } else {
      if (els.mapsName) els.mapsName.value = '';
      if (els.mapYearFrom) els.mapYearFrom.value = '';
      if (els.mapYearTo) els.mapYearTo.value = '';
    }
    renderMapsList();
    els.mapsModal.hidden = false;
    if (mode === 'create' && els.mapsName) els.mapsName.focus();
  }

  function updateCurrentMapInfo() {
    const el = els.currentMapInfo;
    if (!el) return;
    const current = getEditorMapItem() || getActiveSavedMapItem();
    if (!current) {
      el.textContent = 'Карта не выбрана — импорт создаст слои, но сохранение потребует выбрать карту.';
      return;
    }
    el.textContent = 'Открыта: «' + current.name + '» (' + current.yearFrom + '–' + current.yearTo + ')' + (current.builtIn ? ' · встроенная' : '');
  }

  function init() {
    els.loginForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (els.password.value === PASSWORD) {
        authSet('1');
        els.loginMessage.textContent = '';
        showWorkspace();
      } else {
        els.loginMessage.textContent = 'Неверный пароль.';
      }
    });

    els.logout.addEventListener('click', () => {
      authClear();
      els.workspace.hidden = true;
      els.loginView.hidden = false;
      els.logout.hidden = true;
      els.password.value = '';
    });

    els.folderInput.addEventListener('change', handleFiles);
    els.addLayerBottomBtn.addEventListener('click', addEmptyLayer);
    if (els.newMapBtn) els.newMapBtn.addEventListener('click', () => openMapsModal('create'));
    if (els.savedMapsBtn) els.savedMapsBtn.addEventListener('click', () => openMapsModal('save'));
    if (els.closeMapsBtn) els.closeMapsBtn.addEventListener('click', () => { els.mapsModal.hidden = true; });
    if (els.createMapBtn) els.createMapBtn.addEventListener('click', createNewMap);
    if (els.saveAsNewBtn) els.saveAsNewBtn.addEventListener('click', saveCurrentAsNewMap);
    if (els.saveAsBtn) els.saveAsBtn.addEventListener('click', saveCurrentAsSaved);
    if (els.copyMapsJsonBtn) els.copyMapsJsonBtn.addEventListener('click', copyMapsJsonForDebug);
    document.querySelectorAll('[data-close-maps]').forEach((button) => {
      button.addEventListener('click', () => { els.mapsModal.hidden = true; });
    });
    els.saveSiteBtn.addEventListener('click', saveToSite);
    els.resetSiteBtn.addEventListener('click', resetSite);
    els.validateBtn.addEventListener('click', validateAll);
    els.deleteLayerBtn.addEventListener('click', deleteSelectedLayer);
    els.deleteShapeBtn.addEventListener('click', deleteSelectedShape);
    els.applyPointsBtn.addEventListener('click', () => applyPoints('replace'));
    els.appendPointsBtn.addEventListener('click', () => applyPoints('append'));

    els.mouseEditBtn.addEventListener('click', toggleMouseEdit);
    els.addPointModeBtn.addEventListener('click', () => setMouseMode('add'));
    els.deleteVertexBtn.addEventListener('click', deleteVertex);
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Delete') return;
      const target = event.target;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(target.tagName || ''))) return;
      if (!mouseEdit || selectedVertexIndex < 0 || els.deleteVertexBtn.disabled) return;
      event.preventDefault();
      deleteVertex();
    });
    els.snapBtn.addEventListener('click', toggleSnap);
    els.pointsToggleBtn.addEventListener('click', togglePointsPanel);
    if (els.editAllBtn) els.editAllBtn.addEventListener('click', toggleEditAll);

    els.toastClose.addEventListener('click', hideToast);
    els.leaveSaveBtn.addEventListener('click', leaveSaveAndGo);
    els.leaveDiscardBtn.addEventListener('click', leaveDiscard);
    els.leaveCancelBtn.addEventListener('click', hideLeaveModal);
    document.querySelectorAll('[data-close-leave]').forEach((button) => {
      button.addEventListener('click', hideLeaveModal);
    });
    document.addEventListener('click', handleNavigationClick);
    window.addEventListener('beforeunload', (event) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    });

    els.shapeSelect.addEventListener('change', () => {
      selectedShapeIndex = Number(els.shapeSelect.value) || 0;
      selectedVertexIndex = -1;
      selectedPointIndices.clear();
      renderShapeEditor();
      renderVertexMarkers();
      updateMouseControls();
    });
    if (els.selectPointsBtn) {
      els.selectPointsBtn.addEventListener('click', () => {
        if (!mouseEdit) toggleMouseEdit();
        setMouseMode('link');
      });
    }
    if (els.deleteLineBtn) {
      els.deleteLineBtn.addEventListener('click', () => {
        if (!mouseEdit) toggleMouseEdit();
        setMouseMode('unlink');
      });
    }
    if (els.moveAllBtn) {
      els.moveAllBtn.addEventListener('click', () => {
        if (!mouseEdit) toggleMouseEdit();
        setMouseMode('move');
      });
    }
    if (els.linkPointsBtn) els.linkPointsBtn.addEventListener('click', linkSelectedPoints);
    if (els.clearPointSelectionBtn) {
      els.clearPointSelectionBtn.addEventListener('click', () => {
        selectedPointIndices.clear();
        renderShapeEditor();
        renderVertexMarkers();
      });
    }
    if (els.deleteCheckedShapesBtn) els.deleteCheckedShapesBtn.addEventListener('click', deleteCheckedShapes);

    const editorFields = [
      'layerName', 'layerShortName', 'layerYearFrom', 'layerYearTo',
      'layerModernArea', 'layerColor', 'layerFill'
    ];
    editorFields.forEach((id) => {
      els[id].addEventListener('change', updateLayerFromEditor);
      els[id].addEventListener('input', updateLayerFromEditor);
    });
    els.layerRole.addEventListener('change', updateLayerFromEditor);

   // seedDefaultMaps();
    loadEditorMapId();
    loadState();
    if (!state.layers.length) {
      const loaded = loadPublishedIntoEditor();
      if (!loaded && window.ARCHIVE_1789) {
        loadArchive(window.ARCHIVE_1789, 'Текущая карта 1789');
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* ignore */ }
      }
    }
    loadUiSettings();
    initSplitters();
    dirty = false;
    updateCurrentMapInfo();
    if (authGet() === '1') showWorkspace();
  }

  function showWorkspace() {
    els.loginView.hidden = true;
    els.workspace.hidden = false;
    els.logout.hidden = false;
    if (!map && window.EvaMaps) initMap();
    applyUiSettings();
    renderAll();
    fitPreviewToLayers();
    updateCurrentMapInfo();
  }

  function initMap() {
    map = EvaMaps.create('previewMap', {
      center: [37, 59.3],
      zoom: 6,
      minZoom: 4,
      maxZoom: 14,
      theme: 'light',
      zoomControl: true,
      scaleControl: true,
      keyboard: true
    });
    window.__adminMap = map;
    map.on('click', handleMapClick);
  }

  function replacePreview(layer) {
    if (previewSlot.current) previewSlot.current.remove();
    previewSlot.current = layer;
    if (layer) {
      layer.addTo(map);
      if (typeof layer.onRender === 'function') layer.onRender(map.transform);
    }
  }

  function fitPreviewToLayers() {
    if (!map || typeof map.fitBounds !== 'function') return;
    let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
    state.layers.forEach((layer) => {
      if (layer.role === 'ignored') return;
      layer.shapes.forEach((shape) => {
        (shape.points || []).forEach((point) => {
          if (!Array.isArray(point) || point.length < 2) return;
          const lng = Number(point[0]);
          const lat = Number(point[1]);
          if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
          if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return;
          west = Math.min(west, lng);
          east = Math.max(east, lng);
          south = Math.min(south, lat);
          north = Math.max(north, lat);
        });
      });
    });
    if (!Number.isFinite(west) || !Number.isFinite(south)) return;
    try {
      map.fitBounds([[west, south], [east, north]], { padding: 24 });
      if (map.getZoom() > 11) map.setZoom(11);
    } catch (error) {
      console.warn('Не удалось подогнать карту по загруженным слоям', error);
    }
  }

  function round5(value) { return Math.round(value * 100000) / 100000; }

  const EARTH_RADIUS = 6378137;
  function isValidLngLat(lng, lat) {
    return Number.isFinite(lng) && Number.isFinite(lat) && lng >= -180 && lng <= 180 && lat >= -85 && lat <= 85;
  }

  function webMercatorToLngLat(x, y) {
    const lng = (x / EARTH_RADIUS) * 180 / Math.PI;
    const lat = Math.atan(Math.sinh(y / EARTH_RADIUS)) * 180 / Math.PI;
    return [lng, lat];
  }

  // Файлы бывают в градусах, в градусах × 1e6 и в метрах Web Mercator.
  // Возвращаем [долгота, широта] независимо от того, как записаны числа.
  function decodeCoordinate(rawX, rawY) {
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return null;
    const absX = Math.abs(rawX);
    const absY = Math.abs(rawY);

    if (absX >= 1e7 && absY >= 1e7) {
      const lng = rawX / 1e6;
      const lat = rawY / 1e6;
      if (isValidLngLat(lng, lat)) return [round5(lng), round5(lat)];
    }

    if (isValidLngLat(rawX, rawY)) return [round5(rawX), round5(rawY)];

    const converted = webMercatorToLngLat(rawX, rawY);
    if (isValidLngLat(converted[0], converted[1])) return [round5(converted[0]), round5(converted[1])];
    return null;
  }

  function countShapePoints(shapes) {
    return (shapes || []).reduce((sum, shape) => sum + ((shape && shape.points && shape.points.length) || 0), 0);
  }

  // В бинарных MapInfo-слоях служебные заголовки секций тоже похожи на пары чисел.
  // Отбрасываем их по региону проекта: Новгород и соседние уезды — это 20–50° в.д., 50–70° с.ш.
  function isMapInfoPoint(point) {
    return !!point && point[0] >= 20 && point[0] <= 50 && point[1] >= 50 && point[1] <= 70;
  }

  function samePoint(a, b) { return a[0] === b[0] && a[1] === b[1]; }
  function isClosedRing(points) {
    return points.length > 2 && samePoint(points[0], points[points.length - 1]);
  }
  function dedupe(points) {
    const result = [];
    points.forEach((point) => {
      if (!result.length || !samePoint(point, result[result.length - 1])) result.push(point);
    });
    return result;
  }
  function closeRing(points) {
    if (points.length < 3 || samePoint(points[0], points[points.length - 1])) return points.slice();
    return points.concat([points[0]]);
  }
  function distanceToSegmentSq(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lengthSq : 0;
    t = Math.max(0, Math.min(1, t));
    const ex = px - (ax + t * dx);
    const ey = py - (ay + t * dy);
    return ex * ex + ey * ey;
  }

  // Вставляет точку в ближайший отрезок фигуры, а не в конец списка.
  // Для замкнутого кольца последняя точка — это дубль первой, поэтому
  // вставка между предпоследней и последней точкой тоже работает корректно.
  function insertPointIntoShape(shape, point) {
    const points = shape.points || [];
    const existing = points.findIndex((candidate) => samePoint(candidate, point));
    if (existing >= 0) return existing;

    if (points.length < 2) {
      points.push(point);
      return points.length - 1;
    }

    const scaleLng = (lat) => Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    const px = point[0] * scaleLng(point[1]);
    const py = point[1];
    let insertAt = points.length - 1;
    let bestDistance = Infinity;

    for (let index = 0; index < points.length - 1; index += 1) {
      const a = points[index];
      const b = points[index + 1];
      const scale = scaleLng((a[1] + b[1]) / 2);
      const distance = distanceToSegmentSq(
        px, py,
        a[0] * scale, a[1],
        b[0] * scale, b[1]
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        insertAt = index + 1;
      }
    }

    points.splice(insertAt, 0, point);
    return insertAt;
  }
  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }
  function uid() { return 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function selectedLayer() {
    return state.layers.find((layer) => layer.id === selectedLayerId) || null;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      dirty = true;
    } catch (error) {
      console.warn('Не удалось сохранить слои в localStorage', error);
    }
  }

  function markClean() { dirty = false; }

  function showToast(message, duration) {
    if (!els.toast || !els.toastText) return;
    window.clearTimeout(toastTimer);
    els.toastText.textContent = message;
    els.toast.hidden = false;
    toastTimer = window.setTimeout(hideToast, duration || 4000);
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    if (els.toast) els.toast.hidden = true;
  }

  function showLeaveModal() {
    if (els.leaveModal) els.leaveModal.hidden = false;
  }

  function hideLeaveModal() {
    if (els.leaveModal) els.leaveModal.hidden = true;
    pendingHref = null;
  }

  function leaveSaveAndGo() {
    saveToSite();
    const href = pendingHref;
    hideLeaveModal();
    if (href && !dirty) window.location.href = href;
  }

  function leaveDiscard() {
    const href = pendingHref;
    markClean();
    hideLeaveModal();
    if (href) window.location.href = href;
  }

  function handleNavigationClick(event) {
    if (!dirty) return;
    const link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!link || link.hasAttribute('download') || link.target === '_blank') return;
    const href = link.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(blob:|data:|mailto:|tel:)/i.test(href)) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.href === window.location.href) return;
    event.preventDefault();
    pendingHref = url.href;
    showLeaveModal();
  }

  function snapThreshold(lat) {
    const zoom = map && typeof map.getZoom === 'function' ? map.getZoom() : 6;
    const radians = lat * Math.PI / 180;
    const metersPerPixel = 156543.03392 * Math.cos(radians) / Math.pow(2, zoom);
    const meters = SNAP_PIXELS * metersPerPixel;
    const latDeg = meters / 111320;
    const lngDeg = meters / (111320 * Math.max(0.2, Math.cos(radians)));
    return { lat: Math.max(latDeg, 1e-6), lng: Math.max(lngDeg, 1e-6) };
  }

  function collectSnapTargets(layerId, shapeIndex) {
    const targets = [];
    state.layers.forEach((layer) => {
      layer.shapes.forEach((shape, index) => {
        if (layer.id === layerId && index === shapeIndex) return;
        (shape.points || []).forEach((point) => {
          if (Array.isArray(point) && point.length >= 2) targets.push(point);
        });
      });
    });
    return targets;
  }

  function findSnapTarget(point) {
    if (!snapEnabled || !snapTargets.length || !Array.isArray(point)) return null;
    const threshold = snapThreshold(point[1]);
    let best = null;
    let bestDistance = Infinity;
    snapTargets.forEach((candidate) => {
      const dx = (candidate[0] - point[0]) / threshold.lng;
      const dy = (candidate[1] - point[1]) / threshold.lat;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance <= 1 && distance < bestDistance) {
        bestDistance = distance;
        best = candidate;
      }
    });
    return best ? [round5(best[0]), round5(best[1])] : null;
  }

  function toggleSnap() {
    snapEnabled = !snapEnabled;
    snapTargets = [];
    els.snapBtn.classList.toggle('is-active', snapEnabled);
    updateMouseControls();
  }

  function togglePointsPanel() {
    const show = els.pointsPanel.hidden;
    els.pointsPanel.hidden = !show;
    els.pointsToggleBtn.classList.toggle('is-active', show);
    if (show) renderShapeEditor();
    updateMouseControls();
  }

  function toggleEditAll() {
    if (!mouseEdit) toggleMouseEdit();
    if (editAllShapes && (mouseMode === 'link' || mouseMode === 'unlink' || mouseMode === 'move')) {
      mouseMode = null;
    }
    editAllShapes = !editAllShapes;
    updateMouseControls();
    renderVertexMarkers();
    showToast(editAllShapes
      ? 'Показаны все точки выбранного слоя. Клик по точке выбирает фигуру.'
      : 'Показаны точки только выбранной фигуры.', 3500);
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.layers)) state = saved;
    } catch (error) {
      console.warn('Не удалось загрузить слои из localStorage', error);
    }
    if (state.layers.length) selectedLayerId = state.layers[0].id;
  }

  function guessRole(name) {
    const lower = String(name).toLowerCase();
    if (lower.indexOf('границ') >= 0 || lower.indexOf('граница') >= 0 ||
        lower.indexOf('гран') >= 0 || lower.indexOf('boundary') >= 0) return 'boundary';
    if (lower.indexOf('подпис') >= 0 || lower.indexOf('label') >= 0) return 'patch';
    // Районы после 1926 года часто называют просто по городу («Боровичи»,
    // «Валдай»). Импортированные замкнутые области должны быть контурами
    // поиска, а не просто правками на карте.
    return 'uezd';
  }

  function prettyName(name) {
    let result = String(name).replace(/\.(map|id|dat|tab|json|geojson|txt)$/i, '').replace(/_/g, ' ');
    result = result.replace(/ уезд\b/i, ' уезд');
    return result.charAt(0).toUpperCase() + result.slice(1);
  }

  function normalizeLayer(layer) {
    const role = layer.role || 'patch';
    const style = ROLE_STYLE[role] || ROLE_STYLE.patch;
    return {
      id: layer.id || uid(),
      sourceName: layer.sourceName || layer.name || 'Слой',
      name: layer.name || layer.sourceName || 'Слой',
      shortName: layer.shortName || layer.name || layer.sourceName || 'Слой',
      role: role,
      modernArea: layer.modernArea || '',
      yearFrom: Number.isFinite(layer.yearFrom) ? layer.yearFrom : 1789,
      yearTo: Number.isFinite(layer.yearTo) ? layer.yearTo : 1919,
      color: layer.color || style.color,
      fill: layer.fill || style.fill,
      label: layer.label,
      shapes: Array.isArray(layer.shapes) ? layer.shapes : []
    };
  }

  function addLayer(layer) {
    const normalized = normalizeLayer(layer);
    const oldIndex = state.layers.findIndex((item) => item.sourceName === normalized.sourceName);
    if (oldIndex >= 0) state.layers.splice(oldIndex, 1);
    state.layers.push(normalized);
    selectedLayerId = normalized.id;
    selectedShapeIndex = 0;
    selectedVertexIndex = -1;
    renderAll();
    saveState();
  }

  function addEmptyLayer() {
    addLayer({
      sourceName: 'Новый слой ' + (state.layers.length + 1),
      name: 'Новый слой ' + (state.layers.length + 1),
      role: 'patch',
      shapes: [{ type: 'polyline', points: [] }]
    });
  }

  function deleteSelectedLayer() {
    const layer = selectedLayer();
    if (!layer) return;
    if (!window.confirm('Удалить слой «' + layer.name + '»?')) return;
    state.layers = state.layers.filter((item) => item.id !== layer.id);
    selectedLayerId = state.layers.length ? state.layers[0].id : null;
    selectedShapeIndex = 0;
    selectedVertexIndex = -1;
    renderAll();
    saveState();
  }

  function deleteSelectedShape() {
    const layer = selectedLayer();
    if (!layer || !layer.shapes.length) return;
    layer.shapes.splice(selectedShapeIndex, 1);
    selectedShapeIndex = Math.max(0, Math.min(selectedShapeIndex, layer.shapes.length - 1));
    selectedVertexIndex = -1;
    renderAll();
    saveState();
  }

  function parsePointsText(text) {
    const groups = [];
    let current = [];
    String(text || '').split(/\r?\n/).forEach((line) => {
      if (!line.trim()) {
        if (current.length) groups.push(current);
        current = [];
        return;
      }
      const numbers = (line.match(/-?\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?/g) || [])
        .map((value) => Number(value.replace(',', '.')));
      for (let i = 0; i + 1 < numbers.length; i += 2) {
        const point = decodeCoordinate(numbers[i], numbers[i + 1]);
        if (point) current.push(point);
      }
    });
    if (current.length) groups.push(current);
    return groups.filter((group) => group.length >= 2);
  }

  function pointsToText(points) {
    return (points || []).map((point) => point[0] + ' ' + point[1]).join('\n');
  }

  function applyPoints(mode) {
    const layer = selectedLayer();
    if (!layer) return;
    const groups = parsePointsText(els.pointsText.value);
    if (!groups.length) {
      window.alert('\u041d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e \u043d\u0438 \u043e\u0434\u043d\u043e\u0439 \u043f\u0430\u0440\u044b \u043a\u043e\u043e\u0440\u0434\u0438\u043d\u0430\u0442. \u0424\u043e\u0440\u043c\u0430\u0442 \u0441\u0442\u0440\u043e\u043a\u0438: \u0434\u043e\u043b\u0433\u043e\u0442\u0430 \u0448\u0438\u0440\u043e\u0442\u0430. \u041f\u0443\u0441\u0442\u0430\u044f \u0441\u0442\u0440\u043e\u043a\u0430 \u2014 \u043d\u043e\u0432\u0430\u044f \u0444\u0438\u0433\u0443\u0440\u0430.');
      return;
    }
    if (!layer.shapes.length) layer.shapes.push({ type: layer.role === 'uezd' ? 'region' : 'polyline', points: [] });
    const shape = layer.shapes[selectedShapeIndex];
    if (mode === 'append') {
      const all = groups.reduce((acc, group) => acc.concat(group), []);
      shape.points = dedupe(shape.points.concat(all));
      if (shape.type === 'region' && shape.points.length > 2) shape.points = closeRing(shape.points);
    } else if (groups.length > 1) {
      layer.shapes = groups.map((group) => ({ type: shape.type, points: group.slice() }));
      selectedShapeIndex = 0;
    } else {
      shape.points = dedupe(groups[0]);
      if (shape.type === 'region' && shape.points.length > 2) shape.points = closeRing(shape.points);
    }
    selectedVertexIndex = -1;
    selectedPointIndices.clear();
    renderAll();
    saveState();
  }

  function parseMapInfo(mapBuffer, idBuffer, sourceName) {
    const mapView = new DataView(mapBuffer);
    const idView = new DataView(idBuffer);
    const count = Math.floor(idBuffer.byteLength / 4);
    const shapes = [];

    for (let i = 0; i < count; i += 1) {
      const offset = idView.getInt32(i * 4, true);
      if (offset < 0 || offset + 10 > mapBuffer.byteLength) continue;
      const type = mapView.getUint8(offset);
      // Текстовые подписи и прямоугольники не являются контурами — их заголовки
      // давали фиктивные точки вроде (-112, 112) и растягивали карту.
      if (type === 7 || type === 13 || type === 16 || type === 17) continue;
      const pointer = mapView.getInt32(offset + 5, true);
      const size = mapView.getInt32(offset + 9, true);
      if (pointer < 0 || size < 8 || pointer + size > mapBuffer.byteLength) continue;
      const intsCount = Math.floor(size / 4);
      const start = type === 14 ? 6 : 0;
      const points = [];

      for (let k = start; k + 1 < intsCount; k += 2) {
        const rawX = mapView.getInt32(pointer + k * 4, true);
        const rawY = mapView.getInt32(pointer + (k + 1) * 4, true);
        const point = decodeCoordinate(rawX, rawY);
        if (isMapInfoPoint(point)) points.push(point);
      }

      if (points.length >= 2) shapes.push({ type: type === 14 ? 'region' : 'polyline', points: points });
    }

    if (shapes.length) {
      addLayer({
        sourceName: sourceName,
        name: prettyName(sourceName),
        role: guessRole(sourceName),
        shapes: shapes
      });
    }
    return shapes;
  }

  function extractGeoJsonGeometry(geometry) {
    const shapes = [];
    if (!geometry) return shapes;
    const type = geometry.type;
    const coordinates = geometry.coordinates || [];
    if (type === 'Polygon') {
      coordinates.forEach((ring) => {
        const points = ring.map((pair) => [round5(pair[0]), round5(pair[1])]);
        if (points.length >= 3) shapes.push({ type: 'region', points: dedupe(points) });
      });
    } else if (type === 'MultiPolygon') {
      coordinates.forEach((polygon) => polygon.forEach((ring) => {
        const points = ring.map((pair) => [round5(pair[0]), round5(pair[1])]);
        if (points.length >= 3) shapes.push({ type: 'region', points: dedupe(points) });
      }));
    } else if (type === 'LineString') {
      const points = coordinates.map((pair) => [round5(pair[0]), round5(pair[1])]);
      if (points.length >= 2) shapes.push({ type: 'polyline', points: dedupe(points) });
    } else if (type === 'MultiLineString') {
      coordinates.forEach((line) => {
        const points = line.map((pair) => [round5(pair[0]), round5(pair[1])]);
        if (points.length >= 2) shapes.push({ type: 'polyline', points: dedupe(points) });
      });
    }
    return shapes;
  }

  function parseGeoJson(text, sourceName) {
    let json;
    try { json = JSON.parse(text); } catch (error) { throw new Error('Некорректный JSON'); }
    const features = json.type === 'FeatureCollection' ? json.features : [json];
    const shapes = [];
    let props = {};
    features.forEach((feature) => {
      const extracted = extractGeoJsonGeometry(feature.geometry || feature);
      extracted.forEach((shape) => shapes.push(shape));
      if (!Object.keys(props).length && feature.properties) props = feature.properties;
    });
    if (!shapes.length) return 0;
    const name = props.name || props.name_ru || prettyName(sourceName);
    addLayer({
      sourceName: sourceName,
      name: name,
      shortName: props.shortName || props.short_name || name,
      role: props.kind === 'boundary' ? 'boundary' : (guessRole(name) === 'uezd' ? 'uezd' : 'patch'),
      modernArea: props.modernArea || props.modern_area || '',
      yearFrom: Number(props.yearFrom) || 1789,
      yearTo: Number(props.yearTo) || 1919,
      shapes: shapes
    });
    return shapes.length;
  }

  async function handleFiles(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    // Импорт папки — это новые данные, а не правка встроенной карты.
    // Иначе «Сохранить на сайте» перезапишет map_builtin_1919_1926,
    // и seedDefaultMaps при следующем старте «восстановит» её из файла —
    // появится карта, которую пользователь не создавал.
    const current = getEditorMapItem();
    if (!current || current.builtIn) {
      saveEditorMapId(null);
      try { localStorage.removeItem(ACTIVE_KEY); } catch (error) { /* file:// */ }
    }

    state = { layers: [] };
    selectedLayerId = null;
    selectedShapeIndex = 0;
    selectedVertexIndex = -1;
    mouseMode = null;
    snapTargets = [];
    editAllShapes = false;
    const buffers = {};
    const texts = {};

    for (const file of files) {
      const key = (file.webkitRelativePath || file.name).toLowerCase();
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.map') || lower.endsWith('.id')) buffers[key] = await file.arrayBuffer();
      else if (lower.endsWith('.json') || lower.endsWith('.geojson') || lower.endsWith('.txt')) texts[key] = await file.text();
    }

    const report = [];
    for (const file of files) {
      const key = (file.webkitRelativePath || file.name).toLowerCase();
      const lower = file.name.toLowerCase();
      try {
        if (lower.endsWith('.map')) {
          const base = lower.slice(0, -4);
          const idKey = key.slice(0, -4) + '.id';
          if (!buffers[idKey]) {
            report.push(file.name + ': нет парного .id — пропущен');
            continue;
          }
          const shapes = parseMapInfo(buffers[key], buffers[idKey], base);
          report.push(file.name + ': фигур ' + shapes.length + ', точек ' + countShapePoints(shapes));
        } else if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
          const count = parseGeoJson(texts[key], file.name);
          report.push(file.name + ': фигур ' + count);
        } else if (lower.endsWith('.txt')) {
          const groups = parsePointsText(texts[key]);
          const total = groups.reduce((sum, group) => sum + group.length, 0);
          if (groups.length) {
            addLayer({
              sourceName: file.name,
              name: prettyName(file.name),
              role: guessRole(file.name),
              shapes: groups.map((group) => ({ type: 'polyline', points: group }))
            });
          }
          report.push(file.name + ': точек ' + total + ', фигур ' + groups.length);
        }
      } catch (error) {
        report.push(file.name + ': ошибка — ' + error.message);
      }
    }

    report.push('Итого: файлов ' + files.length + ', слоёв ' + state.layers.length +
      '. Это одна карта — сохраните её кнопкой «Сохранить на сайте».');

    event.target.value = '';
    setValidation(report.length ? report : ['Файлы не распознаны.']);
    renderAll();
    fitPreviewToLayers();
    saveState();
    updateCurrentMapInfo();
  }

  function renderAll() {
    renderLayerList();
    renderLayerEditor();
    renderShapeEditor();
    renderPreview();
    renderVertexMarkers();
    updateMouseControls();
  }

  function renderLayerList() {
    els.layerList.innerHTML = '';
    if (!state.layers.length) {
      const empty = document.createElement('div');
      empty.className = 'validation-ok';
      empty.textContent = 'Слоёв пока нет. Загрузите файлы или создайте слой.';
      els.layerList.appendChild(empty);
      return;
    }
    state.layers.forEach((layer) => {
      const item = document.createElement('div');
      item.className = 'layer-item' + (layer.id === selectedLayerId ? ' is-active' : '');
      item.addEventListener('click', () => {
        selectedLayerId = layer.id;
        selectedShapeIndex = 0;
        selectedVertexIndex = -1;
        renderAll();
      });

      const name = document.createElement('span');
      name.className = 'layer-name';
      name.textContent = layer.name;
      const role = document.createElement('span');
      role.className = 'layer-role';
      role.textContent = (ROLE_STYLE[layer.role] || {}).label || layer.role;
      const count = document.createElement('span');
      count.className = 'layer-role';
      count.textContent = layer.shapes.length;
      item.appendChild(name);
      item.appendChild(role);
      item.appendChild(count);
      els.layerList.appendChild(item);
    });
  }

  function renderLayerEditor() {
    const layer = selectedLayer();
    els.layerEditor.hidden = !layer;
    if (!layer) return;
    els.layerName.value = layer.name;
    els.layerRole.value = layer.role;
    els.layerShortName.value = layer.shortName;
    els.layerYearFrom.value = String(layer.yearFrom);
    els.layerYearTo.value = String(layer.yearTo);
    els.layerModernArea.value = layer.modernArea;
    els.layerColor.value = /^#[0-9a-f]{6}$/i.test(layer.color) ? layer.color : '#a63e30';
    els.layerFill.value = /^#[0-9a-f]{6}$/i.test(layer.fill) ? layer.fill : '#d8b184';
  }

  function updateLayerFromEditor() {
    const layer = selectedLayer();
    if (!layer) return;
    layer.name = els.layerName.value;
    layer.shortName = els.layerShortName.value;
    layer.role = els.layerRole.value;
    layer.yearFrom = Number(els.layerYearFrom.value) || 1789;
    layer.yearTo = Number(els.layerYearTo.value) || 1919;
    layer.modernArea = els.layerModernArea.value;
    layer.color = els.layerColor.value;
    layer.fill = els.layerFill.value;
    renderLayerList();
    renderPreview();
    renderVertexMarkers();
    updateMouseControls();
    saveState();
  }

  function updateSelectedPointsCount() {
    if (els.selectedPointsCount) {
      els.selectedPointsCount.textContent = 'Выбрано: ' + selectedPointIndices.size;
    }
  }

  function renderPointChecklist(shape) {
    if (!els.pointChecklist) return;
    els.pointChecklist.textContent = '';
    const points = shape && shape.points ? shape.points : [];
    const valid = new Set(points.map((item, index) => index));
    Array.from(selectedPointIndices).forEach((index) => {
      if (!valid.has(index)) selectedPointIndices.delete(index);
    });
    if (!points.length) {
      const empty = document.createElement('span');
      empty.className = 'point-empty';
      empty.textContent = 'В этой фигуре пока нет точек.';
      els.pointChecklist.appendChild(empty);
    } else {
      points.forEach((point, index) => {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = selectedPointIndices.has(index);
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selectedPointIndices.add(index);
          else selectedPointIndices.delete(index);
          updateSelectedPointsCount();
          renderVertexMarkers();
        });
        const text = document.createElement('span');
        text.textContent = 'Точка ' + (index + 1) + ': ' + point[0] + ' ' + point[1];
        label.appendChild(checkbox);
        label.appendChild(text);
        els.pointChecklist.appendChild(label);
      });
    }
    updateSelectedPointsCount();
  }

  function renderShapeChecklist(layer) {
    if (!els.shapeChecklist) return;
    els.shapeChecklist.textContent = '';
    const shapes = layer && layer.shapes ? layer.shapes : [];
    const valid = new Set(shapes.map((item, index) => index));
    Array.from(checkedShapeIndices).forEach((index) => {
      if (!valid.has(index)) checkedShapeIndices.delete(index);
    });
    if (!shapes.length) {
      const empty = document.createElement('span');
      empty.className = 'point-empty';
      empty.textContent = 'В слое пока нет линий.';
      els.shapeChecklist.appendChild(empty);
      return;
    }
    shapes.forEach((shape, index) => {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = checkedShapeIndices.has(index);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) checkedShapeIndices.add(index);
        else checkedShapeIndices.delete(index);
      });
      const text = document.createElement('span');
      const kind = shape.type === 'region' ? 'фигура' : 'линия';
      text.textContent = (index + 1) + '. ' + kind + ' · ' + (shape.points || []).length + ' точек';
      label.appendChild(checkbox);
      label.appendChild(text);
      els.shapeChecklist.appendChild(label);
    });
  }

  function applyLineAction() {
    const layer = selectedLayer();
    if (!layer) return;
    const shape = layer.shapes[selectedShapeIndex];
    if (!shape || !shape.points || shape.points.length < 2) return;
    const indices = Array.from(selectedPointIndices).sort((a, b) => a - b);
    if (indices.length !== 2) return;
    const firstIndex = indices[0];
    const lastIndex = indices[1];
    const points = shape.points;
    const cleanup = () => {
      selectedPointIndices.clear();
      selectedVertexIndex = -1;
      renderAll();
      saveState();
    };
    if (mouseMode === 'unlink') {
      if (shape.type !== 'polyline') {
        cleanup();
        showToast('\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u043b\u0438\u043d\u0438\u044e, \u0430 \u043d\u0435 \u043e\u0431\u043b\u0430\u0441\u0442\u044c.', 2500);
        return;
      }
      const pieces = [];
      if (isClosedRing(points)) {
        const rest = points.slice(lastIndex).concat(points.slice(1, firstIndex + 1));
        if (rest.length >= 2) pieces.push({ type: 'polyline', points: rest });
      } else {
        const left = points.slice(0, firstIndex + 1);
        const right = points.slice(lastIndex);
        if (left.length >= 2) pieces.push({ type: 'polyline', points: left });
        if (right.length >= 2) pieces.push({ type: 'polyline', points: right });
      }
      if (!pieces.length) {
        cleanup();
        showToast('\u041d\u0435\u043b\u044c\u0437\u044f \u0443\u0434\u0430\u043b\u0438\u0442\u044c \u0442\u0430\u043a\u043e\u0439 \u0443\u0447\u0430\u0441\u0442\u043e\u043a.', 2500);
        return;
      }
      layer.shapes.splice(selectedShapeIndex, 1, ...pieces);
      cleanup();
      showToast('\u0423\u0447\u0430\u0441\u0442\u043e\u043a \u043b\u0438\u043d\u0438\u0438 \u0443\u0434\u0430\u043b\u0451\u043d.', 2500);
      return;
    }
    layer.shapes.push({ type: 'polyline', points: [points[firstIndex].slice(), points[lastIndex].slice()] });
    selectedShapeIndex = layer.shapes.length - 1;
    cleanup();
    showToast('\u041b\u0438\u043d\u0438\u044f \u0434\u043e\u0431\u0430\u0432\u043b\u0435\u043d\u0430.', 2500);
  }

  function linkSelectedPoints() {
    const layer = selectedLayer();
    const shape = layer && layer.shapes[selectedShapeIndex];
    const points = shape && shape.points ? shape.points : [];
    const indices = Array.from(selectedPointIndices)
      .filter((index) => index >= 0 && index < points.length)
      .sort((a, b) => a - b);
    if (indices.length < 2) {
      window.alert('Выберите хотя бы две точки, чтобы связать их линией.');
      return;
    }
    layer.shapes.push({
      type: 'polyline',
      points: indices.map((index) => points[index].slice())
    });
    selectedShapeIndex = layer.shapes.length - 1;
    selectedVertexIndex = -1;
    selectedPointIndices.clear();
    renderAll();
    saveState();
    showToast('Линия из ' + indices.length + ' точек добавлена.', 3500);
  }

  function deleteCheckedShapes() {
    const layer = selectedLayer();
    if (!layer || !checkedShapeIndices.size) {
      window.alert('Отметьте линии, которые нужно удалить.');
      return;
    }
    const indices = Array.from(checkedShapeIndices).sort((a, b) => b - a);
    indices.forEach((index) => {
      if (index >= 0 && index < layer.shapes.length) layer.shapes.splice(index, 1);
    });
    const removed = indices.length;
    checkedShapeIndices.clear();
    selectedPointIndices.clear();
    selectedShapeIndex = Math.max(0, Math.min(selectedShapeIndex, layer.shapes.length - 1));
    selectedVertexIndex = -1;
    renderAll();
    saveState();
    showToast('Удалено линий: ' + removed + '.', 3500);
  }

  function renderShapeEditor() {
    const layer = selectedLayer();
    els.shapeSelect.innerHTML = '';
    if (!layer || !layer.shapes.length) {
      els.pointsText.value = '';
      renderPointChecklist(null);
      renderShapeChecklist(layer);
      updateSelectedPointsCount();
      return;
    }
    selectedShapeIndex = Math.max(0, Math.min(selectedShapeIndex, layer.shapes.length - 1));
    layer.shapes.forEach((shape, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = 'Фигура ' + (index + 1) + ' · ' + shape.points.length + ' точек';
      els.shapeSelect.appendChild(option);
    });
    els.shapeSelect.value = String(selectedShapeIndex);
    els.pointsText.value = pointsToText(layer.shapes[selectedShapeIndex].points);
    renderPointChecklist(layer.shapes[selectedShapeIndex]);
    renderShapeChecklist(layer);
    updateSelectedPointsCount();
  }

  function renderPreview() {
    if (!map) return;
    const layers = [];
    state.layers.forEach((layer) => {
      if (layer.role === 'ignored') return;
      const isBoundary = layer.role === 'boundary';
      const isPatch = layer.role === 'patch';
      const color = isBoundary ? '#000000' : (isPatch ? '#7d2f24' : layer.color);
      const fill = layer.fill;
      const weight = isBoundary ? 9 : (isPatch ? 4 : 2);

      layer.shapes.forEach((shape, shapeIndex) => {
        const points = shape.points || [];
        if (points.length < 2) return;
        const selectShape = () => {
          if (!mouseEdit || mouseMode === 'add' || mouseMode === 'create') return;
          selectedLayerId = layer.id;
          selectedShapeIndex = shapeIndex;
          selectedVertexIndex = -1;
          selectedPointIndices.clear();
          checkedShapeIndices.clear();
          renderAll();
          showToast('\u0424\u0438\u0433\u0443\u0440\u0430 \u0432\u044b\u0431\u0440\u0430\u043d\u0430 \u0434\u043b\u044f \u043f\u0440\u0430\u0432\u043a\u0438.', 1800);
        };
        if (shape.type === 'region') {
          const polygon = EvaMaps.polygon([closeRing(points)], {
            color: color, weight: weight, opacity: 1,
            fillColor: fill, fillOpacity: layer.role === 'uezd' ? 0.18 : 0.08,
            interactive: mouseEdit, clickable: mouseEdit
          });
          polygon.on('click', selectShape);
          layers.push(polygon);
        } else {
          const line = EvaMaps.polyline(points, {
            color: color, weight: weight, opacity: 1,
            interactive: mouseEdit, clickable: mouseEdit
          });
          line.on('click', selectShape);
          layers.push(line);
        }
      });
    });
    replacePreview(layers.length ? EvaMaps.layerGroup(layers) : null);
  }

  function attachMoveDrag(marker, layer) {
    marker.on('dragstart', () => {
      moveStart = marker.getLngLat().slice();
      moveOriginal = layer.shapes.map((item) => item.points.map((p) => p.slice()));
    });
    marker.on('drag', () => {
      const lngLat = marker.getLngLat();
      if (!Array.isArray(lngLat) || lngLat.length < 2 || !moveStart || !moveOriginal) return;
      const dx = lngLat[0] - moveStart[0];
      const dy = lngLat[1] - moveStart[1];
      layer.shapes.forEach((item, shapeIdx) => {
        if (!moveOriginal[shapeIdx]) return;
        item.points = moveOriginal[shapeIdx].map((p) => [round5(p[0] + dx), round5(p[1] + dy)]);
      });
      if (layer.shapes[selectedShapeIndex]) {
        els.pointsText.value = pointsToText(layer.shapes[selectedShapeIndex].points);
      }
      renderPreview();
    });
    marker.on('dragend', () => {
      moveStart = null;
      moveOriginal = null;
      saveState();
      renderVertexMarkers();
    });
  }

  function renderVertexMarkers() {
    if (vertexSlot.current) {
      vertexSlot.current.remove();
      vertexSlot.current = null;
    }
    if (moveHandleSlot.current) {
      moveHandleSlot.current.remove();
      moveHandleSlot.current = null;
    }
    vertexMarkers = [];
    if (!map || !mouseEdit) return;

    const layer = selectedLayer();
    if (!layer || !layer.shapes.length) return;

    if (mouseMode === 'move') {
      const allPoints = layer.shapes.reduce((acc, item) => acc.concat(item.points || []), []);
      if (!allPoints.length) return;
      const center = [
        allPoints.reduce((sum, point) => sum + point[0], 0) / allPoints.length,
        allPoints.reduce((sum, point) => sum + point[1], 0) / allPoints.length
      ];
      const icon = document.createElement('span');
      icon.style.cssText = 'display:block;width:14px;height:14px;box-sizing:border-box;border-radius:50%;background:rgba(37,99,235,.25);border:2px solid #2563eb;cursor:move;';
      const handle = EvaMaps.marker(center, {
        icon: icon,
        hint: 'Перетащите, чтобы переместить весь слой',
        draggable: true,
        keyboard: false,
        zIndexOffset: 1100
      });
      attachMoveDrag(handle, layer);
      handle.addTo(map);
      if (typeof handle.onRender === 'function') handle.onRender(map.transform);
      moveHandleSlot.current = handle;
      return;
    }

    const shapesToShow = editAllShapes
      ? layer.shapes.map((shape, index) => ({ shape: shape, shapeIndex: index }))
      : [{ shape: layer.shapes[selectedShapeIndex], shapeIndex: selectedShapeIndex }];

    shapesToShow.forEach((item) => {
      const shape = item.shape;
      const shapeIndex = item.shapeIndex;
      const points = (shape && shape.points) || [];
      if (!points.length) return;
      const closed = isClosedRing(points);
      const count = closed ? points.length - 1 : points.length;
      const isCurrent = shapeIndex === selectedShapeIndex;
      const prefix = editAllShapes ? 'Ф' + (shapeIndex + 1) + ' ' : '';

      for (let index = 0; index < count; index += 1) {
        const chosen = isCurrent && selectedPointIndices.has(index);
        const active = isCurrent && index === selectedVertexIndex;
        const marker = EvaMaps.marker(points[index], {
          appearance: 'dot',
          color: chosen ? '#16a34a' : (active ? '#2563eb' : '#a63e30'),
          label: chosen ? '\u2713 ' + prefix + (index + 1) : prefix + (index + 1),
          hint: mouseMode === 'link' || mouseMode === 'unlink'
            ? prefix + 'точка ' + (index + 1) + ' · клик — добавить/снять выбор'
            : prefix + 'точка ' + (index + 1) + ' · перетащите мышью',
          draggable: true,
          keyboard: false,
          zIndexOffset: 1000
        });

        marker.on('click', () => {
          selectedShapeIndex = shapeIndex;
          if (mouseMode === 'link' || mouseMode === 'unlink') {
            if (selectedPointIndices.has(index)) selectedPointIndices.delete(index);
            else selectedPointIndices.add(index);
            selectedVertexIndex = index;
            if (selectedPointIndices.size === 2) applyLineAction();
            else renderVertexMarkers();
            return;
          }
          selectedVertexIndex = index;
          renderShapeEditor();
          renderVertexMarkers();
          updateMouseControls();
        });

        marker.on('dragstart', () => {
          snapTargets = collectSnapTargets(layer.id, shapeIndex);
        });

        marker.on('drag', () => {
          const lngLat = marker.getLngLat();
          if (!Array.isArray(lngLat) || lngLat.length < 2) return;
          let point = [round5(lngLat[0]), round5(lngLat[1])];
          const snapped = findSnapTarget(point);
          if (snapped) point = snapped;
          points[index] = point;
          if (closed && index === 0) points[points.length - 1] = points[0].slice();
          if (isCurrent) els.pointsText.value = pointsToText(points);
          renderPreview();
        });

        marker.on('dragend', () => {
          snapTargets = [];
          saveState();
          renderVertexMarkers();
        });

        vertexMarkers.push(marker);
      }
    });

    if (vertexMarkers.length) {
      const group = EvaMaps.layerGroup(vertexMarkers);
      group.addTo(map);
      if (typeof group.onRender === 'function') group.onRender(map.transform);
      vertexSlot.current = group;
    }
  }

  function toggleMouseEdit() {
    mouseEdit = !mouseEdit;
    if (!mouseEdit) mouseMode = null;
    renderVertexMarkers();
    updateMouseControls();
  }

  function setMouseMode(mode) {
    if (!mouseEdit) return;
    if (mode && (mode === 'link' || mode === 'unlink' || mode === 'move') && editAllShapes) {
      editAllShapes = false;
      if (els.editAllBtn) els.editAllBtn.classList.remove('is-active');
    }
    mouseMode = mouseMode === mode ? null : mode;
    updateMouseControls();
    renderVertexMarkers();
  }

  function handleMapClick(event) {
    if (!mouseEdit || !mouseMode) return;
    const lngLat = event && event.lngLat;
    if (!Array.isArray(lngLat) || lngLat.length < 2) return;
    const layer = selectedLayer();
    if (!layer) return;

    let point = [round5(lngLat[0]), round5(lngLat[1])];
    if (mouseMode === 'add') {
      snapTargets = collectSnapTargets(layer.id, selectedShapeIndex);
      const snapped = findSnapTarget(point);
      if (snapped) point = snapped;
      snapTargets = [];
      if (!layer.shapes.length) layer.shapes.push({ type: layer.role === 'uezd' ? 'region' : 'polyline', points: [] });
      let shape = layer.shapes[selectedShapeIndex];
      if (!shape) {
        selectedShapeIndex = 0;
        shape = layer.shapes[0];
      }
      selectedVertexIndex = insertPointIntoShape(shape, point);
      if (shape.type === 'region' && shape.points.length > 2) shape.points = closeRing(shape.points);
    } else if (mouseMode === 'create') {
      const shape = { type: layer.role === 'uezd' ? 'region' : 'polyline', points: [point] };
      layer.shapes.push(shape);
      selectedShapeIndex = layer.shapes.length - 1;
      selectedVertexIndex = 0;
    }

    saveState();
    renderAll();
  }

  function finishShape() {
    if (mouseMode === 'create') {
      const layer = selectedLayer();
      const shape = layer && layer.shapes[selectedShapeIndex];
      if (shape) {
        shape.points = dedupe(shape.points);
        if (shape.type === 'region' && shape.points.length > 2) shape.points = closeRing(shape.points);
        saveState();
      }
    }
    mouseMode = null;
    renderAll();
  }

  function deleteVertex() {
    const layer = selectedLayer();
    if (!layer || !layer.shapes.length || selectedVertexIndex < 0) return;
    const shape = layer.shapes[selectedShapeIndex];
    const points = shape.points || [];
    const closed = isClosedRing(points);
    if (selectedVertexIndex >= points.length) return;

    if (closed && selectedVertexIndex === 0) {
      points.splice(0, 1);
      if (points.length) points[points.length - 1] = points[0].slice();
      if (points.length <= 2) points.pop();
    } else {
      points.splice(selectedVertexIndex, 1);
    }

    selectedVertexIndex = -1;
    saveState();
    renderAll();
  }

  function updateMouseControls() {
    els.mouseEditBtn.classList.toggle('is-active', mouseEdit);
    els.addPointModeBtn.disabled = !mouseEdit;
    els.deleteVertexBtn.disabled = !mouseEdit || selectedVertexIndex < 0;
    els.snapBtn.disabled = !mouseEdit;
    els.snapBtn.classList.toggle('is-active', snapEnabled);
    els.pointsToggleBtn.classList.toggle('is-active', !els.pointsPanel.hidden);
    if (els.editAllBtn) {
      els.editAllBtn.classList.toggle('is-active', editAllShapes);
    }
    els.addPointModeBtn.classList.toggle('is-active', mouseMode === 'add');
    if (els.selectPointsBtn) els.selectPointsBtn.classList.toggle('is-active', mouseMode === 'link');
    if (els.deleteLineBtn) els.deleteLineBtn.classList.toggle('is-active', mouseMode === 'unlink');
    if (els.moveAllBtn) els.moveAllBtn.classList.toggle('is-active', mouseMode === 'move');

    const snapText = snapEnabled
      ? ' Привязка к точкам других фигур включена (10 px); выключите её, чтобы поставить точку рядом.'
      : ' Привязка выключена — точки ставятся свободно.';
    const deleteText = ' Выбранную вершину можно удалить клавишей Delete.';
    if (!mouseEdit) {
      els.mouseHint.textContent = 'Включите режим, чтобы создавать точки кликом и перетаскивать их мышью.';
    } else if (mouseMode === 'create') {
      els.mouseHint.textContent = 'Клик по карте добавляет точку в выбранную фигуру.' + snapText + deleteText;
    } else if (mouseMode === 'add') {
      els.mouseHint.textContent = 'Клик по отрезку выбранной фигуры вставляет точку в этом месте и разбивает линию.' + snapText + deleteText;
    } else if (mouseMode === 'link') {
      els.mouseHint.textContent = '\u041a\u043b\u0438\u043a\u043d\u0438\u0442\u0435 \u0434\u0432\u0435 \u0442\u043e\u0447\u043a\u0438 \u2014 \u043c\u0435\u0436\u0434\u0443 \u043d\u0438\u043c\u0438 \u0441\u043e\u0437\u0434\u0430\u0441\u0442\u0441\u044f \u043d\u043e\u0432\u0430\u044f \u043b\u0438\u043d\u0438\u044f.';
    } else if (mouseMode === 'unlink') {
      els.mouseHint.textContent = '\u041a\u043b\u0438\u043a\u043d\u0438\u0442\u0435 \u0434\u0432\u0435 \u0442\u043e\u0447\u043a\u0438 \u043d\u0430 \u043b\u0438\u043d\u0438\u0438 \u2014 \u0443\u0434\u0430\u043b\u0438\u0442\u0441\u044f \u0442\u043e\u043b\u044c\u043a\u043e \u0443\u0447\u0430\u0441\u0442\u043e\u043a \u043c\u0435\u0436\u0434\u0443 \u043d\u0438\u043c\u0438.';
    } else if (mouseMode === 'move') {
      els.mouseHint.textContent = '\u041f\u0435\u0440\u0435\u0442\u0430\u0441\u043a\u0438\u0442\u0435 \u0441\u0438\u043d\u044e\u044e \u0442\u043e\u0447\u043a\u0443 \u0432 \u0446\u0435\u043d\u0442\u0440\u0435 \u2014 \u0432\u0441\u0435 \u0444\u0438\u0433\u0443\u0440\u044b \u0441\u043b\u043e\u044f \u043f\u0435\u0440\u0435\u043c\u0435\u0449\u0430\u0442\u0441\u044f \u0432\u043c\u0435\u0441\u0442\u0435. \u041e\u0441\u0442\u0430\u043b\u044c\u043d\u044b\u0435 \u0442\u043e\u0447\u043a\u0438 \u0441\u043a\u0440\u044b\u0442\u044b.';
    } else if (editAllShapes) {
      els.mouseHint.textContent = 'Показаны все точки выбранного слоя. Перетаскивайте любую; клик выбирает её фигуру.' + snapText + deleteText;
    } else {
      els.mouseHint.textContent = 'Перетаскивайте маркеры выбранной фигуры или выберите режим добавления точек.' + snapText + deleteText;
    }
  }

  function setValidation(items) {
    els.validationList.innerHTML = '';
    items.forEach((item) => {
      const li = document.createElement('li');
      const text = typeof item === 'string' ? item : item.text;
      li.textContent = text;
      li.className = item && item.warn ? 'validation-warn' : 'validation-ok';
      els.validationList.appendChild(li);
    });
  }

  // При сохранении/проверке автоматически определяем современный район уезда
  // по контуру слоя — чтобы подсказка не зависела от ручного ввода.
  function autoDetectModernAreas() {
    const geo = window.NovgorodGeoIndex;
    if (!geo || !Array.isArray(window.NOVGOROD_DISTRICTS)) return [];
    const detected = [];
    state.layers.forEach((layer) => {
      if (layer.role !== 'uezd' || layer.modernArea || !layer.shapes || !layer.shapes.length) return;
      const rings = [];
      const lines = [];
      layer.shapes.forEach((shape) => {
        const points = shape.points || [];
        if (points.length < 2) return;
        if (points.length >= 3 && (shape.type === 'region' || isClosedRing(points))) rings.push(points);
        else lines.push(points);
      });
      const area = geo.detectModernArea({
        name: layer.name,
        modernArea: '',
        label: layer.label || null,
        rings: rings,
        lines: lines
      });
      if (!area) return;
      layer.modernArea = area;
      if (selectedLayerId === layer.id && els.layerModernArea) els.layerModernArea.value = area;
      detected.push({ text: 'Уезд «' + layer.name + '»: определён район «' + area + '».', warn: false });
    });
    if (detected.length) saveState();
    return detected;
  }

  function validateAll() {
    const issues = autoDetectModernAreas();
    if (!state.layers.length) issues.push({ text: 'Нет загруженных слоёв.', warn: true });

    state.layers.forEach((layer) => {
      if (!layer.shapes.length) issues.push({ text: 'Слой «' + layer.name + '» не содержит фигур.', warn: true });
      if (layer.role === 'uezd' && !layer.modernArea) {
        issues.push({ text: 'Уезд «' + layer.name + '» без современной области — подсказка будет пустой.', warn: true });
      }
      if (layer.role === 'uezd' && !layer.shapes.some((shape) =>
        (shape.points || []).length >= 3 && (shape.type === 'region' || isClosedRing(shape.points)))) {
        issues.push({ text: 'Уезд «' + layer.name + '»: нет замкнутого контура — поиск по точке и подсветка не работают. Подпись здесь не поможет.', warn: true });
      }
      layer.shapes.forEach((shape, index) => {
        const points = shape.points || [];
        if (points.length < 2) {
          issues.push({ text: layer.name + ' · фигура ' + (index + 1) + ': меньше двух точек.', warn: true });
          return;
        }
        let duplicates = 0;
        let bigGaps = 0;
        for (let i = 0; i < points.length - 1; i += 1) {
          if (samePoint(points[i], points[i + 1])) duplicates += 1;
          const dx = points[i][0] - points[i + 1][0];
          const dy = points[i][1] - points[i + 1][1];
          if (Math.hypot(dx, dy) > 0.1) bigGaps += 1;
        }
        if (duplicates) issues.push({ text: layer.name + ' · фигура ' + (index + 1) + ': повторов подряд ' + duplicates + '.', warn: true });
        if (bigGaps) issues.push({ text: layer.name + ' · фигура ' + (index + 1) + ': разрывов > 0.1° — ' + bigGaps + '.', warn: true });
        if (shape.type === 'region' && !isClosedRing(points)) {
          issues.push({ text: layer.name + ' · фигура ' + (index + 1) + ': кольцо не замкнуто.', warn: true });
        }
      });
    });

    if (!issues.length) {
      setValidation([{ text: 'Проверка пройдена: критичных замечаний нет.', warn: false }]);
    } else {
      setValidation(issues);
    }
  }

  function buildExport() {
    const current = getEditorMapItem();
    const active = current || getActiveSavedMapItem();
    const formYears = getFormYears();
    // Годы берём из открытой/активной карты или из полей формы. Никогда не из
    // выбранного слоя: у слоёв могут быть свои года, и тогда при сохранении
    // появлялась новая карта с чужим диапазоном.
    let from = active ? Number(active.yearFrom) : formYears.from;
    let to = active ? Number(active.yearTo) : formYears.to;
    if (!Number.isFinite(from)) from = 1789;
    if (!Number.isFinite(to)) to = 1919;
    if (to < from) { const swap = from; from = to; to = swap; }
    from = Math.max(1700, Math.min(2100, from));
    to = Math.max(1700, Math.min(2100, to));
    const id = from + '-' + to;

    const districts = state.layers.filter((layer) => layer.role === 'uezd').map((layer) => {
      const rings = [];
      const lines = [];
      const seen = new Set();
      function addRing(points) {
        const ring = closeRing(dedupe(points));
        if (ring.length < 4) return;
        const key = ring.map((point) => point[0] + ',' + point[1]).join(';');
        if (seen.has(key)) return;
        seen.add(key);
        rings.push(ring);
      }
      layer.shapes.forEach((shape) => {
        const points = dedupe(shape.points || []);
        if (points.length < 2) return;
        // Замыкаем даже незамкнутые полилинии: на карте они выглядят как
        // район, а для поиска по точке всё равно нужно замкнутое кольцо.
        if (points.length >= 3) addRing(points);
        if (shape.type !== 'region' && !isClosedRing(points)) lines.push(points);
      });
      return {
        name: layer.name,
        shortName: layer.shortName,
        modernArea: layer.modernArea,
        yearFrom: layer.yearFrom,
        yearTo: layer.yearTo,
        color: layer.color,
        fill: layer.fill,
        ring: rings[0] || [],
        rings: rings,
        lines: lines,
        label: layer.label
      };
    });

    const boundary = [];
    state.layers.filter((layer) => layer.role === 'boundary').forEach((layer) => {
      layer.shapes.forEach((shape) => { if (shape.points.length >= 2) boundary.push(shape.points); });
    });

    const patches = [];
    state.layers.filter((layer) => layer.role === 'patch').forEach((layer) => {
      layer.shapes.forEach((shape) => {
        if (shape.points.length >= 2) {
          patches.push({
            name: layer.name,
            type: shape.type || 'polyline',
            points: shape.points,
            color: layer.color,
            fill: layer.fill
          });
        }
      });
    });

    const allPoints = [];
    boundary.forEach((line) => line.forEach((point) => allPoints.push(point)));
    districts.forEach((district) => {
      district.rings.forEach((ring) => ring.forEach((point) => allPoints.push(point)));
      district.lines.forEach((line) => line.forEach((point) => allPoints.push(point)));
    });
    patches.forEach((patch) => patch.points.forEach((point) => allPoints.push(point)));
    const view = allPoints.length ? [
      Math.min.apply(null, allPoints.map((point) => point[0])),
      Math.min.apply(null, allPoints.map((point) => point[1])),
      Math.max.apply(null, allPoints.map((point) => point[0])),
      Math.max.apply(null, allPoints.map((point) => point[1]))
    ] : [30, 57, 40, 61];

    const rawData = {
      year: from,
      yearFrom: from,
      yearTo: to,
      source: 'Редактор карт ГИС Атласа',
      boundary: boundary,
      districts: districts,
      patches: patches,
      view: view
    };
    const geo = window.NovgorodGeoIndex;
    const data = geo && typeof geo.normalizeMapData === 'function'
      ? geo.normalizeMapData(rawData)
      : rawData;
    return {
      data: data,
      manifest: [
        { id: '1785', from: 1785, to: 1785, status: 'stub' },
        { id: id, from: from, to: to, file: 'archive-' + id + '.js' }
      ],
      id: id
    };
  }

  function download(filename, text, type) {
    const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function copyMapsJsonForDebug() {
    const raw = localStorage.getItem(SAVED_KEY) || '[]';
    let text = raw;
    try { text = JSON.stringify(JSON.parse(raw), null, 2); } catch (error) { /* оставляем как есть */ }
    if (!els.mapsJsonOutput) return;
    els.mapsJsonOutput.hidden = false;
    els.mapsJsonOutput.value = text;
    els.mapsJsonOutput.focus();
    els.mapsJsonOutput.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (error) { /* clipboard может быть недоступен */ }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast('JSON карт скопирован в буфер.', 3000))
        .catch(() => showToast('JSON показан ниже — скопируйте его вручную.', 5000));
    } else if (copied) {
      showToast('JSON карт скопирован в буфер.', 3000);
    } else {
      showToast('JSON показан ниже — скопируйте его вручную.', 5000);
    }
  }

  function downloadExport(format) {
    const built = buildExport();
    if (!built.data.districts.length && !built.data.boundary.length) {
      window.alert('Нечего экспортировать: нет ни уездов, ни границы.');
      return;
    }
    if (format === 'json') {
      download('archive-' + built.id + '.json', JSON.stringify(built.data, null, 2), 'application/json;charset=utf-8');
    } else {
      const text = 'window.MAP_MANIFEST=' + JSON.stringify(built.manifest) + ';\n' +
        'window.ARCHIVE_CUSTOM=' + JSON.stringify(built.data) + ';\n';
      download('archive-' + built.id + '.js', text, 'application/javascript;charset=utf-8');
    }
  }

  init();
})();