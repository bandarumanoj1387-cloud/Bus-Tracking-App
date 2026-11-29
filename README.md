# MetroPulse — Real-Time Bus Route & Traffic Map

A complete, responsive single-page web application that lets users select a bus route and monitor on a single interactive map:
- **Live bus locations** with periodic real-time updates without page reloads.
- **Route traffic conditions** with color-coded congestion segments (Free-flowing, Slow, Heavy, Blocked).
- **Incident causes** (collisions, active roadworks, severe weather ponding, freight spillover).
- **Schedule late status** (On Time, Early, or Late in minutes) correlated directly with the upstream traffic bottlenecks that caused the delay.

---

## Architecture Overview

The codebase is built with strict separation of concerns, decoupling the data layer from the map and UI rendering so either can be modified or swapped independently:

```
bus-route-map/
├── index.html               # Semantic HTML5 single-page layout & accessibility
├── css/
│   └── styles.css          # Modern dark/light dashboard theme, responsive styling
├── js/
│   ├── routesData.js       # High-fidelity route geometries, stops, and incident data
│   ├── transitDataService.js # Central data service, simulation engine, & delay causation
│   ├── liveApiAdapter.js   # Adapter contracts & implementations for live GTFS-RT & TomTom
│   ├── mapManager.js       # Leaflet.js map layer controller & vehicle animation
│   └── app.js              # Application controller wiring UI to data and map events
├── server.py               # Zero-dependency Python 3 local development server
├── server.js               # Zero-dependency Node.js local development server
├── package.json            # NPM scripts for running and testing
├── test.js                 # Automated sanity test suite
└── README.md               # Setup and live API integration documentation
```

---

## Core Features & Implementation Details

### 1. Route Selection
- Users can switch routes either from the top navigation dropdown or the sidebar search bar.
- Selecting a route dynamically:
  - Redraws the route's path, colored by segment traffic.
  - Places stop pins with sequence order.
  - Animates the active buses currently on the route.
  - Automatically fits the map view to the selected route's geographic bounding box.

### 2. Live Bus Locations
- Each bus operating on the selected route is rendered with a custom SVG transit icon.
- Features directional heading rotation matching the bus's travel trajectory along the street polyline.
- Positions update smoothly every 4 seconds (configurable) without page reload.
- Clicking any bus highlights its details card in the sidebar and opens a rich map tooltip.

### 3. Traffic on the Route
The route polyline is divided into contiguous street segments colored by real-time congestion:
- 🟢 **Free-Flowing (>25 mph):** Emerald Green (`#10B981`)
- 🟡 **Slow (15–25 mph):** Amber (`#F59E0B`)
- 🟠 **Heavy Congestion (5–15 mph):** Deep Orange (`#F97316`)
- 🔴 **Gridlock / Roadwork (<5 mph):** Crimson Red (`#EF4444`) with outer glow and dashed pattern.

### 4. Cause of Traffic
- Active road disruptions (collisions, water main repairs, heavy rain ponding, lane blockages) are marked with pulsing warning pins (💥, 🚧, 🌧️).
- Clicking any congested segment or incident badge reveals the root cause, affected cross-streets, and delay impact in minutes.

### 5. Late Status & Delay Correlation
For each bus, MetroPulse calculates:
- Schedule deviation: **On Time**, **Early (-X min)**, or **Late (+X min)**.
- If late, the data service's causation engine checks the bus's current and upstream segments to report the **likely root cause**:
  > *Example: "Late by 9 min — Multi-Vehicle Collision on 4th Ave & Pine St"*
  > *Example: "Late by 7 min — Active Roadworks / Water Main Repair on NE 45th St"*

### 6. Edge Case Handling
- **Route with No Active Buses (e.g., Route 88-Owl):** Rather than a blank screen or error, the UI displays a clean empty-state card indicating scheduled operating hours (e.g. 01:00 AM – 05:00 AM).
- **Route with No Traffic Incidents (e.g., Route 5):** Displays a clean "All Segments Free-Flowing" status banner.

---

## How to Run Locally

You can run MetroPulse using any standard local web server. Because the project uses modern ES Modules (`type="module"`), files must be served over `http://` rather than direct `file://` URLs.

