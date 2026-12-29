// Leaflet-compatible facade over MapLibre GL JS (vendored under vendor/maplibre-gl,
// 3-Clause BSD). The existing map/report code keeps using the small `L` surface it
// already relies on; underneath, MapLibre provides continuous fractional zoom
// (the smooth, gradual zoom of Project NOAH's Mapbox-based map) instead of
// Leaflet's snapped whole-level steps, and the original design system (CSS
// classes, popups, markers) is preserved rather than copied from any other site.
const GL = globalThis.maplibregl;
let uid = 0;

function nextId(prefix) {
  uid += 1;
  return prefix + "-" + uid;
}

function normLatLng(value) {
  return Array.isArray(value) ? [value[0], value[1]] : [value.lat, value.lng];
}

class Emitter {
  constructor() {
    this._handlers = new Map();
  }
  on(event, handler) {
    const list = this._handlers.get(event) || [];
    list.push({ handler, once: false });
    this._handlers.set(event, list);
    return this;
  }
  once(event, handler) {
    const list = this._handlers.get(event) || [];
    list.push({ handler, once: true });
    this._handlers.set(event, list);
    return this;
  }
  fire(event, arg) {
    const list = this._handlers.get(event);
    if (!list?.length) return;
    this._handlers.set(event, list.filter(entry => !entry.once));
    for (const entry of list) entry.handler(arg);
  }
}

function decoratePopup(popup) {
  // Reuse the existing popup styling/e2e hooks, which target Leaflet class names.
  const container = popup.getElement();
  if (!container) return;
  container.classList.add("leaflet-popup");
  container.querySelector(".maplibregl-popup-content")?.classList.add("leaflet-popup-content-wrapper", "leaflet-popup-content");
  container.querySelector(".maplibregl-popup-tip")?.classList.add("leaflet-popup-tip");
  container.querySelector(".maplibregl-popup-close-button")?.classList.add("leaflet-popup-close-button");
}

function tooltipNode(content) {
  if (typeof content === "string") {
    const span = document.createElement("span");
    span.textContent = content;
    return span;
  }
  return content;
}

