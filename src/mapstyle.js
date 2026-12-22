// mapstyle.js — our own look for the free OpenFreeMap tiles (OpenMapTiles schema): a warm paper table, white streets, basil parks, few words.
// Everything a hungry person does not need is left out: no shop names (our food pins are the shops), no borders, no house numbers.
// No `glyphs` address on purpose: MapLibre then draws the letters on the phone with the app's own fonts, so no font files are asked for anywhere.
const TILES = import.meta.env?.VITE_MAP_TILES || 'https://tiles.openfreemap.org/planet'
export const MAP = { land: '#FBF1DC', block: '#F7E9CE', house: '#F0DFBF', park: '#D6E5B4', wood: '#C6DAA0', field: '#E7E6BE', water: '#B9DEE4', street: '#FFFFFF', edge: '#EBD8B4', big: '#FFE9B4', bigEdge: '#EBC988', rail: '#D9C4A0', ink: '#22130C', word: '#75604F', green: '#4F6B25', sea: '#2F6F7C' }
const W = ['Archivo Bold', 'Archivo'], A = ['Anton'], src = { source: 'map' }
const wide = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s], cls = (...c) => ['match', ['get', 'class'], c, true, false]
const line = (id, filter, color, width, more = {}) => ({ id, type: 'line', ...src, 'source-layer': 'transportation', filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...more } })
const SMALL = cls('minor', 'service', 'track'), MID = cls('tertiary', 'secondary'), BIG = cls('primary', 'trunk', 'motorway'), up = ['!=', ['get', 'brunnel'], 'tunnel']
const words = (id, layer, filter, layout, color, more = {}) => ({ id, type: 'symbol', ...src, 'source-layer': layer, ...(filter && { filter }), layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': W, 'text-padding': 12, ...layout }, paint: { 'text-color': color, 'text-halo-color': 'rgba(255,251,242,.92)', 'text-halo-width': 1.6, ...more } })
export const mapStyle = () => ({
  version: 8, sources: { map: { type: 'vector', url: TILES } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': MAP.land } },
    { id: 'use', type: 'fill', ...src, 'source-layer': 'landuse', filter: cls('school', 'hospital', 'university', 'college', 'commercial', 'retail', 'industrial', 'stadium'), paint: { 'fill-color': MAP.block } },
    { id: 'field', type: 'fill', ...src, 'source-layer': 'landuse', filter: cls('cemetery', 'pitch', 'playground', 'track', 'zoo'), paint: { 'fill-color': MAP.field } },
    { id: 'park', type: 'fill', ...src, 'source-layer': 'park', paint: { 'fill-color': MAP.park } },
    { id: 'grass', type: 'fill', ...src, 'source-layer': 'landcover', filter: cls('grass', 'wetland'), paint: { 'fill-color': MAP.park } },
    { id: 'wood', type: 'fill', ...src, 'source-layer': 'landcover', filter: cls('wood'), paint: { 'fill-color': MAP.wood } },
    { id: 'stream', type: 'line', ...src, 'source-layer': 'waterway', paint: { 'line-color': MAP.water, 'line-width': wide(12, 1, 17, 6) } },
    { id: 'water', type: 'fill', ...src, 'source-layer': 'water', paint: { 'fill-color': MAP.water } },
    { id: 'house', type: 'fill', ...src, 'source-layer': 'building', minzoom: 14.5, paint: { 'fill-color': MAP.house, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.3, 1] } },
    { ...line('rail', cls('rail', 'transit'), MAP.rail, wide(12, 1, 17, 2.5), { 'line-dasharray': [3, 2.2] }), minzoom: 13 },
    { ...line('path', cls('path', 'pedestrian'), '#FFFFFF', wide(14, 1, 17, 3.5), { 'line-dasharray': [1.6, 1.4] }), minzoom: 14.5 },
    { ...line('small-edge', ['all', SMALL, up], MAP.edge, wide(13, 1.4, 15, 6, 17, 17)), minzoom: 13 },
    line('mid-edge', ['all', MID, up], MAP.edge, wide(11, 1.6, 15, 10.5, 17, 24)),
    line('big-edge', ['all', BIG, up], MAP.bigEdge, wide(9, 1.6, 15, 13, 17, 30)),
    { ...line('small', ['all', SMALL, up], MAP.street, wide(13, 0.8, 15, 4.4, 17, 14)), minzoom: 13 },
    line('mid', ['all', MID, up], MAP.street, wide(11, 0.8, 15, 8.4, 17, 21)),
    line('big', ['all', BIG, up], MAP.big, wide(9, 0.8, 15, 10.6, 17, 26)),
    words('street-names', 'transportation_name', cls('minor', 'tertiary', 'secondary', 'primary', 'trunk'), { 'symbol-placement': 'line', 'text-size': wide(14, 11, 17, 14), 'symbol-spacing': 340, 'text-max-angle': 30 }, MAP.word),
    words('park-names', 'park', ['==', ['geometry-type'], 'Point'], { 'text-size': 12, 'text-max-width': 7 }, MAP.green),
    words('water-names', 'water_name', null, { 'text-size': 13, 'text-max-width': 8, 'text-letter-spacing': 0.04 }, MAP.sea, { 'text-halo-width': 0 }),
    { ...words('areas', 'place', cls('suburb', 'quarter', 'neighbourhood', 'village', 'town'), { 'text-font': A, 'text-size': wide(11, 13, 15, 22), 'text-letter-spacing': 0.05, 'text-max-width': 7, 'text-padding': 30 }, '#8A6F55'), maxzoom: 15.6 },
    { ...words('city', 'place', cls('city'), { 'text-font': A, 'text-size': wide(8, 18, 12, 30), 'text-letter-spacing': 0.03 }, MAP.ink), maxzoom: 12.5 },
  ],
})
/** The two fonts of the map, ready before the first letter is drawn (or not: then the phone's own font stands in). */
export const mapFonts = () => Promise.race([Promise.all(['700 48px Archivo', '400 48px Anton'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 1500))])
