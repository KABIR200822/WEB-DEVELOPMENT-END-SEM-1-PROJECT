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
- Overpass API for station queries
- Nominatim for place search
- OSRM for route planning

## Run locally
1. Clone this repository.
2. Open the folder in VS Code.
3. Start the site with VS Code Live Server or another local static server.
4. Open the local URL in your browser.
5. Allow location access or search for an area.

## Files
- index.html — page structure
- styles.css — responsive styling
- app.js — map, place search, filters and station data

## Interface
The map-first layout puts station discovery and filtering first, followed by trip planning and the manually navigable EV gallery. The trip planner uses the selected map area as its starting point and estimates charging stops, energy, time and cost from approximate vehicle profiles or custom values. Route geometry comes from OSRM.

The hero photograph is the previously used Unsplash image (photo ID 1763542950623-725ca5be52ec), stored in images/ev-charging.jpg.

## Data accuracy
Station information comes from community-maintained OpenStreetMap data and may be incomplete or outdated. Missing connector or power tags do not mean a station lacks that connector or capability.

This project does not provide real-time charger availability, live pricing, reservations or verified operational status. Confirm station information with the charging-network operator before travelling.

Browser location is requested only when the visitor selects a location button. If permission is denied, use the place search field.

## Attribution
Map data © OpenStreetMap contributors. This project uses Leaflet and public OpenStreetMap services. Follow the usage policies of the public Nominatim and Overpass services.