### Option 1: Python 3 (Recommended — Zero Setup)
Run the included Python server:
```bash
# Navigate to the project directory
cd bus-route-map

# Run server (runs on http://localhost:8080)
python server.py

# Or run with --open to automatically launch your default browser:
python server.py --open
```

### Option 2: Node.js (Zero Dependencies)
Run the included Node.js server:
```bash
# Using npm:
npm start

# Or directly with node:
node server.js
```
Then open your browser at **`http://localhost:8080`**.

### Option 3: VS Code Live Server or Any Static Host
If using VS Code, right-click `index.html` and select **"Open with Live Server"**, or use any static file server:
```bash
npx serve .
```

---

## Running Automated Sanity Tests

To verify that all route models, delay calculations, traffic cause correlations, and edge cases function properly:
```bash
npm test
# or: node test.js
```

---

## Connecting a Live Transit & Traffic Data Feed

The application is architected so that swapping in real-world data requires **zero changes to the map or UI rendering code**. All data logic is isolated in `js/transitDataService.js` and `js/liveApiAdapter.js`.

### 1. Connecting GTFS-Realtime (GTFS-RT)

Most public transit agencies (NYC MTA, MBTA, King County Metro, BART, SFMTA, LA Metro) publish standard GTFS-RT feeds:
- `VehiclePositions`: Real-time bus lat/lon coordinates, bearing, and vehicle IDs.
- `TripUpdates`: Schedule deviations, delays, and stop arrival estimates.

To connect your agency's feed, instantiate `GtfsRealtimeAdapter` in `js/app.js`:

```javascript
import { GtfsRealtimeAdapter } from './liveApiAdapter.js';

// 1. Configure the adapter with your agency's GTFS-RT endpoints:
const liveAdapter = new GtfsRealtimeAdapter({
  gtfsVehiclePositionsUrl: 'https://api.youragency.gov/gtfs-rt/vehicle-positions.json',
  gtfsTripUpdatesUrl: 'https://api.youragency.gov/gtfs-rt/trip-updates.json',
  apiKey: 'YOUR_AGENCY_API_KEY' // if required
});

// 2. Attach the adapter to the transit service:
this.transitService.setLiveAdapter(liveAdapter);
```

### 2. Connecting a Live Traffic API (TomTom, HERE, or Mapbox)

To pull real-time street speeds and congestion into route segments, configure a traffic flow provider in `js/liveApiAdapter.js`:

