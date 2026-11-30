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

  function districtRings(district) {
    if (!district || typeof district !== 'object') return [];
    const rings = Array.isArray(district.rings) ? district.rings.slice() : [];
    if (Array.isArray(district.ring) && district.ring.length) rings.unshift(district.ring);
    return rings;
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

  function locatePoint(lng, lat, variants, preferredVariant) {
    const list = Array.isArray(variants) ? variants : [];
    const ordered = preferredVariant
      ? [preferredVariant].concat(list.filter((variant) => variant !== preferredVariant))
      : list.slice();
    for (const variant of ordered) {
      const district = findDistrictAt(lng, lat, variant && variant.data);
      if (!district) continue;
      const modernArea = district.modernArea || modernAreaAt(lng, lat) || '';
      return { variant: variant, district: district, modernArea: modernArea };
    }
    return null;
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

  function searchPlaces(query, variants, settlements, limit) {
    const needle = normalize(query);
    if (needle.length < 2) return [];
    const matches = [];
    (Array.isArray(settlements) ? settlements : []).forEach((place) => {
      if (!place || typeof place.name !== 'string') return;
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
      const lng = Number(place.lon);
      const lat = Number(place.lat);
      const located = locatePoint(lng, lat, variants);
      results.push({
        type: 'place',
        place: place,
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
    districtPoint: districtPoint,
    findDistrictAt: findDistrictAt,
    locatePoint: locatePoint,
    searchDistricts: searchDistricts,
    searchPlaces: searchPlaces
  };
})();