class GLMap {
  constructor(map) {
    this._map = map;
    this._layers = new Set();
    this._pending = [];
    this._loaded = false;
    this._popupOwner = null;
    this.attributionControl = { setPrefix() {} };
    this._zoomHandlers = [];
    this._lastRoundedZoom = Math.round(map.getZoom());
    this._moveHandlers = [];
    this._lastMoveKey = null;
    this._lastMoveTime = 0;
    map.on("zoomend", () => this._dispatchZoomEnd());
    map.on("moveend", () => this._dispatchMoveEnd());
    map.getContainer().classList.add("leaflet-container");
    map.on("load", () => {
      this._loaded = true;
      map.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.add("leaflet-control-attribution");
      const pending = this._pending.splice(0);
      pending.forEach(run => run());
    });
  }
  _dispatchMoveEnd() {
    this._dispatchZoomEnd();
    // MapLibre can emit a second moveend after the remote style finishes loading
    // even though nothing moved. Leaflet fires once per settled view, and the app
    // schedules a marker rebuild from moveend, so suppress an identical view
    // repeated inside a short settle window; real pans take longer than that.
    const center = this._map.getCenter();
    const key = center.lng.toFixed(6) + "," + center.lat.toFixed(6) + "," + Math.round(this._map.getZoom());
    const now = Date.now();
    if (key === this._lastMoveKey && now - this._lastMoveTime < 1000) { console.error("[ppfm-trace] moveend suppressed", key); return; }
    this._lastMoveKey = key;
    this._lastMoveTime = now;
    console.error("[ppfm-trace] moveend dispatch", key);
    const handlers = this._moveHandlers;
    this._moveHandlers = handlers.filter(entry => !entry.once);
    handlers.forEach(entry => entry.fn());
  }
  _dispatchZoomEnd() {
    // App logic assumes whole zoom levels (cluster rebuilds, popup focus). Only
    // surface a zoomend when the rounded level actually changed, and dispatch it
    // ahead of moveend handlers, matching the order the Leaflet code relies on.
    const zoom = Math.round(this._map.getZoom());
    if (zoom === this._lastRoundedZoom) return;
    this._lastRoundedZoom = zoom;
    console.error("[ppfm-trace] zoomend dispatch", zoom);
    const handlers = this._zoomHandlers;
    this._zoomHandlers = handlers.filter(entry => !entry.once);
    handlers.forEach(entry => entry.fn());
  }
  _whenReady(run) {
    if (this._loaded) run();
    else this._pending.push(run);
  }
  _register(layer) {
    this._layers.add(layer);
  }
  _addBasemap(tilesUrl, attribution, maxZoom) {
    const tiles = tilesUrl.includes("{s}")
      ? ["a", "b", "c", "d"].map(subdomain => tilesUrl.replace("{s}", subdomain))
      : [tilesUrl];
    this._whenReady(() => {
      if (this._map.getSource("ppfm-basemap")) return;
      this._map.addSource("ppfm-basemap", {
        type: "raster",
        tiles,
        tileSize: 256,
        ...(maxZoom ? { maxzoom: maxZoom } : {}),
        attribution
      });
      const first = this._map.getStyle()?.layers?.[0]?.id;
      this._map.addLayer({ id: "ppfm-basemap", type: "raster", source: "ppfm-basemap" }, first);
    });
  }
  setView(center, zoom, opts = {}) {
    const [lat, lng] = normLatLng(center);
    const target = { center: [lng, lat] };
    if (zoom != null) target.zoom = zoom;
    if (opts.animate === false) {
      this._map.jumpTo(target);
    } else {
      // Leaflet durations are in seconds; MapLibre easings take milliseconds.
      const duration = opts.duration == null ? 600 : (opts.duration > 10 ? opts.duration : opts.duration * 1000);
      this._map.easeTo({ ...target, duration });
    }
    return this;
  }
  getZoom() {
    // App logic (cluster thresholds, server-cluster RPC zoom) was written for
    // whole levels; the visual zoom stays fractional underneath.
    return Math.round(this._map.getZoom());
  }
  getCenter() {
    const center = this._map.getCenter();
    return { lat: center.lat, lng: center.lng };
  }
  getBounds() {
    return this._map.getBounds();
  }
  invalidateSize() {
    this._map.resize();
    return this;
  }
  project(latlng) {
    const [lat, lng] = normLatLng(latlng);
    const point = this._map.project([lng, lat]);
    return { x: point.x, y: point.y };
  }
  on(event, handler) {
    if (event === "zoomend") {
      this._zoomHandlers.push({ fn: handler, once: false });
      return this;
    }
    if (event === "moveend") {
      this._moveHandlers.push({ fn: handler, once: false });
      return this;
    }
    if (event === "click") {
      this._map.on("click", entry => handler({ latlng: { lat: entry.lngLat.lat, lng: entry.lngLat.lng }, lngLat: entry.lngLat }));
    } else {
      this._map.on(event, handler);
    }
    return this;
  }
  once(event, handler) {
    if (event === "zoomend") {
      this._zoomHandlers.push({ fn: handler, once: true });
      return this;
    }
    if (event === "moveend") {
      this._moveHandlers.push({ fn: handler, once: true });
      return this;
    }
    if (event === "click") {
      this._map.once("click", entry => handler({ latlng: { lat: entry.lngLat.lat, lng: entry.lngLat.lng }, lngLat: entry.lngLat }));
    } else {
      this._map.once(event, handler);
    }
    return this;
  }
  hasLayer(layer) {
    return this._layers.has(layer);
  }
  removeLayer(layer) {
    this._layers.delete(layer);
    layer.remove?.();
    return this;
  }
}

function resolveMap(target) {
  return target instanceof LayerGroup ? target._map : target;
}

class LayerGroup {
  constructor() {
    this._layers = new Set();
    this._map = null;
  }
  addTo(map) {
    this._map = map;
    return this;
  }
  addLayer(layer) {
    this._layers.add(layer);
    if (this._map) layer.addTo(this);
    return this;
  }
  removeLayer(layer) {
    this._layers.delete(layer);
    layer.remove?.();
    return this;
  }
  hasLayer(layer) {
    return this._layers.has(layer);
  }
  clearLayers() {
    for (const layer of [...this._layers]) layer.remove?.();
    this._layers.clear();
    return this;
  }
  remove() {
    this.clearLayers();
    this._map = null;
    return this;
  }
}

