// Animate each content group once when it enters the viewport. No content
// is hidden before JavaScript loads, and reduced-motion users skip the effect.
function initGlassMotion() {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches || !("IntersectionObserver" in window)) return;

  const revealGroups = document.querySelectorAll(
    ".section-heading, .stats, .explorer, .route-planner, .vehicle-grid, .steps, .footer-inner"
  );
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      if (!preference.matches && !entry.target.contains(document.activeElement)) {
        entry.target.classList.add("glass-enter");
      }
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -32px 0px", threshold: 0 });

  revealGroups.forEach(group => {
    // Focused controls and content already on screen need no entrance effect.
    if (group.getBoundingClientRect().bottom <= window.innerHeight ||
        group.contains(document.activeElement)) return;
    observer.observe(group);
  });
}
initGlassMotion();

// Loop the garage at a steady pace while it is visible; manual navigation
// and the pause control remain available without the map library.
const galleryRail = document.getElementById("garageRail");
const galleryPlayback = document.getElementById("galleryPlayback");
const galleryMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const galleryCards = Array.from(galleryRail.querySelectorAll(".vehicle-card"));
let galleryPlaying = !galleryMotion.matches;
let galleryVisible = !("IntersectionObserver" in window);
let galleryHovered = false;
let galleryDragging = false;
let galleryResumeAt = 0;
let galleryLastFrame = 0;
let galleryPosition = 0;
let galleryFrame = 0;

if (galleryCards.length > 1) {
  const duplicates = document.createDocumentFragment();
  galleryCards.forEach(card => {
    const clone = card.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.inert = true;
    duplicates.appendChild(clone);
  });
  galleryRail.appendChild(duplicates);
  galleryRail.classList.add("is-looping");
}

function galleryLoopWidth() {
  const firstDuplicate = galleryRail.children[galleryCards.length];
  return firstDuplicate ? firstDuplicate.offsetLeft - galleryCards[0].offsetLeft : 0;
}

function pauseGalleryBriefly() {
  galleryResumeAt = performance.now() + 5000;
  galleryLastFrame = 0;
}

function galleryShouldMove() {
  return galleryPlaying && galleryVisible && !document.hidden;
}

function moveGallery(direction) {
  const card = galleryCards[0];
  if (!card) return;
  pauseGalleryBriefly();
  const loopWidth = galleryLoopWidth();
  if (loopWidth > 0) {
    if (galleryRail.scrollLeft >= loopWidth - 1) {
      galleryRail.scrollLeft = Math.max(0, galleryRail.scrollLeft - loopWidth);
    }
    if (direction < 0 && galleryRail.scrollLeft < 1) galleryRail.scrollLeft = loopWidth;
  }
  const gap = parseFloat(getComputedStyle(galleryRail).columnGap) || 0;
  galleryRail.scrollBy({
    left: direction * (card.getBoundingClientRect().width + gap),
    behavior: galleryMotion.matches ? "auto" : "smooth"
  });
}

function animateGallery(timestamp) {
  galleryFrame = 0;
  if (!galleryShouldMove()) {
    galleryLastFrame = 0;
    return;
  }

  const loopWidth = galleryLoopWidth();
  if (loopWidth > 0 && !galleryHovered && !galleryDragging &&
      !galleryRail.matches(":focus-visible") && timestamp >= galleryResumeAt) {
    if (!galleryLastFrame) galleryPosition = galleryRail.scrollLeft;
    const elapsed = galleryLastFrame ? Math.min(timestamp - galleryLastFrame, 50) : 0;
    galleryPosition = (galleryPosition + elapsed * 0.035) % loopWidth;
    galleryRail.scrollLeft = galleryPosition;
    galleryLastFrame = timestamp;
  } else {
    galleryLastFrame = 0;
  }
  galleryFrame = requestAnimationFrame(animateGallery);
}

function refreshGalleryAnimation() {
  galleryLastFrame = 0;
  if (galleryShouldMove()) {
    if (!galleryFrame) galleryFrame = requestAnimationFrame(animateGallery);
  } else if (galleryFrame) {
    cancelAnimationFrame(galleryFrame);
    galleryFrame = 0;
  }
}

function syncGalleryPlayback() {
  const label = galleryPlaying ? "Pause automatic scrolling" : "Play automatic scrolling";
  galleryPlayback.setAttribute("aria-label", label);
  galleryPlayback.title = label;
  galleryPlayback.querySelector("span").textContent = galleryPlaying ? "❚❚" : "▶";
  refreshGalleryAnimation();
}

galleryPlayback.addEventListener("click", () => {
  galleryPlaying = !galleryPlaying;
  if (galleryPlaying) galleryResumeAt = 0;
  syncGalleryPlayback();
});
document.getElementById("galleryPrev").addEventListener("click", () => moveGallery(-1));
document.getElementById("galleryNext").addEventListener("click", () => moveGallery(1));

galleryRail.addEventListener("pointerenter", event => {
  if (event.pointerType !== "touch") galleryHovered = true;
});
galleryRail.addEventListener("pointerleave", () => {
  galleryHovered = false;
  galleryLastFrame = 0;
});
galleryRail.addEventListener("pointerdown", () => {
  galleryDragging = true;
  pauseGalleryBriefly();
});
function stopGalleryDrag() {
  if (galleryDragging) {
    galleryDragging = false;
    pauseGalleryBriefly();
  }
}
window.addEventListener("pointerup", stopGalleryDrag);
window.addEventListener("pointercancel", stopGalleryDrag);
galleryRail.addEventListener("wheel", pauseGalleryBriefly, { passive: true });
galleryRail.addEventListener("keydown", pauseGalleryBriefly);
window.addEventListener("resize", () => { galleryLastFrame = 0; });
document.addEventListener("visibilitychange", refreshGalleryAnimation);
galleryMotion.addEventListener("change", event => {
  if (event.matches) galleryPlaying = false;
  syncGalleryPlayback();
});
if ("IntersectionObserver" in window) {
  const galleryObserver = new IntersectionObserver(entries => {
    galleryVisible = entries.some(entry => entry.isIntersecting);
    refreshGalleryAnimation();
  }, { threshold: 0.1 });
  galleryObserver.observe(galleryRail);
}
syncGalleryPlayback();

function revealExplorer() {
  document.getElementById("explore").scrollIntoView({ block: "start" });
}

