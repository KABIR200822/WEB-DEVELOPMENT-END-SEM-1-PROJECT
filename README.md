# Take a glimpse of the website:
https://voltmap-one.vercel.app/
# VoltMap — EV Charging Infrastructure Discovery

VoltMap is a responsive web application for discovering electric vehicle charging stations around a selected location.

## Features
- Search for a city, neighbourhood or landmark.
- Use browser location to find charging stations nearby.
- View mapped stations and focus the map on a selected station.
- Filter by station/operator name and connector type.
- Display connector, operator and capacity details when available in map data.

## Tech stack
- HTML5, CSS3 and vanilla JavaScript
- Leaflet for the interactive map
- OpenStreetMap map tiles and charging-station data
- Open Charge Map through /api/chargers, with Overpass fallback for nearby and route stations
- Nominatim for place search
- OSRM for route planning

## Run locally
1. Clone this repository.
2. Open the folder in VS Code.
3. Start the site with VS Code Live Server or another local static server.
4. Open the local URL in your browser.
5. Allow location access or search for an area.

A static server uses OpenStreetMap through Overpass for charger lookups. For Open Charge Map data, run the Vercel function with the server-side `OCM_API_KEY` configured. Never put this key in the browser code.

When a Vercel preview has no key, the function uses the same project's public production charger endpoint via `VERCEL_PROJECT_PRODUCTION_URL`, if available. It forwards only the validated search area. Route planning checks failed sections or an entirely empty trip against OpenStreetMap and keeps the 10 km route filter. Results can vary by provider. A failed lookup leaves the trip estimate visible and offers a retry.

## Files
- index.html — page structure
- styles.css — responsive styling
- app.js — map, search, filters, vehicle profiles, route estimates and garage
- ui.js — responsive navigation, background slideshow and battery sliders

## Interface
Search from the home screen, compare stations on the map, plan a trip or browse the EV garage. The trip planner uses the selected map area as its starting point and estimates charging stops, energy, time and cost from approximate vehicle profiles or custom values. Route geometry comes from OSRM.

The three decorative EV scenes are AI-generated WebP images. The slideshow and garage have pause controls and start paused for visitors who prefer reduced motion. Vehicle previews in the planner use the existing model photo sources.

DM Sans is bundled locally under the [SIL Open Font License](fonts/OFL.txt).

## Data accuracy
Station information comes from Open Charge Map and community-maintained OpenStreetMap data and may be incomplete or outdated. Missing connector or power tags do not mean a station lacks that connector or capability.

This project does not provide real-time charger availability, live pricing, reservations or verified operational status. Confirm station information with the charging-network operator before travelling.

Browser location is requested only when the visitor selects a location button. If permission is denied, use the place search field.

## Attribution
Map data © OpenStreetMap contributors. This project uses Leaflet and public OpenStreetMap services. Follow the usage policies of the public Nominatim and Overpass services.

