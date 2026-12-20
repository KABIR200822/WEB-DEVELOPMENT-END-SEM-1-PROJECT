const DEFAULT_CENTER = [12.9716, 77.5946];
const RADIUS = 10000;

const map = L.map("map", { scrollWheelZoom: true }).setView(DEFAULT_CENTER, 12);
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
  map.setView(station.coords, 16, { animate: true });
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
  markers.clearLayers();
  selectedMarker = null;

  const query = el.filter.value.trim().toLowerCase();
  const connector = el.connector.value;

  const shown = stations
    .map(station => { station.distance = distanceKm(center, station.coords); return station; })
    .filter(station =>
      (station.name.toLowerCase().includes(query) ||
       (station.operator || "").toLowerCase().includes(query) ||
       stationAddress(station.tags).toLowerCase().includes(query)) &&
      (connector === "all" || connectorText(station.tags).includes(connector))
    )
    .sort((a, b) => a.distance - b.distance);

  el.list.innerHTML = "";

  if (!shown.length) {
    el.list.innerHTML = '<div class="empty"><b>⌕</b><strong>No matching stations</strong><p>Try another station name, area or connector filter.</p></div>';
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
      : '<p class="station-address muted">Address not listed in OpenStreetMap</p>';

    item.innerHTML =
      '<div class="station-card-top"><h4>' + safe(station.name) + '</h4><span class="station-distance">' +
      station.distance.toFixed(1) + ' km</span></div>' +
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

  el.count.textContent = shown.length;
  el.fast.textContent = shown.filter(station => isFast(station.tags)).length;
  el.result.textContent = shown.length + " station(s) · nearest first";
  el.hint.textContent = shown.length
    ? "Select a station card or marker to inspect it."
    : "Try another area or adjust your filters.";
}

async function load(lat, lon, label) {
  center = [lat, lon];
  area = label || "Selected area";
  el.area.textContent = area.length > 19 ? area.slice(0, 17) + "…" : area;
  map.setView(center, 13);
  status("Searching OpenStreetMap near " + area + "…", "Loading nearby charging stations…");
  el.result.textContent = "Loading…";
  el.list.innerHTML = '<div class="empty loading-state"><b>↻</b><strong>Finding nearby stations</strong><p>Retrieving community-mapped charging points.</p></div>';

  const query = '[out:json][timeout:25];(node["amenity"="charging_station"](around:' +
    RADIUS + "," + lat + "," + lon + ');way["amenity"="charging_station"](around:' +
    RADIUS + "," + lat + "," + lon + ');relation["amenity"="charging_station"](around:' +
    RADIUS + "," + lat + "," + lon + '););out center tags;';

  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
  ];

  let data = null;
  let lastError = null;

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: "data=" + encodeURIComponent(query)
      });
      if (!response.ok) throw Error("HTTP " + response.status + " from " + new URL(endpoint).hostname);
      data = await response.json();
      break;
    } catch (error) {
      lastError = error;
      console.warn("Charging data endpoint failed:", endpoint, error);
    }
  }

  if (!data) {
    console.error(lastError);
    stations = [];
    render();
    el.list.innerHTML = '<div class="empty"><b>!</b><strong>Charging data services unavailable</strong><p>All public data servers failed. Check your connection or try again later.</p></div>';
    status("Could not reach the public charging-station data services.", "The map is working, but station data services are unavailable.");
    return;
  }

  stations = (data.elements || []).map(element => {
    const coords = element.type === "node"
      ? [element.lat, element.lon]
      : element.center ? [element.center.lat, element.center.lon] : null;
    if (!coords) return null;
    const tags = element.tags || {};
    return {
      id: element.type + "-" + element.id,
      name: stationName(tags),
      operator: tags.operator || "",
      tags,
      coords
    };
  }).filter(Boolean);

  render();
  status(
    stations.length
      ? stations.length + " charging station(s) found within approximately 10 km. Results are sorted by distance."
      : "No stations are mapped within approximately 10 km of this area. Try another location.",
    "Select a station card or map marker to inspect details."
  );
}

function locate() {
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
    return;
  }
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
document.getElementById("refreshButton").onclick = () => load(center[0], center[1], area);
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
    if (points.length) map.fitBounds(L.latLngBounds(points).pad(0.16), { maxZoom: 14 });
    else map.setView(center, 13);
  });
  return button;
};
fitControl.addTo(map);

load(DEFAULT_CENTER[0], DEFAULT_CENTER[1], area);