// Provide a usable error state instead of a blank map if the CDN fails.
if (typeof L === "undefined") {
  const message = "The map library could not load. Check your internet connection and refresh.";
  document.getElementById("statusText").textContent = message;
  document.getElementById("mapHint").textContent = message;
  document.getElementById("routeNote").textContent = message;
  ["locateTop", "locateButton", "searchButton", "refreshButton", "routeButton"].forEach(id => {
    document.getElementById(id).disabled = true;
  });
} else {
const DEFAULT_CENTER = [12.9716, 77.5946];
const RADIUS = 25000;
const ROUTE_RADIUS = 10000;
// Route planning takes priority over the automatic nearby search.
let areaRequest = null;
function cancelAreaSearch() {
  areaRequest?.abort();
  areaRequest = null;
}
let retryAction = null;
let retryButton = null;
function clearRetry() {
  retryAction = null;
  retryButton?.remove();
  retryButton = null;
}
function showRetry(action) {
  clearRetry();
  retryAction = action;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = '↻ Retry';
  button.onclick = () => { button.disabled = true; action(); };
  retryButton = button;
  el.status.insertAdjacentElement('afterend', button);
}
async function timedFetch(url, options = {}, timeout = 18000) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, timeout);
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener("abort", abort, { once: true });
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw Object.assign(Error('HTTP ' + response.status), { status: response.status });
    return await response.json();
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}