```javascript
// Example: TomTom Flow Segment Data API
async function fetchSegmentSpeed(lat, lon, apiKey) {
  const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/10/json?point=${lat},${lon}&key=${apiKey}`;
  const response = await fetch(url);
  const data = await response.json();
  
  const currentSpeed = data.flowSegmentData.currentSpeed;     // km/h
  const freeFlowSpeed = data.flowSegmentData.freeFlowSpeed;   // km/h
  const ratio = currentSpeed / freeFlowSpeed;

  let congestionLevel = 'free-flowing';
  if (ratio < 0.3) congestionLevel = 'blocked';
  else if (ratio < 0.6) congestionLevel = 'heavy';
  else if (ratio < 0.85) congestionLevel = 'slow';

  return {
    congestionLevel,
    speedMph: Math.round(currentSpeed * 0.621371),
    freeFlowSpeedMph: Math.round(freeFlowSpeed * 0.621371)
  };
}
```

### 3. Connecting City REST APIs (e.g., London TfL or MTA Bus Time)

For agencies with RESTful JSON endpoints (such as Transport for London's Unified API or NYC MTA Bus Time SIRI API):
- Create a subclass of `BaseTransitAdapter` in `js/liveApiAdapter.js`.
- Implement `fetchRoutes()`, `fetchLiveVehicles(routeId)`, and `fetchTrafficIncidents(routeId)`.
- Pass the adapter instance to `transitService.setLiveAdapter(myCustomAdapter)`.

---

## Included Hyderabad City Routes & Active Bus Numbers (All Zones)

| Route # | Sector / Zone | Route Corridor & Terminals | Active Bus Numbers | Scenario & Traffic Conditions |
| :--- | :--- | :--- | :--- | :--- |
| **222L / 113M** | IT Corridor / West | Secunderabad ⇄ Ameerpet ⇄ Hitec City ⇄ Gachibowli DLF | `TS-09-Z-4512`, `TS-09-Z-5021`, `TS-09-Z-4589` | **Multi-vehicle collision** at Cyber Towers underpass (+9.5m delay), roadworks on Rd 36. |
| **10H** | Central - West | Secunderabad ⇄ Punjagutta ⇄ Banjara Hills ⇄ Mehdipatnam | `TS-09-Z-3120`, `TS-09-Z-3180` | **Punjagutta flyover bottleneck** & peak queueing (+7m delay). |
| **218 / 219** | West / NH-65 | Koti ⇄ Lakdikapul ⇄ KPHB ⇄ Miyapur ⇄ Patancheru | `TS-07-Z-8823`, `TS-07-Z-8890` | **HMWSSB pipeline roadworks** at KPHB Metro (+8m delay). |
| **8A** | South & Old City | Secunderabad ⇄ RTC X Roads ⇄ Koti ⇄ Charminar | `TS-11-Z-1904` | **Old City market pedestrian crowds** near Madina/Nayapul (+7m delay). |
| **1D / 1Z** | East / South-East | Secunderabad ⇄ Musheerabad ⇄ RTC X Roads ⇄ Koti ⇄ Dilsukhnagar | `TS-08-Z-6211`, `TS-08-Z-6255` | **Malakpet Rail Overbridge bottleneck** & auto-rickshaw queue (+6m delay). |
| **5K / 5M** | Central | Secunderabad ⇄ Tank Bund ⇄ Secretariat ⇄ Mehdipatnam | `TS-09-Z-7712`, `TS-09-Z-7744` | **Tank Bund shoreline promenade** tourist vehicle slowdown (+3m delay). |
| **127K** | IT Corridor / West | Koti ⇄ Lakdikapul ⇄ Jubilee Hills ⇄ Madhapur ⇄ Kondapur | `TS-09-Z-3345`, `TS-09-Z-3388` | **Inorbit Mall U-Turn gridlock** & Durgam Cheruvu bottleneck (+7m delay). |
| **107V / 107J** | East & Ring Road | Secunderabad ⇄ Tarnaka ⇄ Uppal ⇄ Nagole ⇄ LB Nagar | `TS-08-Z-4411`, `TS-08-Z-4490` | **Uppal Flyover Junction merge** & Warangal highway roadworks (+8m delay). |
| **24B / 24S** | North & ECIL | Secunderabad ⇄ AOC Centre ⇄ Neredmet ⇄ Sainikpuri ⇄ ECIL | `TS-10-Z-5501`, `TS-10-Z-5532` | **AOC Cantonment military checkpoint** security barrier queue (+3m delay). |
| **229** | North / NH-44 | Secunderabad ⇄ Bowenpally ⇄ Alwal ⇄ Kompally ⇄ Medchal | `TS-10-Z-8120`, `TS-10-Z-8199` | **Suchitra Junction freight truck congestion** on Nagpur Highway (+8m delay). |
| **216** | IT Corridor / West | Mehdipatnam ⇄ Tolichowki ⇄ Gachibowli ⇄ Financial District ⇄ Lingampally | `TS-09-Z-6190`, `TS-09-Z-6205` | **Wipro Circle shift-change traffic** & Tolichowki market slowdown (+5m delay). |
| **251 / 252** | South Corridor | MGBS Koti ⇄ Chandrayangutta ⇄ Aramghar ⇄ Shamshabad | `TS-12-Z-2210`, `TS-12-Z-2244` | **Aramghar flyover ramp construction** on Bengaluru Highway (+7m delay). |
| **280-AJ** | Airport Express | Pushpak Airport Liner (Secunderabad ⇄ RGIA via PVNR) | `TS-09-Z-9901` | **100% Free-flowing expressway** to Shamshabad Airport, perfect timetable. |
| **88-Night** | Night Owl | Night Owl Secunderabad ⇄ Falaknuma Circulator | *(Night owl service only)* | **Empty-state validation**: 0 active daytime buses, displays scheduled operating hours. |

---

## License
MIT License. Open for development and transit integration.
