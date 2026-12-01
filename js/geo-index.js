(function () {
  'use strict';

  // Универсальный гео-индекс: работает со всеми загруженными картами,
  // а не только с картой, выбранной ползунком года.
  function normalize(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/ё/g, 'е').trim();
  }

  function shortName(value) {
    return String(value == null ? '' : value).replace(/\s+уезд$/i, '').trim();
  }

  function pointInRing(lng, lat, ring) {
    if (!Array.isArray(ring) || ring.length < 3) return false;
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = Number(ring[i][0]);
      const yi = Number(ring[i][1]);
      const xj = Number(ring[j][0]);
      const yj = Number(ring[j][1]);
      if (![xi, yi, xj, yj].every(Number.isFinite)) continue;
      if (((yi > lat) !== (yj > lat)) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function boundsOf(points) {
    if (!Array.isArray(points) || !points.length) return null;
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    points.forEach((point) => {
      if (!Array.isArray(point) || point.length < 2) return;
      const x = Number(point[0]);
      const y = Number(point[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      west = Math.min(west, x);
      east = Math.max(east, x);
      south = Math.min(south, y);
      north = Math.max(north, y);
    });
    return Number.isFinite(west) ? [west, south, east, north] : null;
  }

  function insideBounds(lng, lat, box) {
    return !!box && lng >= box[0] && lng <= box[2] && lat >= box[1] && lat <= box[3];
  }

  function centroidOfRing(ring) {
    if (!Array.isArray(ring) || !ring.length) return null;
    let crossSum = 0, cx = 0, cy = 0, sx = 0, sy = 0, count = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const x0 = Number(ring[j][0]);
      const y0 = Number(ring[j][1]);
      const x1 = Number(ring[i][0]);
      const y1 = Number(ring[i][1]);
      if (![x0, y0, x1, y1].every(Number.isFinite)) continue;
      const cross = x0 * y1 - x1 * y0;
      crossSum += cross;
      cx += (x0 + x1) * cross;
      cy += (y0 + y1) * cross;
      sx += x1;
      sy += y1;
      count += 1;
    }
    if (!count) return null;
    const average = [sx / count, sy / count];
    if (Math.abs(crossSum) < 1e-12) return average;
    const centroid = [cx / (3 * crossSum), cy / (3 * crossSum)];
    return pointInRing(centroid[0], centroid[1], ring) ? centroid : average;
  }

  function isClosedRing(points) {
    return Array.isArray(points) && points.length >= 4 &&
      Array.isArray(points[0]) && Array.isArray(points[points.length - 1]) &&
      points[0][0] === points[points.length - 1][0] &&
      points[0][1] === points[points.length - 1][1];
  }

  function districtRings(district) {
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
    // Импортированные замкнутые полилинии тоже являются контурами: без этого
    // поиск по точке не находил районы, нарисованные линиями, а не заливкой.
    if (Array.isArray(district.lines)) district.lines.forEach(add);
    return rings;
  }

  function dedupePoints(points) {
    if (!Array.isArray(points)) return [];
    const result = [];
    points.forEach((point) => {
      if (!Array.isArray(point) || point.length < 2) return;
      const current = [Number(point[0]), Number(point[1])];
      if (!Number.isFinite(current[0]) || !Number.isFinite(current[1])) return;
      const previous = result[result.length - 1];
      if (!previous || previous[0] !== current[0] || previous[1] !== current[1]) result.push(current);
    });
    return result;
  }

  function ensureClosed(points) {
    const clean = dedupePoints(points);
    if (clean.length < 3) return clean;
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) return clean;
    return clean.concat([first.slice()]);
  }

  function looksLikeDistrictName(name) {
    const value = normalize(name);
    return value.indexOf('уезд') >= 0 || value.indexOf('uezd') >= 0 ||
      value.indexOf('район') >= 0 || value.indexOf('raion') >= 0 ||
      value.indexOf('district') >= 0;
  }

  // Приводим уже сохранённые карты к виду, пригодному для поиска по точке.
  // Раньше незамкнутые полилинии уездов/районов игнорировались, а слои
  // «Область района N» попадали в patches и вообще не участвовали в поиске.
  // Теперь в поиске участвуют все patch-контуры с тремя и более точками.
  function normalizeMapData(data) {
    if (!data || !Array.isArray(data.districts)) return data;
    let districts = data.districts.slice();
    let patches = Array.isArray(data.patches) ? data.patches.slice() : [];
    const existingNames = new Set(districts.map((district) => normalize(district && district.name)));
    const converted = [];
    patches.forEach((patch) => {
      if (!patch || typeof patch !== 'object') return;
      const points = Array.isArray(patch.points) ? patch.points : [];
      if (points.length < 3) return;
      const name = patch.name || patch.shortName;
      if (!name) return;
      const normalizedName = normalize(name);
      // Контуры районов после 1926 года часто называют просто по городу
      // («Боровичи», «Валдай»), без слова «район». Такие polygons должны
      // участвовать в поиске; подписи хранятся отдельно в label.
      if (normalizedName.indexOf('границ') >= 0 || normalizedName.indexOf('boundary') >= 0) return;
      if (existingNames.has(normalizedName)) return;
      existingNames.add(normalizedName);
      converted.push({
        name: name,
        shortName: patch.shortName || name,
        modernArea: patch.modernArea || '',
        color: patch.color,
        fill: patch.fill,
        label: patch.label,
        ring: [],
        rings: [],
        lines: [points]
      });
    });
    if (converted.length) {
      districts = districts.concat(converted);
      const convertedNames = new Set(converted.map((district) => normalize(district.name)));
      patches = patches.filter((patch) => !convertedNames.has(normalize(patch && patch.name)));
    }
    districts = districts.map((district) => {
      if (!district || typeof district !== 'object') return district;
      const rings = [];
      const seen = new Set();
      function addRing(points) {
        const ring = ensureClosed(points);
        if (ring.length < 4) return;
        const key = ring.map((point) => point[0] + ',' + point[1]).join(';');
        if (seen.has(key)) return;
        seen.add(key);
        rings.push(ring);
      }
      if (Array.isArray(district.ring)) addRing(district.ring);
      if (Array.isArray(district.rings)) district.rings.forEach(addRing);
      if (Array.isArray(district.lines)) {
        district.lines.forEach((line) => {
          if (Array.isArray(line) && line.length >= 3) addRing(line);
        });
      }
      const lines = (Array.isArray(district.lines) ? district.lines : [])
        .map((line) => dedupePoints(line))
        .filter((line) => line.length >= 2);
      return Object.assign({}, district, {
        ring: rings[0] || (Array.isArray(district.ring) ? ensureClosed(district.ring) : []),
        rings: rings,
        lines: lines
      });
    });
    return Object.assign({}, data, { districts: districts, patches: patches });
  }

  function districtPoint(district) {
    if (!district || typeof district !== 'object') return null;
    if (Array.isArray(district.label) && district.label.length >= 2) return district.label;
    const rings = districtRings(district);
    for (const ring of rings) {
      const centroid = centroidOfRing(ring);
      if (centroid) return centroid;
    }
    const lines = Array.isArray(district.lines) ? district.lines : [];
    for (const line of lines) {
      if (Array.isArray(line) && line.length) return line[Math.floor(line.length / 2)];
    }
    return null;
  }

  function featureRings(feature) {
    const geometry = feature && feature.geometry;
    if (!geometry) return [];
    if (geometry.type === 'Polygon') return Array.isArray(geometry.coordinates) ? geometry.coordinates : [];
    if (geometry.type === 'MultiPolygon') {
      const result = [];
      (geometry.coordinates || []).forEach((polygon) => {
        if (Array.isArray(polygon)) polygon.forEach((ring) => result.push(ring));
      });
      return result;
    }
    return [];
  }

  function modernAreaAt(lng, lat) {
    const features = window.NOVGOROD_DISTRICTS;
    if (!Array.isArray(features)) return '';
    for (const feature of features) {
      const rings = featureRings(feature);
      for (const ring of rings) {
        if (pointInRing(lng, lat, ring)) {
          const props = feature.properties || {};
          return props.name || props.name_en || '';
        }
      }
    }
    return '';
  }

  function detectModernArea(district) {
    if (!district || district.modernArea) return district && district.modernArea ? district.modernArea : '';
    const point = districtPoint(district);
    return point ? modernAreaAt(point[0], point[1]) : '';
  }

  const indexCache = new WeakMap();

  function mapIndex(data) {
    if (!data || typeof data !== 'object') return { districts: [] };
    if (indexCache.has(data)) return indexCache.get(data);
    const districts = (Array.isArray(data.districts) ? data.districts : []).map((district) => {
      const rings = districtRings(district);
      const boxes = rings.map((ring) => ({ ring: ring, box: boundsOf(ring) })).filter((item) => item.box);
      let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
      boxes.forEach((item) => {
        west = Math.min(west, item.box[0]);
        south = Math.min(south, item.box[1]);
        east = Math.max(east, item.box[2]);
        north = Math.max(north, item.box[3]);
      });
      const box = Number.isFinite(west) ? [west, south, east, north] : null;
      return { district: district, rings: rings, boxes: boxes, box: box };
    });
    const result = { districts: districts };
    indexCache.set(data, result);
    return result;
  }

  function findDistrictAt(lng, lat, data) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
    const index = mapIndex(data);
    for (const item of index.districts) {
      if (!insideBounds(lng, lat, item.box)) continue;
      for (const candidate of item.boxes) {
        if (!insideBounds(lng, lat, candidate.box)) continue;
        if (pointInRing(lng, lat, candidate.ring)) return item.district;
      }
    }
    return null;
  }

  // Проверяем точку во ВСЕХ загруженных картах, а не только в первой подходящей.
  function locateAll(lng, lat, variants, preferredVariant) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return [];
    const list = Array.isArray(variants) ? variants : [];
    const ordered = preferredVariant
      ? [preferredVariant].concat(list.filter((variant) => variant !== preferredVariant))
      : list.slice();
    const hits = [];
    const seen = new Set();
    ordered.forEach((variant) => {
      if (!variant || seen.has(variant)) return;
      const district = findDistrictAt(lng, lat, variant.data);
      if (!district) return;
      seen.add(variant);
      hits.push({
        variant: variant,
        district: district,
        modernArea: district.modernArea || modernAreaAt(lng, lat) || ''
      });
    });
    return hits;
  }

  function locatePoint(lng, lat, variants, preferredVariant) {
    return locateAll(lng, lat, variants, preferredVariant)[0] || null;
  }

  function searchDistricts(query, variants, limit) {
    const needle = normalize(query);
    if (needle.length < 2) return [];
    const exact = [], starts = [], contains = [];
    const seen = new Set();
    (Array.isArray(variants) ? variants : []).forEach((variant) => {
      if (!variant || !variant.data || !Array.isArray(variant.data.districts)) return;
      variant.data.districts.forEach((district) => {
        if (!district || typeof district.name !== 'string') return;
        const key = variant.from + '-' + variant.to + '|' + district.name;
        if (seen.has(key)) return;
        seen.add(key);
        const names = [district.name, district.shortName, shortName(district.name)]
          .filter(Boolean).map(normalize);
        const entry = { type: 'uezd', district: district, variant: variant };
        if (names.some((name) => name === needle)) exact.push(entry);
        else if (names.some((name) => name.startsWith(needle))) starts.push(entry);
        else if (names.some((name) => name.indexOf(needle) !== -1)) contains.push(entry);
      });
    });
    const sortByYear = (a, b) => (b.variant.from - a.variant.from) || (b.variant.to - a.variant.to);
    exact.sort(sortByYear);
    starts.sort(sortByYear);
    contains.sort(sortByYear);
    return exact.concat(starts, contains).slice(0, limit || 12);
  }

  // Места берём и из справочника, и из данных самих карт (places/settlements),
  // чтобы поиск работал по координатам, которые нарисованы на загруженных картах.
  function collectPlaces(settlements, variants) {
    const seen = new Set();
    const places = [];
    function add(place) {
      if (!place || typeof place.name !== 'string') return;
      const lng = Number(place.lon != null ? place.lon : place.lng);
      const lat = Number(place.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
      const key = normalize(place.name) + '|' + lng + '|' + lat;
      if (seen.has(key)) return;
      seen.add(key);
      places.push({
        name: place.name,
        kind: place.kind || '',
        district: place.district || '',
        lon: lng,
        lat: lat
      });
    }
    (Array.isArray(settlements) ? settlements : []).forEach(add);
    (Array.isArray(variants) ? variants : []).forEach((variant) => {
      const data = variant && variant.data;
      if (!data) return;
      ['places', 'settlements'].forEach((key) => {
        if (!Array.isArray(data[key])) return;
        data[key].forEach((place) => {
          if (!place || typeof place !== 'object') return;
          const coords = Array.isArray(place.coords) ? place.coords : null;
          add({
            name: place.name,
            kind: place.kind || '\u043c\u0435\u0441\u0442\u043e \u043d\u0430 \u043a\u0430\u0440\u0442\u0435',
            district: place.district || '',
            lon: place.lon != null ? place.lon : place.lng != null ? place.lng : (coords && coords[0]),
            lat: place.lat != null ? place.lat : (coords && coords[1])
          });
        });
      });
    });
    return places;
  }

  function searchPlaces(query, variants, settlements, limit) {
    const needle = normalize(query);
    if (needle.length < 2) return [];
    const matches = [];
    collectPlaces(settlements, variants).forEach((place) => {
      const name = normalize(place.name);
      let rank = -1;
      if (name === needle) rank = 0;
      else if (name.startsWith(needle)) rank = 1;
      else if (name.indexOf(needle) !== -1) rank = 2;
      if (rank >= 0) matches.push({ place: place, rank: rank });
    });
    matches.sort((a, b) => a.rank - b.rank || normalize(a.place.name).localeCompare(normalize(b.place.name)));
    const results = [];
    for (const match of matches) {
      const place = match.place;
      const hits = locateAll(place.lon, place.lat, variants);
      const located = hits[0] || null;
      results.push({
        type: 'place',
        place: place,
        hits: hits,
        variant: located ? located.variant : null,
        district: located ? located.district : null,
        modernArea: located ? located.modernArea : (place.district || ''),
        rank: match.rank
      });
      if (results.length >= (limit || 12)) break;
    }
    return results;
  }

  window.NovgorodGeoIndex = {
    normalize: normalize,
    shortName: shortName,
    pointInRing: pointInRing,
    boundsOf: boundsOf,
    modernAreaAt: modernAreaAt,
    detectModernArea: detectModernArea,
    normalizeMapData: normalizeMapData,
    districtPoint: districtPoint,
    findDistrictAt: findDistrictAt,
    locateAll: locateAll,
    locatePoint: locatePoint,
    searchDistricts: searchDistricts,
    searchPlaces: searchPlaces
  };
})();