// Approximate planning profiles. Users can override these with Custom vehicle.
const VEHICLE_PROFILES = {
  punch: {"battery":35,"efficiency":15,"power":50,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  curvv: {"battery":55,"efficiency":17,"power":70,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  tigor: {"battery":26,"efficiency":14,"power":25,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  windsor: {"battery":38,"efficiency":16,"power":45,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  be6: {"battery":79,"efficiency":18,"power":175,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  xev9e: {"battery":79,"efficiency":20,"power":175,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  creta: {"battery":51.4,"efficiency":16,"power":50,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  ioniq5: {"battery":72.6,"efficiency":18,"power":175,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  seal: {"battery":82.5,"efficiency":17,"power":150,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  e6: {"battery":71.7,"efficiency":19,"power":60,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  ev6: {"battery":77.4,"efficiency":19,"power":175,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  model3: {"battery":75,"efficiency":15,"power":250,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  modely: {"battery":75,"efficiency":18,"power":250,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  ix1: {"battery":64.7,"efficiency":19,"power":130,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  eqs: {"battery":107.8,"efficiency":21,"power":200,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  ex30: {"battery":69,"efficiency":17,"power":153,"note":"Approximate variant specifications and planning consumption; verify against your vehicle."},
  nexon: { battery: 40.5, efficiency: 16, power: 50, note: "Approx. 40.5 kWh usable-pack reference · 16 kWh/100 km planning consumption." },
  tiago: { battery: 24, efficiency: 14, power: 50, note: "Approx. 24 kWh pack reference · 14 kWh/100 km planning consumption." },
  zs: { battery: 50.3, efficiency: 18, power: 50, note: "Approx. 50.3 kWh pack reference · 18 kWh/100 km planning consumption." },
  xuv400: { battery: 39.4, efficiency: 17, power: 50, note: "Approx. 39.4 kWh pack reference · 17 kWh/100 km planning consumption." },
  kona: { battery: 39.2, efficiency: 16, power: 50, note: "Approx. 39.2 kWh pack reference · 16 kWh/100 km planning consumption." },
  atto3: { battery: 60.5, efficiency: 18, power: 80, note: "Approx. 60.5 kWh pack reference · 18 kWh/100 km planning consumption." },
  comet: { battery: 17.3, efficiency: 12, power: 17, note: "Approx. 17.3 kWh pack reference · 12 kWh/100 km planning consumption." }
};

const map = L.map("map", {
  scrollWheelZoom: true,
  zoomAnimation: !galleryMotion.matches,
  fadeAnimation: !galleryMotion.matches,
  markerZoomAnimation: !galleryMotion.matches
}).setView(DEFAULT_CENTER, 12);
L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const markers = L.layerGroup().addTo(map);
let stations = [];
let center = DEFAULT_CENTER;
let area = "Bengaluru (default view)";
let userMarker = null;
let selectedMarker = null;
let routeLine = null;
let routeMode = false;
let routePoints = [];
let routeGeometry = [];
let routeDestinationName = "";
let currentRouteDistanceKm = null;

const el = {
  status: document.getElementById("statusText"),
  count: document.getElementById("stationCount"),
  fast: document.getElementById("fastCount"),
  area: document.getElementById("areaLabel"),
  result: document.getElementById("resultLabel"),
  list: document.getElementById("stationList"),
  hint: document.getElementById("mapHint"),
  filter: document.getElementById("stationFilter"),
  connector: document.getElementById("connectorFilter")
};

function status(message, hint = message) {
  el.status.textContent = message;
  el.hint.textContent = hint;
}

function safe(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function stationName(tags) {
  return tags.name || tags.operator || tags.brand || "EV charging station";
}

function connectorText(tags) {
  return [
    tags.socket, tags["socket:type2"], tags["socket:ccs"],
    tags["socket:chademo"], tags["socket:type1"], tags["socket:type2_combo"]
  ].filter(Boolean).join(" ").toLowerCase();
}

function connectors(tags) {
  const raw = connectorText(tags);
  const result = [];
  if (raw.includes("ccs")) result.push("CCS");
  if (raw.includes("type2") || raw.includes("type 2")) result.push("Type 2");
  if (raw.includes("chademo")) result.push("CHAdeMO");
  if (raw.includes("type1") || raw.includes("type 1")) result.push("Type 1");
  return [...new Set(result)];
}

function outputText(tags) {
  return tags["socket:output"] || tags["charging_station:output"] || tags.output || "";
}

function capacityText(tags) {
  return tags["charging_station:capacity"] || tags.capacity || "";
}

function isFast(tags) {
  const power = Number(String(outputText(tags)).replace(/[^0-9.]/g, ""));
  return power >= 50 || /fast|rapid/i.test(tags.charging_station || "");
}

function distanceKm(a, b) {
  const radians = value => value * Math.PI / 180;
  const dLat = radians(b[0] - a[0]);
  const dLon = radians(b[1] - a[1]);
  const lat1 = radians(a[0]);
  const lat2 = radians(b[0]);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function stationAddress(tags) {
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  return [
    street, tags["addr:suburb"], tags["addr:city"] || tags["addr:town"],
    tags["addr:state"]
  ].filter(Boolean).join(", ");
}

function stationDetails(tags) {
  const details = [];
  if (tags.operator) details.push(tags.operator);
  if (capacityText(tags)) details.push(capacityText(tags) + " point(s) listed");
  if (outputText(tags)) details.push("Output: " + outputText(tags));
  return details;
}

function directionsUrl(coords) {
  return "https://www.google.com/maps/dir/?api=1&destination=" +
    encodeURIComponent(coords[0] + "," + coords[1]);
}

function focusStation(station) {
  map.setView(station.coords, 16, { animate: !galleryMotion.matches });
  const marker = station.marker;
  if (selectedMarker && selectedMarker !== marker) {
    selectedMarker.setStyle({ radius: 7, weight: 2 });
  }
  selectedMarker = marker;
  marker.setStyle({ radius: 11, weight: 3 });
  marker.openPopup();
  document.querySelectorAll(".station-item").forEach(item => {
    item.classList.toggle("active", item.dataset.id === String(station.id));
  });
}

function render() {
  if (areaRequest && !stations.length) return;
  markers.clearLayers();
  selectedMarker = null;

  const query = el.filter.value.trim().toLowerCase();
  const connector = el.connector.value;

  const shown = stations
    .map(station => {
      station.distance = distanceKm(center, station.coords);
      station.routeDistance = routeMode ? (station.routeDistance ?? distanceToRouteKm(station.coords)) : null;
      return station;
    })
    .filter(station =>
      (station.name.toLowerCase().includes(query) ||
       (station.operator || "").toLowerCase().includes(query) ||
       stationAddress(station.tags).toLowerCase().includes(query)) &&
      (connector === "all" || connectorText(station.tags).includes(connector))
    )
    .sort((a, b) => a.distance - b.distance);

  const previousScroll = el.list.scrollTop;
  el.list.innerHTML = "";
  const summary = document.createElement("div");
  summary.className = "station-list-summary";
  summary.textContent = "Showing " + shown.length + " of " + stations.length + " stations · Scroll for more";
  if (query || connector !== "all") {
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "secondary";
    reset.textContent = "Show all stations";
    reset.onclick = () => { el.filter.value = ""; el.connector.value = "all"; render(); };
    summary.appendChild(reset);
  }
  el.list.appendChild(summary);

  if (!shown.length) {
    el.list.insertAdjacentHTML("beforeend", '<div class="empty"><b>⌕</b><strong>No matching stations</strong><p>Try another station name, area or connector filter.</p></div>');
  }

  shown.forEach(station => {
    const tags = connectors(station.tags);
    const badges = tags.length
      ? tags.map(tag => '<span class="tag">' + safe(tag) + "</span>").join("")
      : '<span class="tag neutral">Connector not listed</span>';

    const markerColor = isFast(station.tags) ? "#b9f36b" : "#83bd39";
    const marker = L.circleMarker(station.coords, {
      radius: 7, color: "#ffffff", weight: 2,
      fillColor: markerColor, fillOpacity: 1
    }).addTo(markers);
    station.marker = marker;

    const address = stationAddress(station.tags);
    const details = stationDetails(station.tags);
    const popupLines = [
      "<strong>" + safe(station.name) + "</strong>",
      station.distance.toFixed(1) + " km from selected start (straight-line)" + (routeMode ? " · " + station.routeDistance.toFixed(1) + " km from route" : ""),
      details.length ? safe(details.join(" · ")) : "Details not listed in map data",
      '<a href="' + directionsUrl(station.coords) + '" target="_blank" rel="noopener noreferrer">Get directions ↗</a>'
    ];
    marker.bindPopup(popupLines.join("<br>"));
    marker.on("click", () => focusStation(station));

    const item = document.createElement("article");
    item.className = "station-item";
    item.dataset.id = station.id;

    const operator = station.operator
      ? '<span class="station-detail-label">OPERATOR</span><span>' + safe(station.operator) + "</span>"
      : "";
    const capacity = capacityText(station.tags)
      ? '<span class="station-detail-label">CAPACITY</span><span>' + safe(capacityText(station.tags)) + " point(s) listed</span>"
      : "";
    const output = outputText(station.tags)
      ? '<span class="station-detail-label">OUTPUT</span><span>' + safe(outputText(station.tags)) + "</span>"
      : "";
    const addressBlock = address
      ? '<p class="station-address">' + safe(address) + "</p>"
      : '<p class="station-address muted">Address not listed by data provider</p>';

    item.innerHTML =
      '<div class="station-card-top"><h4><button type="button" class="station-name">' + safe(station.name) + '</button></h4><span class="station-distance">' +
      station.distance.toFixed(1) + ' km</span></div>' +
      '<div class="station-distance-details"><span>From selected start: <strong>' + station.distance.toFixed(1) + ' km</strong> (straight-line)</span>' +
      (routeMode ? '<span>From route: <strong>' + station.routeDistance.toFixed(1) + ' km</strong></span>' : '') + '</div>' +
      addressBlock +
      '<div class="station-facts">' + operator + capacity + output + "</div>" +
      '<div class="tag-row">' + badges +
      (isFast(station.tags) ? '<span class="tag fast-tag">Fast / rapid tag</span>' : "") + "</div>" +
      '<a class="station-directions" href="' + directionsUrl(station.coords) +
      '" target="_blank" rel="noopener noreferrer">Directions <span>↗</span></a>';

    item.addEventListener("click", event => {
      if (event.target.closest("a")) return;
      focusStation(station);
    });
    el.list.appendChild(item);
  });

  el.list.scrollTop = previousScroll;
  el.count.textContent = shown.length;
  el.fast.textContent = shown.filter(station => isFast(station.tags)).length;
  el.result.textContent = "Showing " + shown.length + " of " + stations.length + (routeMode ? " route chargers · nearest to start first" : " stations · nearest first");
  el.hint.textContent = shown.length
    ? (routeMode ? "Chargers within approximately 10 km of the route. Select one to inspect it." : "Select a station card or marker to inspect it.")
    : "Try another area or adjust your filters.";
}

// Cache only the most recent area, never claim cached results are live.
const CACHE_KEY = "voltmap-stations-v2";
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
function readStationCache(lat, lon) {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (cached && cached.lat === lat && cached.lon === lon &&
        Date.now() - cached.savedAt < CACHE_MAX_AGE &&
        Array.isArray(cached.elements)) return cached;
  } catch (error) { /* Storage may be unavailable. */ }
  return null;
}
function saveStationCache(lat, lon, elements) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({lat, lon, elements, savedAt: Date.now()}));
  } catch (error) { /* Search works without storage. */ }
}
function areaQuery(lat, lon, radius, timeout) {
  return '[out:json][timeout:' + timeout + '];nwr["amenity"="charging_station"](around:' +
    radius + ',' + lat + ',' + lon + ');out center tags;';
}
function displayAreaElements(elements) {
  stations = elements.map(element => {
    const coords = element.type === "node" ? [element.lat, element.lon] :
      element.center ? [element.center.lat, element.center.lon] : null;
    if (!coords || !coords.every(Number.isFinite)) return null;
    const tags = element.tags || {};
    return { id: element.type + "-" + element.id, name: stationName(tags),
      operator: tags.operator || "", tags, coords };
  }).filter(Boolean);
  render();
}

async function load(lat, lon, label) {
  if (document.getElementById("routeButton").disabled) return;
  cancelAreaSearch();
  areaRequest = new AbortController();
  const { signal } = areaRequest;
  clearRetry();
  markers.clearLayers();
  stations = [];
  center = [lat, lon];
  area = label || "Selected area";
  document.getElementById("routeOrigin").value = area;
  el.area.textContent = area;
  clearRoute();
  map.setView(center, 11, { animate: !galleryMotion.matches });
  el.result.textContent = "Loading…";
  el.count.textContent = "—";
  el.fast.textContent = "—";
  el.list.innerHTML = '<div class="empty loading-state"><b>↻</b><strong>Finding nearby stations</strong><p>Retrieving charging points from available data providers.</p></div>';
  status("Searching nearby charging stations…");
  const cached = readStationCache(lat, lon);
  let nearby = null;
  if (cached) {
    displayAreaElements(cached.elements);
    status("Showing saved results while refreshing the 25 km area…");
  }
  try {
    // A warm cache already covers the full radius; skip the preliminary query.
    if (!cached) {
      try {
        nearby = await fetchChargers(areaQuery(lat, lon, 10000, 12), { retry: false, signal });
        if (signal.aborted) return;
        displayAreaElements(nearby.elements);
        status(stations.length + " nearby stations found. Expanding search to 25 km…");
      } catch (error) {
        if (signal.aborted) return;
        status("Nearby service is slow. Automatically trying the wider search…");
      }
    }
    const data = await fetchChargers(areaQuery(lat, lon, RADIUS, 25), {
      signal,
      onRetry: () => status("Charging service is busy. Automatically retrying…")
    });
    if (signal.aborted) return;
    areaRequest = null;
    displayAreaElements(data.elements);
    saveStationCache(lat, lon, data.elements);
    status(stations.length
      ? stations.length + " mapped charging station(s) within approximately 25 km. Results sorted by distance."
      : "No charging stations are mapped within approximately 25 km. Try another location.");
    if (!stations.length) showRetry(() => load(lat, lon, label));
  } catch (error) {
    if (signal.aborted) return;
    areaRequest = null;
    console.warn("Area refresh failed:", error);
    if (cached || nearby) {
      displayAreaElements(cached ? cached.elements : nearby.elements);
      status(cached ? "Showing saved results. Live refresh failed; kindly retry."
        : "Showing results within 10 km. The wider search failed; kindly retry.");
    } else {
      stations = [];
      render();
      el.list.innerHTML = '<div class="empty"><b>!</b><strong>Unable to fetch charging stations</strong><p>The data service is temporarily unavailable. Kindly retry.</p></div>';
      status("Could not reach the charging-station data services.");
    }
    showRetry(() => load(lat, lon, label));
  }
}

function clearRoute() {
  currentRouteDistanceKm = null;
  const tripResults = document.getElementById("tripResults");
  if (tripResults) {
    tripResults.hidden = true;
    tripResults.innerHTML = "";
  }
  routeMode = false;
  routePoints = [];
  routeGeometry = [];
  routeDestinationName = "";
  if (routeLine) {
    map.removeLayer(routeLine);
    routeLine = null;
  }
  const note = document.getElementById("routeNote");
  if (note) note.textContent = "Your starting point is the location currently selected on the map. Use My location to start from where you are.";
}

// Partition the full driving geometry into bounded overlapping sections.
// Keep every vertex; do not replace winding highways with long straight chords.
function routeSections(points, maxKm = 45, maxVertices = 450) {
  const sections = [];
  let section = [points[0]], km = 0;
  for (let i = 1; i < points.length; i++) {
    km += distanceKm(points[i - 1], points[i]);
    section.push(points[i]);
    if (km >= maxKm || section.length >= maxVertices) {
      sections.push(section);
      section = [points[i]];
      km = 0;
    }
  }
  if (section.length > 1) sections.push(section);
  return sections;
}
// Query a bounding box around each section, then filter against actual route.
// Bounding boxes avoid expensive Overpass around-linestring operations.
function routeSectionQuery(section) {
  // Use the same radius API as nearby search, enclosing every section vertex.
  const mid = section[Math.floor(section.length / 2)];
  const radius = Math.ceil(Math.max(...section.map(p => distanceKm(mid, p))) + ROUTE_RADIUS / 1000 + 1);
  return areaQuery(mid[0], mid[1], Math.min(100000, radius * 1000), 20);
}

// Combine unavailable sections in one Overpass request instead of making a
// separate request to each public mirror for every small section of a trip.
function routeFallbackQuery(sections) {
  // Merge consecutive sections to keep the number of Overpass operations
  // small. Gaps between failed sections must not widen a box across a trip.
  const groups = [];
  for (const section of sections) {
    const previous = groups.at(-1);
    if (previous && previous.length < 6 && previous.at(-1).at(-1) === section[0]) {
      previous.push(section);
    } else {
      groups.push([section]);
    }
  }
  const boxes = groups.map(group => {
    const section = group.flat();
    const latitudes = section.map(point => point[0]);
    const longitudes = section.map(point => point[1]);
    const padding = (ROUTE_RADIUS / 1000 + 1) / 111;
    const south = Math.max(-90, Math.min(...latitudes) - padding);
    const north = Math.min(90, Math.max(...latitudes) + padding);
    const width = padding / Math.max(.001, Math.cos(Math.max(Math.abs(south), Math.abs(north)) * Math.PI / 180));
    const west = Math.max(-180, Math.min(...longitudes) - width);
    const east = Math.min(180, Math.max(...longitudes) + width);
    return 'nwr["amenity"="charging_station"](' + [south, west, north, east].join(",") + ');';
  });
  return '[out:json][timeout:20];(' + boxes.join("") + ');out center tags;';
}

function distanceToRouteKm(point, geometry = routeGeometry) {
  if (!geometry || geometry.length < 2) return distanceKm(center, point);
  const latitudeScale = 111.32;
  const longitudeScale = 111.32 * Math.cos(point[0] * Math.PI / 180);
  const px = point[1] * longitudeScale;
  const py = point[0] * latitudeScale;
  let nearestSquared = Infinity;

  for (let i = 1; i < geometry.length; i++) {
    const a = geometry[i - 1];
    const b = geometry[i];
    const ax = a[1] * longitudeScale;
    const ay = a[0] * latitudeScale;
    const bx = b[1] * longitudeScale;
    const by = b[0] * latitudeScale;
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared
      ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared))
      : 0;
    const nearestX = ax + t * dx;
    const nearestY = ay + t * dy;
    const distanceSquared = (px - nearestX) ** 2 + (py - nearestY) ** 2;
    nearestSquared = Math.min(nearestSquared, distanceSquared);
  }
  return Math.sqrt(nearestSquared);
}

// Prefer the last successful independent public endpoint for this session.
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter"
];
let preferredEndpoint = OVERPASS_ENDPOINTS[0];
async function fetchChargers(query, options) {
  try {
    const around = query.match(/around:(\d+),(-?[\d.]+),(-?[\d.]+)\)/);
    const box = query.match(/charging_station"\]\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/);
    const body = around ? {radius:Number(around[1])/1000,lat:Number(around[2]),lon:Number(around[3])} : box ? {bounds:box.slice(1).map(Number)} : null;
    if (!body) throw Error("Unsupported search");
    const result = await timedFetch("/api/chargers", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:options?.signal},12000);
    if (!Array.isArray(result.stations) || result.limited) throw Error("Incomplete provider response");
    const elements = result.stations.filter(p => p.AddressInfo && Number.isFinite(p.AddressInfo.Latitude) && Number.isFinite(p.AddressInfo.Longitude)).map(p => {
      const a = p.AddressInfo, tags = {name:a.Title || "EV charging station",operator:p.OperatorInfo?.Title || "", "addr:street":a.AddressLine1 || "", "addr:city":a.Town || "", "addr:state":a.StateOrProvince || "", capacity:p.NumberOfPoints || ""};
      const types = {1:"type1",2:"chademo",25:"type2",32:"ccs",33:"ccs"};
      for (const c of p.Connections || []) {
        if (types[c.ConnectionTypeID]) tags.socket = ((tags.socket || "") + " " + types[c.ConnectionTypeID]).trim();
      }
      const power = Math.max(0,...(p.Connections || []).map(c=>Number(c.PowerKW)||0));
      if (power) tags.output = power + " kW";
      return {type:"node",id:"ocm-"+p.ID,lat:a.Latitude,lon:a.Longitude,tags};
    });
    if (!elements.length && !options?.acceptEmpty) throw Error("No Open Charge Map results");
    return {elements};
  } catch (error) {
    if (options?.signal?.aborted || options?.primaryOnly) throw error;
    console.warn("Open Charge Map unavailable or empty; trying OpenStreetMap", error);
    return fetchOverpass(query,options);
  }
}

async function fetchOverpass(query, { retry = true, onRetry = () => {}, signal } = {}) {
  const serverTimeout = Number(query.match(/\[timeout:(\d+)\]/)?.[1]) || 25;
  let lastError;
  for (let round = 0; round < (retry ? 2 : 1); round++) {
    const endpoints = [preferredEndpoint, ...OVERPASS_ENDPOINTS.filter(url => url !== preferredEndpoint)];
    for (const endpoint of endpoints) {
      try {
        const data = await timedFetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          signal,
          body: "data=" + encodeURIComponent(query)
        }, (serverTimeout + 5) * 1000);
        if (!Array.isArray(data.elements) || data.remark) throw Error(data.remark || "Invalid station response");
        preferredEndpoint = endpoint;
        return data;
      } catch (error) {
        if (signal?.aborted) throw error;
        lastError = error;
        console.warn("Overpass endpoint failed:", endpoint, error);
      }
    }
    if (retry && round === 0) {
      onRetry();
      await new Promise(resolve => setTimeout(resolve, 2500));
    }
  }
  throw lastError || Error("Charging data servers unavailable");
}

function selectedVehicleSpecs() {
  const selected = document.getElementById("vehicleSelect").value;
  if (selected === "custom") {
    return {
      battery: Number(document.getElementById("customBattery").value),
      efficiency: Number(document.getElementById("customEfficiency").value),
      power: Number(document.getElementById("customPower").value),
      note: "Using the specifications entered for your custom vehicle."
    };
  }
  return VEHICLE_PROFILES[selected] || VEHICLE_PROFILES.nexon;
}

function updateTripEstimate(distance) {
  if (!Number.isFinite(distance) || distance <= 0) return;
  const specs = selectedVehicleSpecs();
  const startPercent = Number(document.getElementById("batteryLevel").value);
  const reservePercent = Number(document.getElementById("reserveLevel").value);
  const price = Number(document.getElementById("chargePrice").value);
  const note = document.getElementById("vehicleEstimateNote");
  const panel = document.getElementById("tripResults");

  if (!Number.isFinite(specs.battery) || specs.battery <= 0 ||
      !Number.isFinite(specs.efficiency) || specs.efficiency <= 0 ||
      !Number.isFinite(specs.power) || specs.power <= 0 ||
      !Number.isFinite(startPercent) || startPercent < 1 || startPercent > 100 ||
      !Number.isFinite(reservePercent) || reservePercent < 0 || reservePercent > 100 ||
      !Number.isFinite(price) || price < 0) {
    panel.hidden = false;
    panel.innerHTML = '<p class="trip-validation">Check the vehicle specifications, battery percentages and charging price. Battery percentages must be within their valid ranges.</p>';
    return;
  }

  const tripEnergy = distance * specs.efficiency / 100;
  const energyAvailable = specs.battery * (startPercent - reservePercent) / 100;
  const energyToBuy = Math.max(0, tripEnergy - energyAvailable);
  const chargeTarget = Math.max(80, reservePercent);
  const travelFloor = Math.min(10, startPercent);
  const energyPerStop = specs.battery * (chargeTarget - travelFloor) / 100;
  const stops = energyToBuy > 0 && energyPerStop > 0
    ? Math.max(1, Math.ceil((energyToBuy - 1e-9) / energyPerStop))
    : 0;
  const chargingMinutes = energyToBuy > 0
    ? Math.round(energyToBuy / (specs.power * 0.65) * 60)
    : 0;
  const arrivalPercent = Math.max(0, startPercent - tripEnergy / specs.battery * 100);
  const cost = energyToBuy * price;
  const fmt = value => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(value);
  const time = chargingMinutes >= 60
    ? Math.floor(chargingMinutes / 60) + " hr " + (chargingMinutes % 60) + " min"
    : chargingMinutes + " min";

  note.textContent = specs.note + " Real consumption changes with speed, traffic, terrain, AC use and weather.";
  panel.hidden = false;
  const batteryWidth = Math.max(0, Math.min(100, arrivalPercent));
  const batteryTone = arrivalPercent <= reservePercent ? "low" : arrivalPercent <= 35 ? "mid" : "good";
  panel.innerHTML =
    '<div class="trip-results-heading"><div><span>YOUR TRIP OVERVIEW</span><strong>' + fmt(distance) + ' km journey</strong></div><small>ESTIMATED · NOT LIVE DATA</small></div>' +
    '<div class="trip-dashboard">' +
      '<div class="trip-battery-card">' +
        '<div class="trip-battery-top"><span>ARRIVAL BATTERY WITHOUT RECHARGING</span><b>' + fmt(arrivalPercent) + '%</b></div>' +
        '<div class="battery-visual ' + batteryTone + '"><i style="width:' + batteryWidth + '%"></i></div>' +
        '<div class="battery-scale"><span>0%</span><span>Reserve ' + fmt(reservePercent) + '%</span><span>100%</span></div>' +
        '<p>' + (arrivalPercent >= reservePercent ? 'Your estimated arrival charge stays above your selected reserve.' : 'You will need to recharge before reaching your destination.') + '</p>' +
      '</div>' +
      '<div class="trip-metric-grid">' +
        '<article><span>ENERGY REQUIRED</span><strong>' + fmt(tripEnergy) + '<small> kWh</small></strong></article>' +
        '<article><span>EST. CHARGING COST</span><strong>₹' + fmt(cost) + '</strong></article>' +
        '<article><span>CHARGING STOPS</span><strong>' + stops + '</strong></article>' +
        '<article><span>CHARGING TIME</span><strong>' + (stops ? time : '—') + '</strong></article>' +
      '</div>' +
    '</div>' +
    '<p class="trip-explanation">' +
      (stops
        ? 'Plan for approximately ' + fmt(energyToBuy) + ' kWh of additional energy. Stop count is a theoretical estimate using a ' + fmt(travelFloor) + '% intermediate battery floor and a ' + fmt(chargeTarget) + '% charging target. Arrival reserve applies at the destination, not at every stop.'
        : 'Your current battery is estimated to cover this journey while retaining your selected arrival reserve.') +
    '</p>' +
    '<p class="trip-disclaimer">Estimates use your entered ₹/kWh rate and vehicle assumptions. Actual consumption, charging speed, prices, fees and detours vary. Stops are energy estimates, not verified reachable charging locations; charging above 80% may take substantially longer. VoltMap does not receive live charger pricing or availability.</p>';
}

const VEHICLE_PHOTO_TITLES = {"nexon":"Tata Nexon EV","tiago":"Tata Tiago EV","zs":"MG ZS EV","xuv400":"Mahindra XUV400","kona":"Hyundai Kona Electric","atto3":"BYD Atto 3","comet":"MG Comet EV","punch":"Tata Punch EV","curvv":"Tata Curvv EV","tigor":"Tata Tigor EV","windsor":"MG Windsor EV","be6":"Mahindra BE 6","xev9e":"Mahindra XEV 9e","creta":"Hyundai Creta Electric","ioniq5":"Hyundai Ioniq 5","seal":"BYD Seal","e6":"BYD e6","ev6":"Kia EV6","model3":"Tesla Model 3","modely":"Tesla Model Y","ix1":"BMW iX1","eqs":"Mercedes-Benz EQS","ex30":"Volvo EX30"};
let previewVersion = 0;
async function updateVehiclePreview() {
  const select = document.getElementById("vehicleSelect");
  const img = document.getElementById("selectedVehiclePhoto");
  const credit = document.getElementById("selectedVehicleCredit");
  const placeholder = document.getElementById("selectedVehiclePlaceholder");
  const version = ++previewVersion;
  const id = select.value;
  const specs = selectedVehicleSpecs();
  document.getElementById("selectedVehicleName").textContent = select.selectedOptions[0].textContent;
  document.getElementById("selectedVehicleSpecs").textContent = specs.battery + " kWh battery · " + specs.efficiency + " kWh/100 km · " + specs.power + " kW charging (approx.)";
  img.hidden = true; img.removeAttribute("src"); credit.hidden = true;
  placeholder.hidden = false;
  placeholder.textContent = id === "custom" ? "Custom vehicle — no model photo" : "Loading vehicle photo…";
  if (id === "custom") return;
  if (id === "curvv") {
    img.alt = "Tata Curvv EV";
    img.onload = () => { if (version === previewVersion) { img.hidden = false; placeholder.hidden = true; credit.hidden = false; } };
    img.onerror = () => { if (version === previewVersion) { img.hidden = true; placeholder.textContent = "Model photo unavailable"; } };
    credit.href = "https://commons.wikimedia.org/wiki/File:Tata_Curvv.EV.jpg";
    credit.textContent = "Photo: VideshiBhaktNRI / CC0";
    img.src = "https://commons.wikimedia.org/wiki/Special:FilePath/Tata_Curvv.EV.jpg?width=800";
    return;
  }
  if (id === "ioniq5") {
    img.src = "images/ioniq5-suv.jpg"; img.alt = "Hyundai Ioniq 5"; img.hidden = false; placeholder.hidden = true; return;
  }
  try {
    const title = VEHICLE_PHOTO_TITLES[id];
    const url = "https://en.wikipedia.org/w/api.php?" + new URLSearchParams({action:"query",format:"json",origin:"*",redirects:"1",prop:"pageimages",piprop:"thumbnail|name",pithumbsize:"800",titles:title});
    const data = await timedFetch(url, {}, 6500);
    if (version !== previewVersion) return;
    const page = Object.values(data.query?.pages || {})[0];
    if (!page?.thumbnail?.source || !page.pageimage) throw Error("No model image");
    img.onload = () => { if (version === previewVersion) {img.hidden = false; placeholder.hidden = true; credit.hidden = false;} };
    img.onerror = () => { if (version === previewVersion) {img.hidden = true; placeholder.hidden = false; placeholder.textContent = "Model photo unavailable";} };
    img.alt = title + " (representative model photo)";
    credit.href = "https://en.wikipedia.org/wiki/File:" + encodeURIComponent(page.pageimage.replace(/ /g,"_"));
    credit.textContent = "Photo source / licence";
    img.src = page.thumbnail.source;
  } catch { if (version === previewVersion) placeholder.textContent = "Model photo unavailable"; }
}
function syncVehicleControls() {
  updateVehiclePreview();
  const custom = document.getElementById("vehicleSelect").value === "custom";
  document.getElementById("customVehicleFields").hidden = !custom;
  if (currentRouteDistanceKm !== null) updateTripEstimate(currentRouteDistanceKm);
}

async function planRoute() {
  if (document.getElementById('routeButton').disabled) return;
  const destinationInput = document.getElementById("routeDestination");
  const destinationQuery = destinationInput.value.trim();
  if (!destinationQuery) {
    status("Enter a destination to plan a charging route.");
    document.getElementById("routeNote").textContent = "Enter a destination to plan a charging route.";
    destinationInput.focus();
    return;
  }

  cancelAreaSearch();
  clearRetry();
  const button = document.getElementById("routeButton");
  button.disabled = true;
  button.textContent = "Planning…";
  status("Finding your destination…", "Geocoding destination and calculating a driving route…");
  document.getElementById("routeNote").textContent = "Finding your destination and calculating the route…";

  try {
    const geoResponse = await fetch(
      "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" +
      encodeURIComponent(destinationQuery),
      { headers: { "Accept-Language": "en" } }
    );
    if (!geoResponse.ok) throw Error("Destination search failed");
    const places = await geoResponse.json();
    if (!places.length) throw Error("Destination not found. Try a more specific place name.");

    const destination = [Number(places[0].lat), Number(places[0].lon)];
    const destinationLabel = places[0].display_name.split(",").slice(0, 2).join(",");
    const routeResponse = await fetch(
      "https://router.project-osrm.org/route/v1/driving/" +
      center[1] + "," + center[0] + ";" + destination[1] + "," + destination[0] +
      "?overview=full&geometries=geojson"
    );
    if (!routeResponse.ok) throw Error("The route service is unavailable. Please try again.");
    const routeData = await routeResponse.json();
    if (!routeData.routes || !routeData.routes.length) {
      throw Error("No driving route found between these locations.");
    }

    const route = routeData.routes[0];
    const coordinates = route.geometry.coordinates.map(pair => [pair[1], pair[0]]);
    routeGeometry = coordinates;
    routePoints = coordinates;
    routeDestinationName = destinationLabel;
    routeMode = true;
    el.filter.value = "";
    el.connector.value = "all";

    if (routeLine) map.removeLayer(routeLine);
    routeLine = L.polyline(coordinates, {
      color: "#2879d0", weight: 5, opacity: 0.88,
      lineCap: "round", lineJoin: "round"
    }).addTo(map);

    markers.clearLayers();
    const startMarker = L.circleMarker(center, {
      radius: 7, color: "#fff", weight: 2, fillColor: "#2879d0", fillOpacity: 1
    }).addTo(markers).bindPopup("Route starting point");
    const endMarker = L.circleMarker(destination, {
      radius: 8, color: "#fff", weight: 2, fillColor: "#e58a35", fillOpacity: 1
    }).addTo(markers).bindPopup("Destination: " + safe(destinationLabel));

    const sections = routeSections(coordinates);
    if (!sections.length) throw Error("Choose a destination away from your starting point.");
    status("Finding charging stations along your route…", "Scanning within 10 km of the driving route…");
    el.result.textContent = "Searching route…";
    el.count.textContent = el.fast.textContent = "—";
    el.area.textContent = "Route · " + (route.distance / 1000).toFixed(1) + " km";
    document.getElementById("routeNote").textContent = "Scanning " + sections.length + " route sections…";
    el.list.innerHTML = '<div class="empty loading-state"><b>↻</b><strong>Scanning your route</strong><p>Looking for mapped EV charging stations along the journey.</p></div>';
    map.fitBounds(routeLine.getBounds().pad(0.12), { maxZoom: 13, animate: !galleryMotion.matches });
    const unique = new Map();
    const missing = new Set(sections);
    let usedBackup = false;
    let serviceUnavailable = false;
    let consecutiveFailures = 0;
    const note = document.getElementById("routeNote");
    stations = [];
    currentRouteDistanceKm = route.distance / 1000;
    updateTripEstimate(currentRouteDistanceKm);
    function publish() {
      stations = [...unique.values()];
      render();
      startMarker.addTo(markers);
      endMarker.addTo(markers);
      const progress = (sections.length - missing.size) + "/" + sections.length + " sections loaded";
      el.result.textContent += " · " + progress;
      note.textContent = stations.length + (stations.length === 1 ? " mapped charger · " : " mapped chargers · ") + progress + ".";
      status("Scanning route. " + note.textContent);
    }

    function addStations(elements, fallbackSections) {
      for (const element of elements) {
        const coords = element.type === "node" ? [element.lat, element.lon] :
          element.center ? [element.center.lat, element.center.lon] : null;
        if (!coords || !coords.every(Number.isFinite)) continue;
        const id = element.type + "-" + element.id;
        if (unique.has(id)) continue;
        // A bounding box includes places beyond the road. Keep only sites
        // within the original 10 km corridor, including on winding sections.
        if (fallbackSections && !fallbackSections.some(section =>
          distanceToRouteKm(coords, section) <= ROUTE_RADIUS / 1000)) continue;
        const routeDistance = distanceToRouteKm(coords);
        if (routeDistance > ROUTE_RADIUS / 1000) continue;
        const tags = element.tags || {};
        const name = stationName(tags);
        if (fallbackSections && [...unique.values()].some(other =>
          other.name === name && distanceKm(other.coords, coords) < .05)) continue;
        unique.set(id, {id, name, operator:tags.operator || "", tags, coords, routeDistance});
      }
    }

    async function scanSection(section) {
      try {
        const data = await fetchChargers(routeSectionQuery(section), {
          retry: false, acceptEmpty: true, primaryOnly: true
        });
        addStations(data.elements);
        missing.delete(section);
        consecutiveFailures = 0;
        publish();
      } catch (error) {
        // A missing function or key affects every section. Don't repeat the
        // same failed call dozens of times before trying the backup source.
        consecutiveFailures++;
        if (consecutiveFailures >= 6 || [401,403,404,405,429,503].includes(error.status) || error instanceof SyntaxError) {
          serviceUnavailable = true;
        }
        console.warn("Route section unavailable", error);
      }
    }

    async function scanBatch(batch) {
      let next = 0;
      await Promise.all(Array.from({length: Math.min(3, batch.length)}, async () => {
        while (next < batch.length && !serviceUnavailable) {
          await scanSection(batch[next++]);
          if (next < batch.length) await new Promise(resolve => setTimeout(resolve, 300));
        }
      }));
    }
    await scanBatch(sections);
    if (missing.size && !serviceUnavailable) {
      status("Retrying unavailable route sections…");
      await new Promise(resolve => setTimeout(resolve, 1500));
      await scanBatch([...missing]);
    }

    // Successful empty sections are normal. Double-check a wholly empty
    // trip as well as any gaps, without discarding successful primary data.
    const backup = unique.size ? [...missing] : sections;
    for (let i = 0; i < backup.length; i += 32) {
      const chunk = backup.slice(i, i + 32);
      note.textContent = "Checking OpenStreetMap for route chargers…";
      status(note.textContent);
      try {
        const data = await fetchOverpass(routeFallbackQuery(chunk), { retry: false });
        addStations(data.elements, chunk);
        chunk.forEach(section => missing.delete(section));
        usedBackup = true;
        publish();
      } catch (error) {
        console.warn("Route backup unavailable", error);
        break;
      }
    }
    const coverageNote = (missing.size
      ? " " + missing.size + " of " + sections.length + " sections unavailable. Retry for full coverage."
      : " All " + sections.length + " route sections scanned.") +
      (usedBackup ? " Includes an OpenStreetMap search." : "");
    publish();

    const routeKmValue = route.distance / 1000;
    currentRouteDistanceKm = routeKmValue;
    // Keep trip-cost calculation isolated: an invalid vehicle setting must
    // never cancel a successful route or hide the chargers we just found.
    try {
      updateTripEstimate(routeKmValue);
    } catch (estimateError) {
      console.error("Trip estimate could not be calculated:", estimateError);
      const tripPanel = document.getElementById("tripResults");
      if (tripPanel) {
        tripPanel.hidden = false;
        tripPanel.innerHTML = '<p class="trip-validation">Route and charging stations loaded, but the trip estimate could not be calculated. Check your vehicle settings.</p>';
      }
    }
    const km = routeKmValue.toFixed(1);
    const mins = Math.round(route.duration / 60);
    const hours = Math.floor(mins / 60);
    const timeText = hours ? hours + " hr " + (mins % 60) + " min" : mins + " min";
    const summary = stations.length
      ? stations.length + (stations.length === 1 ? " mapped charger" : " mapped chargers") + " within 10 km of the route."
      : missing.size ? "Could not verify route chargers." : "No mapped chargers returned for this route.";
    note.textContent = "Driving route: " + km + " km · estimated " + timeText + ". " + summary + coverageNote;
    if (stations.length) {
      const view = document.createElement("a");
      view.href = "#explore";
      view.className = "station-directions";
      view.textContent = "View route chargers";
      note.append(" ", view);
    } else {
      el.list.innerHTML = '<div class="empty"><strong>' + summary + '</strong><p>Retry the search or try another destination.</p></div>';
    }
    status(summary + coverageNote,
      "Blue line: driving route · Green markers: mapped charging stations · Orange marker: destination.");
    if (missing.size === sections.length && !stations.length) {
      el.count.textContent = el.fast.textContent = "—";
      el.result.textContent = "Route charger service unavailable";
    }
    if (missing.size || !stations.length) showRetry(planRoute);
  } catch (error) {
    console.error(error);
    el.area.textContent = area;
    clearRoute();
    stations = [];
    render();
    el.list.innerHTML = '<div class="empty"><strong>Unable to load route chargers</strong><p>Kindly retry.</p></div>';
    showRetry(planRoute);
    status(error.message || "Could not plan this route. Try again later.");
    document.getElementById("routeNote").textContent = (error.message || "Route planning failed.") + " Please retry.";
  } finally {
    button.disabled = false;
    button.innerHTML = 'Find route <span>↗</span>';
  }
}

function locate() {
  revealExplorer();
  if (!navigator.geolocation) {
    status("Location is not supported. Search for a city or area instead.");
    return;
  }
  status("Requesting your location…", "Waiting for location permission…");
  navigator.geolocation.getCurrentPosition(position => {
    const lat = position.coords.latitude;
    const lon = position.coords.longitude;
    if (userMarker) map.removeLayer(userMarker);
    userMarker = L.circleMarker([lat, lon], {
      radius: 8, color: "#ffffff", weight: 2, fillColor: "#2879d0", fillOpacity: 1
    }).addTo(map).bindPopup("Your current location");
    load(lat, lon, "Your location");
  }, error => {
    const messages = {
      1: "Location permission denied. Search for an area manually.",
      2: "Location could not be determined. Try searching for a place.",
      3: "Location request timed out. Please try again."
    };
    status(messages[error.code] || "Could not access location. Search for an area instead.");
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

async function search() {
  const query = document.getElementById("placeSearch").value.trim();
  if (!query) {
    status("Enter a city, neighbourhood or landmark to search.");
    document.getElementById("placeSearch").focus();
    document.getElementById("placeSearch").placeholder = "Enter a city or landmark first";
    return;
  }
  revealExplorer();
  status("Finding " + query + "…", "Searching for the selected place…");
  try {
    const response = await fetch(
      "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(query),
      { headers: { "Accept-Language": "en" } }
    );
    if (!response.ok) throw Error("Place search failed");
    const data = await response.json();
    if (!data.length) {
      status("No matching place found. Try a more specific area name.");
      return;
    }
    load(
      Number(data[0].lat),
      Number(data[0].lon),
      data[0].display_name.split(",").slice(0, 2).join(",")
    );
  } catch (error) {
    console.error(error);
    status("Place search is temporarily unavailable. Try again or use your location.");
  }
}

document.getElementById("locateButton").onclick = locate;
document.getElementById("locateTop").onclick = locate;
document.getElementById("searchButton").onclick = search;
document.getElementById("placeSearch").addEventListener("keydown", event => {
  if (event.key === "Enter") search();
});
document.getElementById("refreshButton").onclick = () => retryAction ? retryAction() : routeMode ? planRoute() : load(center[0], center[1], area);
document.getElementById("routeButton").addEventListener("click", planRoute);
document.getElementById("vehicleSelect").addEventListener("change", syncVehicleControls);
["batteryLevel", "reserveLevel", "chargePrice", "customBattery", "customEfficiency", "customPower"].forEach(id => {
  document.getElementById(id).addEventListener("input", () => {
    if (currentRouteDistanceKm !== null) updateTripEstimate(currentRouteDistanceKm);
  });
});
syncVehicleControls();
document.getElementById("routeDestination").addEventListener("keydown", event => { if (event.key === "Enter") planRoute(); });

el.filter.addEventListener("input", render);
el.connector.addEventListener("change", render);

const fitControl = L.control({ position: "topright" });
fitControl.onAdd = () => {
  const button = L.DomUtil.create("button", "map-fit-control");
  button.type = "button";
  button.title = "Show all visible stations";
  button.setAttribute("aria-label", "Show all visible stations");
  button.innerHTML = "⤢";
  L.DomEvent.disableClickPropagation(button);
  button.addEventListener("click", () => {
    const points = stations
      .filter(station => station.marker && markers.hasLayer(station.marker))
      .map(station => station.coords);
    if (points.length) map.fitBounds(L.latLngBounds(points).pad(0.16), { maxZoom: 14, animate: !galleryMotion.matches });
    else map.setView(center, 13, { animate: !galleryMotion.matches });
  });
  return button;
};
fitControl.addTo(map);

document.getElementById("routeOrigin").value = "Bengaluru (default start)";
load(DEFAULT_CENTER[0], DEFAULT_CENTER[1], area);
}