function markerElement(icon, opts) {
  const element = document.createElement("div");
  element.classList.add("leaflet-marker-icon");
  if (icon) {
    if (icon.className) element.classList.add(...icon.className.split(/\s+/).filter(Boolean));
    if (icon.html) {
      if (typeof icon.html === "string") element.innerHTML = icon.html;
      else element.append(icon.html);
    }
    if (icon.iconSize) {
      element.style.width = icon.iconSize[0] + "px";
      element.style.height = icon.iconSize[1] + "px";
    }
  } else {
    element.classList.add("ppfm-default-pin");
  }
  element.tabIndex = 0;
  element.setAttribute("role", "button");
  if (opts.title) element.title = opts.title;
  if (opts.alt) element.setAttribute("aria-label", opts.alt);
  return element;
}

class Marker extends Emitter {
  constructor(latlng, opts = {}) {
    super();
    this._latlng = normLatLng(latlng);
    this._element = markerElement(opts.icon, opts);
    this._gl = null;
    this._map = null;
    this._popupContent = null;
    this._popup = null;
    this._element.addEventListener("click", event => {
      event.stopPropagation();
      this.fire("click", {});
      if (this._popupContent && !this._popup) this.openPopup();
    });
    this._element.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        this.fire("click", {});
        if (this._popupContent && !this._popup) this.openPopup();
      }
    });
  }
  addTo(target) {
    const wrap = resolveMap(target);
    this._map = wrap;
    wrap._register(this);
    if (target instanceof LayerGroup) target._layers.add(this);
    this._gl = new GL.Marker({ element: this._element, anchor: "center" })
      .setLngLat([this._latlng[1], this._latlng[0]])
      .addTo(wrap._map);
    this.fire("add");
    return this;
  }
  setLatLng(latlng) {
    this._latlng = normLatLng(latlng);
    this._gl?.setLngLat([this._latlng[1], this._latlng[0]]);
    this._popup?.setLngLat([this._latlng[1], this._latlng[0]]);
    return this;
  }
  getLatLng() {
    return { lat: this._latlng[0], lng: this._latlng[1] };
  }
  getElement() {
    return this._element;
  }
  bindPopup(content) {
    this._popupContent = content;
    return this;
  }
  openPopup() {
    console.error("[ppfm-trace] popup open call", this._latlng.join(","));
    if (!this._popupContent || !this._map || this._popup) return this;
    if (this._map._popupOwner && this._map._popupOwner !== this) this._map._popupOwner.closePopup();
    const popup = new GL.Popup({ closeButton: true, closeOnClick: true, maxWidth: "320px", anchor: "bottom", offset: [0, -18] });
    popup.setDOMContent(this._popupContent).setLngLat([this._latlng[1], this._latlng[0]]).addTo(this._map._map);
    decoratePopup(popup);
    this._popup = popup;
    this._map._popupOwner = this;
    popup.on("close", () => {
      if (this._popup !== popup) return;
      this._popup = null;
      if (this._map._popupOwner === this) this._map._popupOwner = null;
      this.fire("popupclose");
    });
    this.fire("popupopen");
    return this;
  }
  closePopup() {
    if (this._popup) throw new Error("[ppfm-trace] popup-close: " + (new Error().stack || "").split("\n").slice(1, 6).join(" | "));
    this._popup?.remove();
    return this;
  }
  remove() {
    if (this._popup) console.error("[ppfm-trace] marker.remove with popup", this._latlng.join(","));
    this.closePopup();
    this._gl?.remove();
    this._gl = null;
    this._map?._layers.delete(this);
    return this;
  }
}

class CircleMarker extends Emitter {
  constructor(latlng, opts = {}) {
    super();
    this._latlng = normLatLng(latlng);
    this._opts = opts;
    const element = document.createElement("div");
    element.classList.add("leaflet-marker-icon");
    if (opts.className) element.classList.add(...opts.className.split(/\s+/).filter(Boolean));
    const diameter = (opts.radius || 10) * 2;
    element.style.width = diameter + "px";
    element.style.height = diameter + "px";
    element.style.borderRadius = "50%";
    if (opts.color) element.style.border = (opts.weight || 2) + "px solid " + opts.color;
    if (opts.fillColor) {
      element.style.background = opts.fillOpacity != null && opts.fillOpacity < 1
        ? "color-mix(in srgb, " + opts.fillColor + " " + Math.round(opts.fillOpacity * 100) + "%, transparent)"
        : opts.fillColor;
    }
    if (opts.interactive === false) element.style.pointerEvents = "none";
    this._element = element;
    this._gl = null;
    this._map = null;
  }
  addTo(target) {
    const wrap = resolveMap(target);
    this._map = wrap;
    wrap._register(this);
    if (target instanceof LayerGroup) target._layers.add(this);
    this._gl = new GL.Marker({ element: this._element, anchor: "center" })
      .setLngLat([this._latlng[1], this._latlng[0]])
      .addTo(wrap._map);
    return this;
  }
  setLatLng(latlng) {
    this._latlng = normLatLng(latlng);
    this._gl?.setLngLat([this._latlng[1], this._latlng[0]]);
    return this;
  }
  getElement() {
    return this._element;
  }
  remove() {
    this._gl?.remove();
    this._gl = null;
    this._map?._layers.delete(this);
    return this;
  }
}

