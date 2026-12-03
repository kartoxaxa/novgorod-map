(function () {
  'use strict';

  const settlements = window.NOVGOROD_SETTLEMENTS;
  const history = window.NOVGOROD_HISTORY;
  // Зашитые координаты архивных карт (data/archive-*.js) не загружаем.
  const PUBLISHED_KEY = 'novgorod_map_published_1789';
  const MAPS_KEY = 'novgorod_map_saved_maps_v1';
  const geo = window.NovgorodGeoIndex;
  const normalizeMapData = geo && typeof geo.normalizeMapData === 'function'
    ? geo.normalizeMapData
    : (data) => data;
  const t = (text) => window.NovgorodI18n ? window.NovgorodI18n.t(text) : String(text || '');

  function safeYear(value, fallback) {
    const year = Number(value);
    return Number.isFinite(year) ? Math.trunc(year) : fallback;
  }

  function isValidMapData(data) {
    return !!(data && Array.isArray(data.districts) && Array.isArray(data.boundary));
  }

  function loadPublishedArchive() {
    try {
      const raw = localStorage.getItem(PUBLISHED_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return isValidMapData(data) ? normalizeMapData(data) : null;
    } catch (error) {
      console.warn('Не удалось загрузить сохранённую карту', error);
      return null;
    }
  }

  function loadSavedVariants() {
    try {
      const list = JSON.parse(localStorage.getItem(MAPS_KEY) || '[]');
      if (!Array.isArray(list)) return [];
      const variants = [];
      let changed = false;
      list.forEach((item) => {
        if (!item || item.builtIn) return;
        const rawData = item && item.data;
        const data = normalizeMapData(rawData);
        if (!isValidMapData(data)) return;
        if (JSON.stringify(data) !== JSON.stringify(rawData)) {
          item.data = data;
          changed = true;
        }
        const from = Number(data.yearFrom || item.yearFrom || data.year || 1789);
        const to = Number(data.yearTo || item.yearTo || from);
        variants.push({
          name: item.name || ('Карта ' + from + '-' + to),
          from: from,
          to: to,
          priority: 1,
          data: data
        });
      });
      // Миграция старых сохранённых карт: замкнутые кольца появляются сразу,
      // без повторного сохранения карты в админке.
      if (changed) localStorage.setItem(MAPS_KEY, JSON.stringify(list));
      return variants.sort((a, b) => a.from - b.from || a.to - b.to);
    } catch (error) {
      return [];
    }
  }

  function loadSharedVariants() {
    try {
      const list = window.NOVGOROD_SHARED_MAPS;
      if (!Array.isArray(list)) return [];
      const variants = [];
      list.forEach((item) => {
        if (!item || item.builtIn) return;
        const data = normalizeMapData(item.data);
        if (!isValidMapData(data)) return;
        const from = Number(data.yearFrom || item.yearFrom || data.year);
        const to = Number(data.yearTo || item.yearTo || from);
        if (!Number.isFinite(from) || !Number.isFinite(to)) return;
        variants.push({
          name: item.name || ('Карта ' + from + '-' + to),
          from: from,
          to: to,
          priority: 0,
          data: data
        });
      });
      return variants;
    } catch (error) {
      return [];
    }
  }

  const published = loadPublishedArchive();
  const defaultData = published || null;
  const ARCHIVE_FROM = Number((defaultData && (defaultData.yearFrom || defaultData.year)) || 1785);
  const ARCHIVE_TO = Number((defaultData && defaultData.yearTo) || new Date().getFullYear());
  const collectedVariants = loadSharedVariants().concat(loadSavedVariants());
  if (published) {
    collectedVariants.unshift({
      name: 'Карта сайта',
      from: ARCHIVE_FROM,
      to: ARCHIVE_TO,
      priority: 2,
      data: published
    });
  }
  const variantsByRange = new Map();
  collectedVariants.forEach((variant) => {
    const key = variant.from + '-' + variant.to;
    const previous = variantsByRange.get(key);
    if (!previous || (variant.priority || 0) > (previous.priority || 0)) {
      variantsByRange.set(key, variant);
    }
  });
  const mapVariants = Array.from(variantsByRange.values());
  mapVariants.sort((a, b) => b.from - a.from || b.to - a.to || (b.priority || 0) - (a.priority || 0));
  let currentMap = mapVariants[0] || null;
  let mapSwitchTimer = null;

  function mapForYear(year) {
    const value = Number(year);
    for (const variant of mapVariants) {
      if (value >= variant.from && value <= variant.to) return variant;
    }
    return null;
  }

  function isArchiveYear(year) {
    return !!mapForYear(year);
  }

  function activeMapData() {
    return (currentMap && currentMap.data) || defaultData;
  }

  function availableRanges() {
    const ranges = [];
    mapVariants.forEach((variant) => {
      const range = variant.from + '–' + variant.to;
      if (ranges.indexOf(range) === -1) ranges.push(range);
    });
    return ranges.join(', ');
  }

  const CURRENT_YEAR = new Date().getFullYear();
  const START_YEAR = ARCHIVE_FROM;
  const $ = (id) => document.getElementById(id);

  const els = {
    form: $('requestForm'),
    yearInput: $('yearInput'),
    placeInput: $('placeInput'),
    suggestions: $('suggestions'),
    requestCard: document.querySelector('.request-card'),
    toggleSearchBtn: $('toggleSearchBtn'),
    showSearchBtn: $('showSearchBtn'),
    toggleTimelineBtn: $('toggleTimelineBtn'),
    showTimelineBtn: $('showTimelineBtn'),
    summaryCard: $('summaryCard'),
    summaryBody: $('summaryBody'),
    closeSummaryCard: $('closeSummaryCard'),
    summaryFab: $('summaryFab'),
    summaryDot: $('summaryDot'),
    summarySheet: $('summarySheet'),
    summarySheetBody: $('summarySheetBody'),
    closeSummarySheet: $('closeSummarySheet'),
    lostNotice: $('lostNotice'),
    lostNoticeTitle: $('lostNoticeTitle'),
    lostNoticeBody: $('lostNoticeBody'),
    closeLostNotice: $('closeLostNotice'),
    timelineCard: $('timelineCard'),
    historyTitle: $('historyTitle'),
    yearSlider: $('yearSlider'),
    yearValue: $('yearValue'),
    yearTitle: $('yearTitle'),
    yearNote: $('yearNote'),
    yearTicks: $('yearTicks'),
    settingsButton: $('settingsButton'),
    settingsPanel: $('settingsPanel'),
    zoomPosition: $('zoomPosition'),
    showScale: $('showScale'),
    legendCard: $('legendCard'),
    legendToggleBtn: $('legendToggleBtn'),
    closeLegend: $('closeLegend')
  };

  const MAP_CENTER = [31.19785, 58.71425];
  const MAP_ZOOM = 8;

  const PIN_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 40">' +
    '<path d="M16 1C8 1 2 7.2 2 15.2 2 26.5 16 39 16 39s14-12.5 14-23.8C30 7.2 24 1 16 1z" ' +
    'fill="#a63e30" stroke="#ffffff" stroke-width="2"/>' +
    '<circle cx="16" cy="15" r="5.5" fill="#ffffff"/>' +
    '</svg>';
  const PIN_URL = 'data:image/svg+xml,' + encodeURIComponent(PIN_SVG);

  const map = EvaMaps.create('map', {
    center: MAP_CENTER,
    zoom: MAP_ZOOM,
    minZoom: 6,
    maxZoom: 16,
    theme: 'light',
    zoomControl: true,
    scaleControl: true,
    keyboard: true,
    touchZoom: true,
    doubleClickZoom: true,
    scrollWheelZoom: true
  });

  const mapColumn = document.querySelector('.map-column');
  if (mapColumn) {
    mapColumn.classList.add('is-map-entering');
    setTimeout(() => mapColumn.classList.remove('is-map-entering'), 320);
  }

  const historySlot = { current: null };
  const highlightSlot = { current: null };
  const markerSlot = { current: null };
  const labelSlot = { current: null };
  let activePlace = null;
  let activeUezd = null;
  let activeModernArea = '';
  let lastHits = [];

  function replaceLayer(slot, layer) {
    if (slot.current) slot.current.remove();
    slot.current = layer;
    if (layer) {
      layer.addTo(map);
      // EvaMaps обновляет SVG через requestAnimationFrame; в фоновой вкладке
      // он может не сработать, поэтому рисуем контуры сразу после добавления.
      layer.onRender(map.transform);
    }
  }

  function redrawSlots() {
    [historySlot, highlightSlot, markerSlot, labelSlot].forEach((slot) => {
      if (slot.current) slot.current.onRender(map.transform);
    });
  }

  function flyToPosition(lng, lat, zoom) {
    if (typeof map.flyTo === 'function') {
      map.flyTo([lng, lat], zoom, { duration: 0.75 });
      return;
    }
    if (typeof map.setView === 'function') {
      map.setView([lng, lat], zoom, { animate: true });
      return;
    }
    if (typeof map.panTo === 'function') map.panTo([lng, lat], { animate: true });
  }

  function normalize(value) {
    return String(value || '').toLowerCase().replace(/ё/g, 'е').trim();
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function shortUezdName(name) {
    return String(name || '').replace(/\s+\u0443\u0435\u0437\u0434$/i, '');
  }

  function isClosedRing(points) {
    return Array.isArray(points) && points.length >= 4 &&
      Array.isArray(points[0]) && Array.isArray(points[points.length - 1]) &&
      points[0][0] === points[points.length - 1][0] &&
      points[0][1] === points[points.length - 1][1];
  }

  // Замкнутые полилинии из импортированных файлов тоже считаем контурами,
  // иначе районы рисуются, но точка в них не определяется.
  function ringsOf(district) {
    if (!district || typeof district !== 'object') return [];
    const rings = [];
    const seen = new Set();
    function add(ring) {
      if (!isClosedRing(ring) || seen.has(ring)) return;
      seen.add(ring);
      rings.push(ring);
    }
    if (Array.isArray(district.ring)) add(district.ring);
    if (Array.isArray(district.rings)) district.rings.forEach(add);
    if (Array.isArray(district.lines)) district.lines.forEach(add);
    return rings;
  }

  function matchesUezd(text) {
    const matches = geo.searchDistricts(text, mapVariants, 5);
    return matches.find((entry) => {
      const needle = normalize(text);
      return normalize(entry.district.name) === needle || normalize(shortUezdName(entry.district.name)) === needle;
    }) || matches[0] || null;
  }

  function uezdCentroid(ring) {
    let crossSum = 0, cx = 0, cy = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const x0 = ring[j][0], y0 = ring[j][1], x1 = ring[i][0], y1 = ring[i][1];
      const cross = x0 * y1 - x1 * y0;
      crossSum += cross;
      cx += (x0 + x1) * cross;
      cy += (y0 + y1) * cross;
    }
    const average = [
      ring.reduce((sum, point) => sum + point[0], 0) / ring.length,
      ring.reduce((sum, point) => sum + point[1], 0) / ring.length
    ];
    if (Math.abs(crossSum) < 1e-12) return average;
    const centroid = [cx / (3 * crossSum), cy / (3 * crossSum)];
    return ringContains(centroid[0], centroid[1], ring) ? centroid : average;
  }

  function ringContains(lng, lat, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function fitRings(rings, maxZoom) {
    const points = rings.reduce((all, ring) => all.concat(ring), []);
    if (!points.length) return;
    const west = Math.min.apply(null, points.map((point) => point[0]));
    const south = Math.min.apply(null, points.map((point) => point[1]));
    const east = Math.max.apply(null, points.map((point) => point[0]));
    const north = Math.max.apply(null, points.map((point) => point[1]));
    map.fitBounds([west, south, east, north], { maxZoom: maxZoom, padding: [36, 36] });
    redrawSlots();
  }

  function clearSelection() {
    if (markerSlot.current) {
      markerSlot.current.remove();
      markerSlot.current = null;
    }
    replaceLayer(highlightSlot, null);
    activePlace = null;
    activeUezd = null;
    activeModernArea = '';
  }

  // Возвращает название уезда/района, который подсвечен.
  function renderSelection(shouldPan) {
    if (activeUezd) {
      const ring = ringsOf(activeUezd)[0];
      if (currentMap && ring) {
        const layer = EvaMaps.polygon([ring], {
          color: '#7d2f24', weight: 4, opacity: 1,
          fillColor: activeUezd.fill || '#d8b184', fillOpacity: 0.52,
          interactive: false, clickable: false
        });
        replaceLayer(highlightSlot, layer);
        activeModernArea = activeUezd.modernArea || geo.detectModernArea(activeUezd) || '';
        if (shouldPan) fitRings([ring], 10);
        return t(activeUezd.name);
      }
      replaceLayer(highlightSlot, null);
    }
    if (!activePlace) return '';
    const lng = Number(activePlace.lon);
    const lat = Number(activePlace.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return '';

    let rings = [];
    let style = null;
    let label = '';
    activeModernArea = '';

    // Подсвечиваем только контуры, загруженные из файлов пользователя (E:\карта_4\карта_4\файлы аксиомы).
    if (currentMap) {
      for (const district of activeMapData().districts) {
        const candidateRings = ringsOf(district);
        const hitRing = candidateRings.find((ring) => ringContains(lng, lat, ring));
        if (hitRing) {
          rings = [hitRing];
          style = { color: district.color, fillColor: district.fill };
          label = district.name;
          activeModernArea = district.modernArea || geo.detectModernArea(district) || geo.modernAreaAt(lng, lat) || activePlace.district || '';
          break;
        }
      }
    }

    if (rings.length && style) {
      const layer = EvaMaps.layerGroup(rings.map((ring) =>
        EvaMaps.polygon([ring], {
          color: style.color, weight: 3, opacity: 1,
          fillColor: style.fillColor, fillOpacity: 0.4,
          interactive: false, clickable: false
        })
      ));
      replaceLayer(highlightSlot, layer);
      if (shouldPan) fitRings(rings, 10);
    } else {
      replaceLayer(highlightSlot, null);
    }

    // Маркер ставим для любого найденного города/деревни, даже если точка
    // не попала в загруженные контуры и подсвечивать нечего.
    if (!markerSlot.current) {
      markerSlot.current = EvaMaps.marker([lng, lat], {
        title: activePlace.name,
        icon: {
          url: PIN_URL,
          size: [28, 35],
          anchor: [14, 35],
          popupAnchor: [0, -39]
        },
        keyboard: true
      });
      markerSlot.current.setPopup(EvaMaps.popup().setText(activePlace.name));
      markerSlot.current.addTo(map);
    } else {
      if (typeof markerSlot.current.setLngLat === 'function') {
        markerSlot.current.setLngLat([lng, lat]);
      } else {
        markerSlot.current.remove();
        markerSlot.current = null;
        return renderSelection(shouldPan);
      }
      if (typeof markerSlot.current.setPopup === 'function') {
        markerSlot.current.setPopup(EvaMaps.popup().setText(activePlace.name));
      }
    }
    if (shouldPan && !rings.length) {
      flyToPosition(lng, lat, Math.max(map.getZoom(), 8));
    }
    return label;
  }

  function renderUezdLabels() {
    const labels = [];
    activeMapData().districts.forEach((district) => {
      let position = district.label;
      const districtRings = ringsOf(district);
      if (!position && districtRings.length) {
        position = uezdCentroid(districtRings[0]);
      }
      if (!position && district.lines && district.lines.length) {
        const line = district.lines.reduce((longest, current) => current.length > longest.length ? current : longest, []);
        if (line.length) {
          position = [
            line.reduce((sum, point) => sum + point[0], 0) / line.length,
            line.reduce((sum, point) => sum + point[1], 0) / line.length
          ];
        }
      }
      if (!position) return;
      const icon = document.createElement('span');
      icon.style.cssText = 'display:block;width:0;height:0;';
      labels.push(EvaMaps.marker(position, {
        icon: icon,
        label: t(district.shortName || shortUezdName(district.name)),
        keyboard: false,
        riseOnHover: false
      }));
    });
    replaceLayer(labelSlot, EvaMaps.layerGroup(labels));
  }

  document.addEventListener('novgorod:langchange', () => {
    if (currentMap) renderUezdLabels();
  });

  function showPlaceOnMap(place) {
    clearSelection();
    activePlace = place;
    const label = renderSelection(true);
    els.historyTitle.textContent = label ? `${place.name} — ${label}` : String(place.name);
    return label;
  }

  const milestones = history.milestones;
  const firstYear = 1785;
  const lastYear = Math.max(CURRENT_YEAR, milestones.length ? milestones[milestones.length - 1].year : CURRENT_YEAR);
  const KEY_YEARS = [1785, 1789, 1919, 1927, 1935, 1945, 2009];
  const keyYearSet = new Set(KEY_YEARS);

  function renderYearTicks() {
    const years = [];
    for (let year = firstYear; year <= lastYear; year += 1) years.push(year);
    els.yearTicks.innerHTML = years.map((year) =>
      `<button type="button" class="year-tick${keyYearSet.has(year) ? ' is-key' : ''}" data-year="${year}">${year}</button>`
    ).join('');
  }

  function syncYearTicks(year) {
    if (!els.yearTicks) return;
    const target = els.yearTicks.querySelector('.year-tick.is-current');
    if (target) target.classList.remove('is-current');
    const current = els.yearTicks.querySelector(`[data-year="${year}"]`);
    if (!current) return;
    current.classList.add('is-current');
    const left = current.offsetLeft - (els.yearTicks.clientWidth - current.offsetWidth) / 2;
    els.yearTicks.scrollLeft = Math.max(0, left);
  }

  els.yearInput.min = String(firstYear);
  els.yearInput.max = String(lastYear);
  els.yearSlider.min = String(firstYear);
  els.yearSlider.max = String(lastYear);
  els.yearInput.value = String(START_YEAR);
  els.yearSlider.value = String(START_YEAR);
  renderYearTicks();
  updateTimelineProgress();

  function setLegendOpen(open) {
    if (!els.legendCard) return;
    els.legendCard.hidden = !open;
    if (els.legendToggleBtn) {
      els.legendToggleBtn.textContent = open ? '×' : 'Обозначения';
      els.legendToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      els.legendToggleBtn.setAttribute('aria-label', open ? 'Свернуть обозначения' : 'Показать обозначения');
    }
  }
  if (els.legendToggleBtn) {
    els.legendToggleBtn.addEventListener('click', () => setLegendOpen(els.legendCard.hidden));
  }
  if (els.closeLegend) {
    els.closeLegend.addEventListener('click', () => setLegendOpen(false));
  }

  if (els.settingsButton && els.settingsPanel) {
    els.settingsButton.addEventListener('click', (event) => {
      event.stopPropagation();
      els.settingsPanel.hidden = !els.settingsPanel.hidden;
      els.settingsButton.setAttribute('aria-expanded', els.settingsPanel.hidden ? 'false' : 'true');
    });
    document.addEventListener('click', (event) => {
      if (els.settingsPanel.hidden) return;
      if (els.settingsPanel.contains(event.target) || event.target === els.settingsButton) return;
      els.settingsPanel.hidden = true;
      els.settingsButton.setAttribute('aria-expanded', 'false');
    });
  }
  if (els.zoomPosition) {
    els.zoomPosition.addEventListener('change', () => {
      const lower = els.zoomPosition.value === 'lower';
      document.body.classList.toggle('zoom-lower', lower);
      document.body.classList.toggle('zoom-top', !lower);
    });
  }
  if (els.showScale) {
    els.showScale.addEventListener('change', () => {
      document.body.classList.toggle('hide-scale', !els.showScale.checked);
    });
  }

  function nearestMilestone(year) {
    let best = milestones[0];
    milestones.forEach((item) => { if (item.year <= year) best = item; });
    return best;
  }

  function renderHistoryNow(year, forcedVariant, preserveView) {
    const milestone = nearestMilestone(year);
    const variant = forcedVariant || mapForYear(year);
    currentMap = variant || null;
    els.yearValue.textContent = String(year);
    els.yearTitle.textContent = milestone.title;

    if (variant) {
      const data = variant.data;
      if (activeUezd && !data.districts.some((district) => district.name === activeUezd.name)) {
        activeUezd = null;
      }
      renderUezdLabels();
      const milestoneNote = /пока не загружена/i.test(milestone.note) ? '' : milestone.note;
      els.yearNote.textContent = ('Показана карта «' + variant.name + '» (' + variant.from + '–' + variant.to + '). ' + milestoneNote).trim();
      const layers = [];
      data.districts.forEach((district) => {
        const contours = ringsOf(district);
        contours.forEach((ring) => {
          if (!ring || !district.fill) return;
          layers.push(EvaMaps.polygon([ring], {
            color: district.color, weight: 2, opacity: 0.95,
            fillColor: district.fill, fillOpacity: 0.22,
            interactive: false, clickable: false
          }));
        });
        (district.lines || []).forEach((line) => {
          layers.push(EvaMaps.polyline(line, {
            color: district.color, weight: 2, opacity: 1,
            interactive: false, clickable: false
          }));
        });
      });
      data.boundary.forEach((line) => {
        layers.push(EvaMaps.polyline(line, {
          color: '#000000', weight: 2, opacity: 1,
          interactive: false, clickable: false
        }));
      });
      (data.patches || []).forEach((patch) => {
        const points = patch.points || patch.line || [];
        if (points.length < 2) return;
        if (patch.type === 'region' || patch.ring) {
          layers.push(EvaMaps.polygon([points], {
            color: patch.color || '#7d2f24', weight: 2, opacity: 1,
            fillColor: patch.fill || '#d8b184', fillOpacity: 0.22,
            interactive: false, clickable: false
          }));
        } else {
          layers.push(EvaMaps.polyline(points, {
            color: patch.color || '#7d2f24', weight: 2, opacity: 1,
            interactive: false, clickable: false
          }));
        }
      });
      replaceLayer(historySlot, EvaMaps.layerGroup(layers));
      // При движении ползунка сохраняем зум/центр, к которому пользователь зумился.
      // Поиск и выбор года через форму по-прежнему центрируют карту.
      if (!preserveView && Array.isArray(data.view) && data.view.length === 4) map.fitBounds(data.view, { maxZoom: 8, padding: [24, 24] });
      redrawSlots();
    } else {
      replaceLayer(labelSlot, null);
      els.yearNote.textContent = 'Карта за этот год пока не загружена; доступные диапазоны: ' + availableRanges() + '. ' + milestone.note;
      replaceLayer(historySlot, null);
    }

    const label = renderSelection(false);
    if (activePlace) {
      els.historyTitle.textContent = label ? `${activePlace.name} — ${label}` : String(activePlace.name);
    }
  }

  function renderHistory(year, forcedVariant, preserveView) {
    const variant = forcedVariant || mapForYear(year);
    if (mapColumn && variant !== currentMap) {
      mapColumn.classList.add('is-map-switching');
      clearTimeout(mapSwitchTimer);
      mapSwitchTimer = setTimeout(() => {
        renderHistoryNow(year, forcedVariant, preserveView);
        mapColumn.classList.remove('is-map-switching');
      }, 150);
      return;
    }
    renderHistoryNow(year, forcedVariant, preserveView);
  }

  function updateTimelineProgress() {
    const min = Number(els.yearSlider.min) || firstYear;
    const max = Number(els.yearSlider.max) || lastYear;
    const value = Number(els.yearSlider.value);
    const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
    els.yearSlider.style.setProperty('--slider-progress', Math.min(100, Math.max(0, percent)) + '%');
    syncYearTicks(value);
  }

  function focusVariant(variant, requestedYear) {
    if (!variant) {
      const year = safeYear(requestedYear, START_YEAR);
      els.yearInput.value = String(year);
      els.yearSlider.value = String(Math.min(Math.max(year, firstYear), lastYear));
      updateTimelineProgress();
      renderHistory(Number(els.yearSlider.value));
      return Number(els.yearSlider.value);
    }
    const sliderMin = Number(els.yearSlider.min) || firstYear;
    const sliderMax = Number(els.yearSlider.max) || lastYear;
    let year = safeYear(requestedYear, variant.from);
    year = Math.min(Math.max(year, variant.from, sliderMin), variant.to, sliderMax);
    if (year < variant.from || year > variant.to) {
      year = Math.min(Math.max(variant.from, sliderMin), sliderMax, variant.to);
    }
    els.yearInput.value = String(year);
    els.yearSlider.value = String(year);
    updateTimelineProgress();
    renderHistory(year, variant);
    return year;
  }

  els.yearSlider.addEventListener('input', () => {
    updateTimelineProgress();
    renderHistory(Number(els.yearSlider.value), null, true);
  });
  els.yearTicks.addEventListener('click', (event) => {
    const button = event.target.closest('.year-tick');
    if (!button) return;
    const year = Number(button.dataset.year);
    if (!Number.isFinite(year)) return;
    els.yearInput.value = String(year);
    els.yearSlider.value = String(year);
    updateTimelineProgress();
    renderHistory(year, null, true);
  });

  function showResult() {
    // Сводка под поиском отключена: результат показывается маркером и подсветкой на карте.
  }

  function setSummary(text, found) {
    const value = text || '';
    if (els.summaryBody) els.summaryBody.textContent = value;
    if (els.summarySheetBody) els.summarySheetBody.textContent = value;
    if (els.summaryCard) els.summaryCard.hidden = false;
    if (els.summaryDot) els.summaryDot.hidden = !found;
  }

  function hideLostNotice() {
    if (els.lostNotice) els.lostNotice.hidden = true;
  }

  async function showLostNotice(name) {
    const query = String(name || '').trim();
    if (!els.lostNotice || !query || !window.NovgorodReference ||
        typeof window.NovgorodReference.findLost !== 'function') {
      hideLostNotice();
      return;
    }
    try {
      const result = await window.NovgorodReference.findLost(query);
      if (!result || !result.found || !result.items.length) {
        hideLostNotice();
        return;
      }
      const isEn = window.NovgorodI18n && window.NovgorodI18n.lang === 'en';
      const display = (value) => isEn && window.NovgorodReference && window.NovgorodReference.toEnglish
        ? window.NovgorodReference.toEnglish(value)
        : value;
      if (els.lostNoticeTitle) els.lostNoticeTitle.textContent = t('Населённый пункт утрачен');
      els.lostNoticeBody.innerHTML = result.items.slice(0, 3).map((item) => {
        const details = [];
        if (item.district) details.push(t('Район') + ': ' + display(item.district));
        if (item.selsoviet) details.push(t('Сельсовет') + ': ' + display(item.selsoviet));
        if (item.event) details.push(display(item.event));
        if (item.page) details.push(t('Страница') + ': ' + item.page);
        return '<p><strong>' + escapeHtml(display(item.name || query)) + '</strong>' +
          (details.length ? '<br>' + details.map((value) => escapeHtml(value)).join(' · ') : '') +
          '</p>';
      }).join('');
      els.lostNotice.hidden = false;
    } catch (error) {
      hideLostNotice();
    }
  }

  async function runReferenceSearch(name) {
    const query = String(name || '').trim();
    if (!query) return;
    showLostNotice(query);
    const lang = window.NovgorodI18n && window.NovgorodI18n.lang === 'en' ? 'en' : 'ru';
    setSummary(t('Ищу в справочнике административно-территориального деления…'), false);

    // Локальная выборка запускается сразу: если Cloudflare недоступен,
    // пользователь всё равно увидит краткую справку из ate.json.
    const localPromise = window.NovgorodReference
      ? window.NovgorodReference.summarize(query, lang).catch(() => null)
      : null;
    let settled = false;
    let localTimer = null;

    if (localPromise) {
      localTimer = setTimeout(async () => {
        if (settled) return;
        const result = await localPromise;
        if (!settled && result && result.summary) {
          setSummary(result.summary, !!result.found);
        }
      }, 1200);
    }

    // Локально сводку делает server.py, на публичном сайте — Cloudflare Worker.
    // Адрес Worker задаётся в data/rag-config.js.
    try {
      const configured = String(window.NOVGOROD_RAG_API || '').replace(/\/+$/, '');
      const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
      const apiBase = isLocal ? '' : configured;
      const apiUrl = (apiBase || '') + '/api/rag?name=' + encodeURIComponent(query) + '&lang=' + lang;
      const controller = new AbortController();
      const apiTimer = setTimeout(() => controller.abort(), 6500);
      const response = await fetch(apiUrl, { cache: 'no-store', signal: controller.signal });
      clearTimeout(apiTimer);
      if (response.ok) {
        const neural = await response.json();
        if (neural && neural.summary) {
          settled = true;
          if (localTimer) clearTimeout(localTimer);
          setSummary(neural.summary, true);
          return;
        }
      }
    } catch (error) {
      // Ниже используется локальная выборка из data/ate.json.
    }

    settled = true;
    if (localTimer) clearTimeout(localTimer);
    if (!window.NovgorodReference) {
      setSummary(t('Модуль поиска по справочнику не загрузился.'), false);
      return;
    }
    try {
      const result = localPromise ? await localPromise : await window.NovgorodReference.summarize(query, lang);
      if (result && result.summary) {
        setSummary(result.summary, !!result.found);
      } else {
        setSummary(t('В справочнике точных упоминаний не найдено.'), false);
      }
    } catch (error) {
      setSummary(t('Не удалось загрузить справочник. Проверьте подключение и обновите страницу.'), false);
    }
  }

  if (els.toggleSearchBtn && els.requestCard) {
    els.toggleSearchBtn.addEventListener('click', () => {
      document.body.classList.add('search-collapsed');
      els.toggleSearchBtn.setAttribute('aria-expanded', 'false');
    });
  }
  if (els.showSearchBtn) {
    els.showSearchBtn.addEventListener('click', () => {
      document.body.classList.remove('search-collapsed');
      if (els.toggleSearchBtn) els.toggleSearchBtn.setAttribute('aria-expanded', 'true');
    });
  }
  if (els.toggleTimelineBtn) {
    els.toggleTimelineBtn.addEventListener('click', () => {
      document.body.classList.add('timeline-collapsed');
      els.toggleTimelineBtn.setAttribute('aria-expanded', 'false');
    });
  }
  if (els.showTimelineBtn) {
    els.showTimelineBtn.addEventListener('click', () => {
      document.body.classList.remove('timeline-collapsed');
      if (els.toggleTimelineBtn) els.toggleTimelineBtn.setAttribute('aria-expanded', 'true');
    });
  }
  if (els.closeSummaryCard && els.summaryCard) {
    els.closeSummaryCard.addEventListener('click', () => { els.summaryCard.hidden = true; });
  }
  if (els.summaryFab && els.summarySheet) {
    els.summaryFab.addEventListener('click', () => {
      els.summarySheet.hidden = !els.summarySheet.hidden;
      if (!els.summarySheet.hidden && els.summaryDot) els.summaryDot.hidden = true;
    });
  }
  if (els.closeSummarySheet && els.summarySheet) {
    els.closeSummarySheet.addEventListener('click', () => { els.summarySheet.hidden = true; });
  }
  if (els.closeLostNotice) {
    els.closeLostNotice.addEventListener('click', hideLostNotice);
  }

  function summaryLine(what, year) {
    return `${year} г.`;
  }

  function hitListHtml(hits) {
    lastHits = hits;
    if (!hits.length) {
      return '<p class="result-meta">\u041f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043e \u0432\u043e \u0432\u0441\u0435\u0445 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445 \u043a\u0430\u0440\u0442\u0430\u0445: \u043d\u0438 \u0432 \u043e\u0434\u0438\u043d \u043a\u043e\u043d\u0442\u0443\u0440 \u0442\u043e\u0447\u043a\u0430 \u043d\u0435 \u043f\u043e\u043f\u0430\u043b\u0430.</p>';
    }
    const items = hits.map((hit, index) => {
      const name = hit.district.shortName || hit.district.name;
      const range = hit.variant.from + '\u2013' + hit.variant.to;
      return `<li><button type="button" class="hit-map" data-hit-index="${index}" title="\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043a\u0430\u0440\u0442\u0443 ${escapeHtml(range)}">${escapeHtml(name)} \u00b7 ${escapeHtml(range)}</button></li>`;
    }).join('');
    return `<p class="result-meta">\u041f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043e \u0432\u043e \u0432\u0441\u0435\u0445 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445 \u043a\u0430\u0440\u0442\u0430\u0445 (${hits.length}). \u041d\u0430\u0436\u043c\u0438\u0442\u0435 \u043d\u0430 \u0434\u0438\u0430\u043f\u0430\u0437\u043e\u043d, \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u043a\u0440\u044b\u0442\u044c \u043d\u0443\u0436\u043d\u0443\u044e \u043a\u0430\u0440\u0442\u0443:</p><ul class="result-hits">${items}</ul>`;
  }

  function showLocalResult(place, what, year) {
    const requestedYear = safeYear(year, START_YEAR);
    const lng = Number(place.lon);
    const lat = Number(place.lat);
    const preferred = mapForYear(requestedYear);
    const hits = Number.isFinite(lng) && Number.isFinite(lat)
      ? geo.locateAll(lng, lat, mapVariants, preferred)
      : [];
    // Введённый год важнее автоматического попадания: если карта на этот год
    // загружена, остаёмся на ней даже когда точка в её контуры не попала.
    const targetVariant = preferred || (hits[0] && hits[0].variant) || null;
    const hitOnTarget = hits.find((hit) => hit.variant === targetVariant) || null;
    const targetYear = focusVariant(targetVariant, requestedYear);
    const areaLabel = showPlaceOnMap(place);
    const range = targetVariant ? targetVariant.from + '\u2013' + targetVariant.to : availableRanges();
    const modernArea = (hitOnTarget && hitOnTarget.modernArea) || (hits[0] && hits[0].modernArea) || activeModernArea || place.district || '';

    showResult(`
      <span class="result-status result-status--ok">\u041d\u0430\u0439\u0434\u0435\u043d\u043e: ${escapeHtml(place.region || '\u041d\u043e\u0432\u0433\u043e\u0440\u043e\u0434\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c')}</span>
      <h3>${escapeHtml(place.name)}</h3>
      <p>${escapeHtml(place.kind)}${place.district ? ` \u00b7 ${escapeHtml(place.district)}` : ''}</p>
      ${areaLabel ? `<p class="result-meta">\u0418\u0441\u0442\u043e\u0440\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0443\u0435\u0437\u0434/\u0440\u0430\u0439\u043e\u043d: <strong>${escapeHtml(areaLabel)}</strong> \u043d\u0430 \u043a\u0430\u0440\u0442\u0435 ${escapeHtml(range)}.</p>`
        : `<p class="result-meta">\u0422\u043e\u0447\u043a\u0430 \u043d\u0435 \u043f\u043e\u043f\u0430\u0434\u0430\u0435\u0442 \u0432 \u043a\u043e\u043d\u0442\u0443\u0440\u044b \u043a\u0430\u0440\u0442\u044b ${escapeHtml(range)} \u2014 \u043e\u0441\u0442\u0430\u0435\u043c\u0441\u044f \u043d\u0430 \u0437\u0430\u0434\u0430\u043d\u043d\u043e\u043c \u0433\u043e\u0434\u0443. \u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0434\u0440\u0443\u0433\u0438\u0445 \u043a\u0430\u0440\u0442 \u043d\u0438\u0436\u0435.</p>`}
      ${hitListHtml(hits)}
      ${modernArea ? `<p class="result-meta">\u0421\u043e\u0432\u0440\u0435\u043c\u0435\u043d\u043d\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c/\u0440\u0430\u0439\u043e\u043d: <strong>${escapeHtml(modernArea)}</strong>.</p>` : ''}
      <p class="result-meta">\u041e\u0431\u0440\u0430\u0449\u0430\u0439\u0442\u0435\u0441\u044c \u0432 \u0430\u0440\u0445\u0438\u0432: <strong>${escapeHtml(modernArea || '\u041d\u043e\u0432\u0433\u043e\u0440\u043e\u0434\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c')}</strong>.</p>
      <p class="result-meta">${summaryLine(what, targetYear)}</p>
    `);
  }

  function showUezdResult(entry) {
    let district = entry && entry.district ? entry.district : entry;
    const requestedYear = parseInt(els.yearInput.value, 10);
    const requested = Number.isFinite(requestedYear) ? requestedYear : ARCHIVE_FROM;
    const requestedVariant = mapForYear(requested);
    let variant = entry && entry.variant ? entry.variant : null;

    // Если введённый год соответствует загруженной карте, берём уезд именно
    // с неё, даже когда подсказка нашла это название на более ранней карте.
    if (requestedVariant) {
      const inRequested = requestedVariant.data.districts.find((item) =>
        normalize(item.name) === normalize(district.name) ||
        normalize(item.shortName || '') === normalize(district.name));
      if (inRequested) {
        variant = requestedVariant;
        district = inRequested;
      }
    }
    if (!variant) {
      const found = matchesUezd(district.name);
      variant = found && found.variant ? found.variant : requestedVariant;
    }
    clearSelection();
    activeUezd = district;
    const targetYear = focusVariant(variant || mapVariants[0], requested);
    const ring = ringsOf(district)[0];
    if (ring && ring.length >= 2) fitRings([ring], 10);
    els.historyTitle.textContent = district.name;
    activeModernArea = district.modernArea || geo.detectModernArea(district) || '';
    const range = (variant || currentMap)
      ? (variant || currentMap).from + '\u2013' + (variant || currentMap).to
      : ARCHIVE_FROM + '\u2013' + ARCHIVE_TO;
    const requestedRange = requestedVariant ? requestedVariant.from + '\u2013' + requestedVariant.to : '';
    const switchedLine = requestedVariant && variant && variant !== requestedVariant
      ? `<p class="result-meta">\u041d\u0430 \u043a\u0430\u0440\u0442\u0435 ${escapeHtml(requestedRange)} \u0442\u0430\u043a\u043e\u0433\u043e \u0443\u0435\u0437\u0434\u0430 \u043d\u0435\u0442 \u2014 \u043f\u043e\u043a\u0430\u0437\u0430\u043d \u043a\u043e\u043d\u0442\u0443\u0440 \u0438\u0437 \u043a\u0430\u0440\u0442\u044b ${escapeHtml(range)}.</p>`
      : '';
    showResult(`
      <span class="result-status result-status--ok">Уезд из файлов ${escapeHtml(range)} годов</span>
      <h3>${escapeHtml(district.name)}</h3>
      ${switchedLine}
      <p>\u041a\u043e\u043d\u0442\u0443\u0440 \u043d\u0430\u0440\u0438\u0441\u043e\u0432\u0430\u043d \u043f\u043e \u0432\u0430\u0448\u0438\u043c \u0444\u0430\u0439\u043b\u0430\u043c; \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u0439 \u0443\u0435\u0437\u0434 \u043f\u043e\u0434\u0441\u0432\u0435\u0447\u0435\u043d.</p>
      <p class="result-meta">\u0421\u043e\u0432\u0440\u0435\u043c\u0435\u043d\u043d\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c \u0434\u043b\u044f \u043e\u0431\u0440\u0430\u0449\u0435\u043d\u0438\u044f: <strong>${escapeHtml(activeModernArea || '\u043d\u0435 \u0443\u043a\u0430\u0437\u0430\u043d\u0430')}</strong>.</p>
      <p class="result-meta">\u0413\u043e\u0440\u043e\u0434 \u0432\u043d\u0435 \u0441\u0442\u0430\u0440\u044b\u0445 \u043a\u043e\u043d\u0442\u0443\u0440\u043e\u0432 \u043d\u0435 \u043f\u043e\u0434\u0441\u0432\u0435\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044f.</p>
      <p class="result-meta">${summaryLine('\u0443\u0435\u0437\u0434', targetYear)}</p>
    `);
  }

  function addressParts(item) {
    const address = item.address || {};
    const state = address.state || address.region || 'не указан';
    const county = address.county || address.state_district || address.city || address.town || '';
    return { state, county };
  }

  function placeName(item) {
    return item.name || (item.address && (item.address.city || item.address.town || item.address.village)) || item.display_name.split(',')[0];
  }

  let searchSerial = 0;

  function renderExternalCandidates(items, what, year) {
    if (!els.resultBody) return;
    const list = items.map((item, index) => {
      const { state, county } = addressParts(item);
      return `<button class="candidate${index === 0 ? ' is-active' : ''}" type="button" data-index="${index}">
        ${escapeHtml(placeName(item))} — ${escapeHtml(state)}${county ? ', ' + escapeHtml(county) : ''}
      </button>`;
    }).join('');
    els.resultBody.innerHTML += `<div><p class="result-meta">Другие варианты:</p>${list}</div>`;
    els.resultBody.querySelectorAll('.candidate').forEach((button) => {
      button.addEventListener('click', () => {
        els.resultBody.querySelectorAll('.candidate').forEach((b) => b.classList.remove('is-active'));
        button.classList.add('is-active');
        showExternalResult(items[Number(button.dataset.index)], what, year);
      });
    });
  }

  function showExternalResult(item, what, year) {
    const { state, county } = addressParts(item);
    const inside = /\u041d\u043e\u0432\u0433\u043e\u0440\u043e\u0434\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c/i.test(state);
    const name = placeName(item);
    showLostNotice(name);

    const lng = Number(item.lon);
    const lat = Number(item.lat);
    const hasCoords = Number.isFinite(lng) && Number.isFinite(lat);
    const requestedYear = safeYear(year, START_YEAR);
    const hits = hasCoords
      ? geo.locateAll(lng, lat, mapVariants, mapForYear(requestedYear))
      : [];
    lastHits = hits;
    const targetVariant = mapForYear(requestedYear) || (hits[0] && hits[0].variant) || null;
    const hitOnTarget = hits.find((hit) => hit.variant === targetVariant) || null;
    let historicLabel = '';
    let shownYear = requestedYear;
    if (hasCoords) {
      shownYear = focusVariant(targetVariant, requestedYear);
      activePlace = {
        name: name,
        kind: '\u043d\u0430\u0441\u0435\u043b\u0451\u043d\u043d\u044b\u0439 \u043f\u0443\u043d\u043a\u0442',
        district: county,
        lon: lng,
        lat: lat
      };
      activeModernArea = hitOnTarget ? hitOnTarget.modernArea : geo.modernAreaAt(lng, lat);
      historicLabel = renderSelection(true);
      els.historyTitle.textContent = historicLabel ? `${name} — ${historicLabel}` : String(name);
      if (!historicLabel && hitOnTarget && hitOnTarget.district) {
        historicLabel = hitOnTarget.district.name;
        activeModernArea = hitOnTarget.modernArea;
      }
    } else {
      clearSelection();
      els.historyTitle.textContent = `${name} \u2014 \u043a\u043e\u043e\u0440\u0434\u0438\u043d\u0430\u0442\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b`;
    }

    const range = targetVariant
      ? targetVariant.from + '\u2013' + targetVariant.to
      : availableRanges();
    const historicLine = historicLabel
      ? `<p class="result-meta">Исторический уезд: <strong>${escapeHtml(historicLabel)}</strong>${activeModernArea ? ` (\u043d\u044b\u043d\u0435 ${escapeHtml(activeModernArea)})` : ''}${targetVariant ? ` \u043d\u0430 \u043a\u0430\u0440\u0442\u0435 ${escapeHtml(range)}` : ''}.</p>`
      : hasCoords ? `<p class="result-meta">\u0422\u043e\u0447\u043a\u0430 \u043d\u0435 \u043f\u043e\u043f\u0430\u0434\u0430\u0435\u0442 \u043d\u0438 \u0432 \u043e\u0434\u0438\u043d \u043a\u043e\u043d\u0442\u0443\u0440 ${escapeHtml(range)} \u0438\u0437 \u0444\u0430\u0439\u043b\u043e\u0432 \u2014 \u043a\u0430\u0440\u0442\u0430 \u043d\u0435 \u043f\u0435\u0440\u0435\u043c\u0435\u0449\u0430\u0435\u0442\u0441\u044f, \u043c\u0430\u0440\u043a\u0435\u0440 \u043d\u0435 \u0441\u0442\u0430\u0432\u0438\u0442\u0441\u044f.</p>` : '';

    if (inside) {
      showResult(`
        <span class="result-status result-status--ok">\u041d\u043e\u0432\u0433\u043e\u0440\u043e\u0434\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c</span>
        <h3>${escapeHtml(name)}</h3>
        <p class="result-meta">${escapeHtml(item.display_name)}</p>
        ${historicLine}
        ${hasCoords ? hitListHtml(hits) : ''}
        <p>\u041e\u0431\u0440\u0430\u0449\u0430\u0439\u0442\u0435\u0441\u044c \u0432 \u0430\u0440\u0445\u0438\u0432 \u041d\u043e\u0432\u0433\u043e\u0440\u043e\u0434\u0441\u043a\u043e\u0439 \u043e\u0431\u043b\u0430\u0441\u0442\u0438.</p>
        <p class="result-meta">${summaryLine(what, shownYear)}</p>
      `);
      return;
    }

    showResult(`
      <span class="result-status result-status--warn">\u0412\u043d\u0435 \u041d\u043e\u0432\u0433\u043e\u0440\u043e\u0434\u0441\u043a\u043e\u0439 \u043e\u0431\u043b\u0430\u0441\u0442\u0438</span>
      <h3>${escapeHtml(name)}</h3>
      <p class="result-meta">${escapeHtml(item.display_name)}</p>
      <p><strong>\u0421\u043e\u0432\u0440\u0435\u043c\u0435\u043d\u043d\u044b\u0439 \u0440\u0435\u0433\u0438\u043e\u043d:</strong> ${escapeHtml(state)}${county ? ' \xb7 ' + escapeHtml(county) : ''}.</p>
      ${historicLine}
      ${hasCoords ? hitListHtml(hits) : ''}
      <p>\u041e\u0431\u0440\u0430\u0449\u0430\u0439\u0442\u0435\u0441\u044c \u0432 \u0430\u0440\u0445\u0438\u0432: <strong>${escapeHtml(state)}</strong>${county ? `, \u0443\u0442\u043e\u0447\u043d\u0438\u0442\u0435 ${escapeHtml(county)}` : ''}.</p>
      <p class="result-meta">${summaryLine(what, shownYear)}</p>
    `);
  }

  function showNotFound(place) {
    showResult(`
      <span class="result-status result-status--muted">Не найдено</span>
      <h3>${escapeHtml(place)}</h3>
      <p>Место нет ни во встроенном списке Новгородской области, ни в онлайн-справочнике. Проверьте написание или уточните регион вручную.</p>
    `);
  }

  function showNetworkError() {
    showResult(`
      <span class="result-status result-status--muted">Онлайн-проверка недоступна</span>
      <h3>Не удалось получить регион</h3>
      <p>Сервис Nominatim не ответил. Проверьте подключение или уточните регион вручную.</p>
    `);
  }

  async function geocodePlace(placeNameText, what, year) {
    const serial = ++searchSerial;
    showResult('<span class="result-status result-status--muted">Проверка</span><p>Ищем современный регион через онлайн-справочник…</p>');
    const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
      format: 'jsonv2',
      limit: '5',
      acceptLanguage: 'ru',
      addressdetails: '1',
      countrycodes: 'ru',
      q: placeNameText
    });
    try {
      const response = await fetch(url, { headers: { 'Accept-Language': 'ru' } });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const items = await response.json();
      if (serial !== searchSerial) return;
      if (!items.length) {
        showNotFound(placeNameText);
        return;
      }
      showExternalResult(items[0], what, year);
      if (items.length > 1) renderExternalCandidates(items, what, year);
    } catch (error) {
      if (serial === searchSerial) showNetworkError();
    }
  }

  let suggestionItems = [];
  let activeIndex = 0;

  function hideSuggestions() {
    els.suggestions.hidden = true;
    els.placeInput.setAttribute('aria-expanded', 'false');
  }

  function highlightName(name, query) {
    const index = normalize(name).indexOf(normalize(query));
    if (index < 0) return escapeHtml(name);
    return escapeHtml(name.slice(0, index)) + '<mark>' + escapeHtml(name.slice(index, index + query.length)) + '</mark>' + escapeHtml(name.slice(index + query.length));
  }

  function updateSuggestions() {
    const query = normalize(els.placeInput.value);
    if (query.length < 2) {
      suggestionItems = [];
      hideSuggestions();
      return;
    }

    // Поиск идёт по ВСЕМ загруженным картам, а не только по активному году.
    const places = geo.searchPlaces(query, mapVariants, settlements, 10);
    const districts = geo.searchDistricts(query, mapVariants, 6);
    suggestionItems = places.concat(districts).slice(0, 12);
    activeIndex = 0;

    if (!suggestionItems.length) {
      els.suggestions.innerHTML = `<button class="suggestion suggestion--online" type="button" data-online="1">
        <strong>${escapeHtml(els.placeInput.value.trim())}</strong>
        <small>\u041f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c \u043e\u043d\u043b\u0430\u0439\u043d \u043f\u043e \u0441\u0442\u0430\u0440\u044b\u043c \u0433\u0440\u0430\u043d\u0438\u0446\u0430\u043c</small>
      </button>`;
      els.suggestions.hidden = false;
      return;
    }

    els.suggestions.innerHTML = suggestionItems.map((entry, index) => {
      const isDistrict = entry.type === 'uezd';
      const label = isDistrict ? entry.district.name : entry.place.name;
      const range = entry.variant ? entry.variant.from + '\u2013' + entry.variant.to : availableRanges();
      const allRanges = entry.hits && entry.hits.length
        ? entry.hits.map((hit) => hit.variant.from + '\u2013' + hit.variant.to).join(', ')
        : range;
      const area = isDistrict
        ? (entry.district.modernArea || geo.detectModernArea(entry.district) || '\u043e\u0431\u043b\u0430\u0441\u0442\u044c \u043d\u0435 \u0443\u043a\u0430\u0437\u0430\u043d\u0430')
        : entry.place.district;
      const detail = isDistrict
        ? `\u0423\u0435\u0437\u0434 \u043d\u0430 \u043a\u0430\u0440\u0442\u0435 ${escapeHtml(range)} \u00b7 ${escapeHtml(area)}`
        : `${escapeHtml(entry.place.kind || '\u043c\u0435\u0441\u0442\u043e')} \u00b7 ${escapeHtml(area || '\u0440\u0430\u0439\u043e\u043d \u043d\u0435 \u0443\u043a\u0430\u0437\u0430\u043d')}${entry.hits && entry.hits.length ? ` \u00b7 \u043a\u0430\u0440\u0442\u044b: ${escapeHtml(allRanges)}` : ''}`;
      return `<button class="suggestion${isDistrict ? ' suggestion--uezd' : ''}${index === activeIndex ? ' is-active' : ''}" type="button" role="option" data-index="${index}">
        <strong>${highlightName(label, els.placeInput.value)}</strong>
        <small>${detail}</small>
      </button>`;
    }).join('');
    els.suggestions.hidden = false;
    els.placeInput.setAttribute('aria-expanded', 'true');
  }

  function chooseSuggestion(index) {
    const entry = suggestionItems[index];
    if (!entry) return;
    if (entry.type === 'uezd') {
      els.placeInput.value = entry.district.name;
      hideSuggestions();
      runReferenceSearch(entry.district.name);
      showUezdResult(entry);
      return;
    }
    const place = entry.place;
    els.placeInput.value = place.name;
    hideSuggestions();
    runReferenceSearch(place.name);
    showLocalResult(place, '', Number(els.yearInput.value) || START_YEAR);
  }

  els.placeInput.addEventListener('input', updateSuggestions);
  els.placeInput.addEventListener('keydown', (event) => {
    if (els.suggestions.hidden) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (suggestionItems.length) activeIndex = Math.min(activeIndex + 1, suggestionItems.length - 1);
      updateSuggestions();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      updateSuggestions();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!suggestionItems.length) {
        hideSuggestions();
        const queryText = els.placeInput.value.trim();
        if (queryText) geocodePlace(queryText, '', Number(els.yearInput.value) || START_YEAR);
      } else {
        chooseSuggestion(activeIndex);
      }
    } else if (event.key === 'Escape') {
      hideSuggestions();
    }
  });
  els.suggestions.addEventListener('click', (event) => {
    const button = event.target.closest('.suggestion');
    if (!button) return;
    if (button.dataset.online) {
      hideSuggestions();
      const queryText = els.placeInput.value.trim();
      if (queryText) geocodePlace(queryText, '', Number(els.yearInput.value) || START_YEAR);
      return;
    }
    chooseSuggestion(Number(button.dataset.index));
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.search-wrap')) hideSuggestions();
  });

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    hideSuggestions();
    const placeText = els.placeInput.value.trim();
    let year = parseInt(els.yearInput.value, 10);
    if (!Number.isFinite(year) || year < firstYear || year > CURRENT_YEAR) year = START_YEAR;
    els.yearInput.value = String(year);
    const what = '';
    if (!placeText) {
      showResult('<span class="result-status result-status--muted">Нужно место</span><p>Укажите город, посёлок или деревню.</p>');
      return;
    }
    runReferenceSearch(placeText);
    const normalized = normalize(placeText);
    const local = settlements.find((place) => normalize(place.name) === normalized);
    if (local) {
      showLocalResult(local, what, year);
      return;
    }
    // Места из данных самих карт (places/settlements) должны находиться
    // и при отправке формы, а не только через выпадающие подсказки.
    const placeMatches = geo.searchPlaces(placeText, mapVariants, settlements, 3);
    const mapPlace = placeMatches.find((entry) => normalize(entry.place.name) === normalized);
    if (mapPlace) {
      showLocalResult(mapPlace.place, what, year);
      return;
    }
    const uezd = matchesUezd(placeText);
    if (uezd) {
      showUezdResult(uezd);
      return;
    }
    geocodePlace(placeText, what, year);
  });

  renderHistory(START_YEAR);
})();