function circleFeature(center, radiusMeters) {
  const [lat, lng] = normLatLng(center);
  const points = [];
  const metersPerDegree = 111320;
  for (let i = 0; i <= 48; i += 1) {
    const angle = (i / 48) * Math.PI * 2;
    points.push([
      lng + (Math.cos(angle) * radiusMeters) / (metersPerDegree * Math.cos(lat * Math.PI / 180)),
      lat + (Math.sin(angle) * radiusMeters) / metersPerDegree
    ]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [points] } };
}

class CircleLayer extends Emitter {
  constructor(latlng, opts = {}) {
    super();
    this._center = normLatLng(latlng);
    this._radius = opts.radius || 100;
    this._opts = opts;
    this._id = nextId("ppfm-circle");
    this._wrap = null;
    this._tooltip = null;
    this._tooltipPopup = null;
  }
  addTo(target) {
    const wrap = resolveMap(target);
    this._wrap = wrap;
    wrap._register(this);
    if (target instanceof LayerGroup) target._layers.add(this);
    const { color = "#3388ff", weight = 2, opacity = 1, fillColor = color, fillOpacity = 0.2 } = this._opts;
    wrap._whenReady(() => {
      const map = wrap._map;
      if (map.getSource(this._id)) return;
      map.addSource(this._id, { type: "geojson", data: circleFeature(this._center, this._radius) });
      map.addLayer({ id: this._id + "-fill", type: "fill", source: this._id, paint: { "fill-color": fillColor, "fill-opacity": fillOpacity } });
      map.addLayer({ id: this._id + "-line", type: "line", source: this._id, paint: { "line-color": color, "line-width": weight, "line-opacity": opacity } });
      map.on("click", this._id + "-line", entry => {
        this.fire("click", entry);
        if (this._tooltip) this._openTooltip(entry.lngLat);
      });
    });
    return this;
  }
  bindTooltip(content) {
    this._tooltip = content;
    return this;
  }
  _openTooltip(lngLat) {
    this._tooltipPopup?.remove();
    const popup = new GL.Popup({ closeButton: false, closeOnClick: true, maxWidth: "320px" });
    popup.setDOMContent(tooltipNode(this._tooltip)).setLngLat(lngLat).addTo(this._wrap._map);
    decoratePopup(popup);
    this._tooltipPopup = popup;
  }
  _refresh() {
    this._wrap?._map.getSource(this._id)?.setData(circleFeature(this._center, this._radius));
  }
  setLatLng(latlng) {
    this._center = normLatLng(latlng);
    this._refresh();
    return this;
  }
  setRadius(radiusMeters) {
    this._radius = radiusMeters;
    this._refresh();
    return this;
  }
  remove() {
    const map = this._wrap?._map;
    if (map) {
      for (const id of [this._id + "-line", this._id + "-fill"]) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(this._id)) map.removeSource(this._id);
    }
    this._tooltipPopup?.remove();
    this._wrap?._layers.delete(this);
    this._wrap = null;
    return this;
  }
}

class GeoJSONLayer extends Emitter {
  constructor(data, opts = {}) {
    super();
    this._opts = opts;
    this._id = nextId("ppfm-geojson");
    this._wrap = null;
    this._tooltips = new Map();
    this._clickHandlers = [];
    this._lastIndex = -1;
    this._lastLngLat = null;
    this._tooltipPopup = null;
    this._features = (data.features || []).map((feature, index) => ({
      ...feature,
      properties: { ...(feature.properties || {}), __ppfmIndex: index }
    }));
    this._data = { type: "FeatureCollection", features: this._features };
    if (opts.onEachFeature) {
      this._features.forEach((feature, index) => {
        const proxy = {
          bindTooltip: content => {
            this._tooltips.set(index, content);
            return proxy;
          },
          on: (event, handler) => {
            if (event === "click") this._clickHandlers.push({ index, handler });
            return proxy;
          },
          openTooltip: () => this._openTooltip(index)
        };
        opts.onEachFeature(feature, proxy);
      });
    }
  }
  addTo(target) {
    const wrap = resolveMap(target);
    this._wrap = wrap;
    wrap._register(this);
    const style = this._opts.style || {};
    wrap._whenReady(() => {
      const map = wrap._map;
      if (map.getSource(this._id)) return;
      map.addSource(this._id, { type: "geojson", data: this._data });
      map.addLayer({
        id: this._id + "-fill",
        type: "fill",
        source: this._id,
        paint: {
          "fill-color": style.fillColor || style.color || "#3388ff",
          "fill-opacity": style.fillOpacity ?? 0.04
        }
      });
      map.addLayer({
        id: this._id + "-line",
        type: "line",
        source: this._id,
        paint: {
          "line-color": style.color || "#3388ff",
          "line-width": style.weight ?? 1.5,
          "line-opacity": style.opacity ?? 1,
          ...(style.className?.includes("brgy-boundary") ? { "line-dasharray": [2, 1.5] } : {})
        }
      });
      const onFeatureClick = entry => {
        const index = entry.features?.[0]?.properties?.__ppfmIndex;
        if (index == null) return;
        this._lastIndex = index;
        this._lastLngLat = entry.lngLat;
        for (const { index: handlerIndex, handler } of this._clickHandlers) {
          if (handlerIndex === index) handler();
        }
        if (this._tooltips.has(index)) this._openTooltip(index);
      };
      map.on("click", this._id + "-line", onFeatureClick);
      map.on("click", this._id + "-fill", onFeatureClick);
    });
    return this;
  }
  _openTooltip(index) {
    const content = this._tooltips.get(index);
    if (content == null) return;
    this._tooltipPopup?.remove();
    const popup = new GL.Popup({ closeButton: false, closeOnClick: true, maxWidth: "320px" });
    popup.setDOMContent(tooltipNode(content)).setLngLat(this._lastLngLat || this._wrap._map.getCenter()).addTo(this._wrap._map);
    decoratePopup(popup);
    this._tooltipPopup = popup;
  }
  remove() {
    const map = this._wrap?._map;
    if (map) {
      for (const id of [this._id + "-line", this._id + "-fill"]) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(this._id)) map.removeSource(this._id);
    }
    this._tooltipPopup?.remove();
    this._wrap?._layers.delete(this);
    this._wrap = null;
    return this;
  }
}

function latLngBounds(points) {
  const normalized = points.map(normLatLng);
  const lats = normalized.map(point => point[0]);
  const lngs = normalized.map(point => point[1]);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);
  return {
    getCenter() {
      return { lat: (south + north) / 2, lng: (west + east) / 2 };
    }
  };
}

export const L = {
  map(id, opts = {}) {
    if (!GL) throw new Error("MapLibre GL JS is not loaded.");
    const container = typeof id === "string" ? document.getElementById(id) : id;
    const map = new GL.Map({
      container,
      style: opts.style || { version: 8, sources: {}, layers: [] },
      center: [0, 0],
      zoom: 0,
      maxZoom: opts.maxZoom ?? 22,
      attributionControl: { compact: false },
      fadeDuration: 0
    });
    map.addControl(new GL.NavigationControl({ showCompass: false, visualizePitch: false }), "top-left");
    return new GLMap(map);
  },
  tileLayer(url, opts = {}) {
    return {
      addTo(map) {
        map._addBasemap(url, opts.attribution || "", opts.maxZoom);
        return this;
      }
    };
  },
  layerGroup() {
    return new LayerGroup();
  },
  marker(latlng, opts) {
    return new Marker(latlng, opts);
  },
  divIcon(opts) {
    return opts;
  },
  circleMarker(latlng, opts) {
    return new CircleMarker(latlng, opts);
  },
  circle(latlng, opts) {
    return new CircleLayer(latlng, opts);
  },
  geoJSON(data, opts) {
    return new GeoJSONLayer(data, opts);
  },
  latLng(lat, lng) {
    return Array.isArray(lat) ? { lat: lat[0], lng: lat[1] } : { lat, lng };
  },
  latLngBounds(points) {
    return latLngBounds(points);
  }
};
