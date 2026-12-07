# Welcome to Lampah Jogja

Lampah Jogja is a responsive travel-planning web app for visitors exploring Yogyakarta (DIY) for the first time. It turns a trip's duration, starting point, and interests into an editable itinerary based on a curated destination dataset.

> Plan a trip at your own pace: discover places, shape each day, and keep the itinerary yours.

## Product philosophy

Lampah Jogja treats an itinerary as a helpful starting point, not a fixed tour. Recommendations should reflect how long a traveler is staying and where they begin, while remaining transparent and editable. The longer-term product direction is to balance well-known destinations for short visits with highly recommended, less familiar places for longer stays. That duration-based distinction is still in progress and is not fully implemented.

## Demo

[Watch the 60-second Lampah Jogja product video](assets/lampah-jogja-demo.mp4)

The repository copy is optimized for web sharing. The original full-resolution video remains outside this repository.

## Project status

This is an academic project in active development. The board is managed with Kanban; the weekly notes below report recorded Trello activity and do not imply that every feature passed acceptance QA.

| Area | Current implementation |
| --- | --- |
| Responsive web app | React/Vite interface with Indonesian and English copy |
| Itinerary | Rule-based generation, editing, reordering, adding/removing places, and regeneration |
| Trip storage | Browser localStorage; trips are available in the same browser profile only |
| Destinations | Bundled JSON generated from the project dataset |
| Basemap | OpenStreetMap raster tiles rendered with MapLibre |
| Routes | OSRM driving route geometry, distance, and estimated duration |
| AI assistant | Cloudflare Worker with Workers AI (Llama 3.3 70B); validated against dataset candidates with a rules-based fallback |
| Authentication/cloud sync | Not implemented |
| Itinerary generation with LLM | Not implemented; the planner currently uses local ranking rules |

## Features

- Plan trips from 1 to 21 days.
- Choose a starting point using browser geolocation, suggested locations, or a map pin.
- Select nature, culture, culinary, and activity interests.
- Generate, edit, reorder, regenerate, save, reopen, and delete itineraries.
- View destination markers and OSRM route estimates on an interactive map.
- Open route directions in Google Maps through an external link.
- Chat with the AI assistant in Indonesian or English; invalid or unavailable model results use a dataset-based fallback.

## Kanban progress

[Open the Lampah Jogja Trello board](https://trello.com/b/EBZ9eb9f/my-trello-board). The board uses Kanban columns rather than fixed-length Scrum sprints. This table summarizes dated activity visible in Trello and the current board snapshot (**8 December 2026**). It reports board movement and scope, not verified completion of features.

| Recorded period | Evidence in Trello | Status |
| --- | --- | --- |
| **21 October 2026** | Initial project cards and implementation scope were recorded. | Planning and backlog setup |
| **9–15 November 2026** | Cards covering the bilingual form, map/OSRM, dataset audit, AI fallback, deployment, and project scope were moved into review or active work. | Work tracked; no completion claim |
| **16–22 November 2026** | Trello recorded further work on mobile/routing, recommendation ranking, QA, and address search. | Work tracked; no completion claim |
| **8 December 2026 snapshot** | Backlog: 1 open card; Ready: 3; In Progress: 6; Review/QA: 3; Done: 0. | Kanban snapshot; acceptance is still pending |

Trello records task movement, not a complete daily work journal. Weeks without dated activity are intentionally omitted rather than filled with assumed progress.

## Technology

- **Frontend:** React 18, Vite, Tailwind CSS
- **Map rendering:** MapLibre GL JS
- **Map data/tiles:** OpenStreetMap raster tiles
- **Routing:** OSRM public demo endpoint by default
- **AI chat:** Cloudflare Workers AI, @cf/meta/llama-3.3-70b-instruct-fp8-fast
- **Worker and deployment:** Cloudflare Workers
- **Optional/legacy backend:** Node.js and Express (not used by the current Worker deployment)
- **Trip persistence:** Browser localStorage
- **Dataset:** CSV source plus generated JSON in frontend/src/data/

PostgreSQL/Supabase persistence and login are not enabled in the current application.

## Architecture overview

    Browser
      ├─ React/Vite planner ── bundled destination data
      ├─ localStorage ──────── saved trips in this browser
      ├─ MapLibre ──────────── OpenStreetMap raster tiles
      ├─ OSRM ──────────────── route line, distance, duration estimate
      └─ /api/chat ─────────── Cloudflare Worker ── Workers AI

The chat Worker receives candidate destinations from the dataset and validates model-selected IDs before returning them. The itinerary form uses the frontend's local ranking logic. The map, routing service, and AI service are independent external components.

## Getting started

### Prerequisites

- Node.js and npm
- Python 3 if you need to regenerate the prepared destination data
- A Cloudflare account only if you want to run or deploy the Worker/AI chat

### Run the frontend

From the repository root:

    npm install
    npm --prefix frontend install
    npm --prefix frontend run dev

Open the local URL printed by Vite. Without a backend API URL, the planner uses the bundled dataset and browser-local trip storage.

### Run the Worker locally

Install root dependencies if needed, then authenticate with Cloudflare:

    npm install
    npx wrangler login
    npm run dev

npm run dev builds the frontend and starts the Worker through Wrangler. Worker AI requests use the Cloudflare account and may consume the account's AI quota.

### Build for production

    npm run build

### Deploy to Cloudflare Workers

    npx wrangler login
    npm run deploy

Review [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md) and the active Cloudflare model and pricing before deployment. Deployment changes the live service and should be done by an authorized maintainer.

## Configuration

See [frontend/.env.example](frontend/.env.example) and [backend/.env.example](backend/.env.example). For the current Worker deployment:

| Variable | Purpose |
| --- | --- |
| VITE_API_URL | Optional full API backend URL; leave empty for browser-local trips |
| VITE_CHAT_API_URL | Optional chat endpoint override; production Worker uses /api/chat |
| VITE_OSRM_BASE_URL | Optional routing host; defaults to the public OSRM demo |
| AI_MODEL | Workers AI model configured in wrangler.jsonc |

Never commit real credentials. The legacy Express backend example includes server-side credentials that are not required by the current Worker-based deployment.

## Dataset

The source CSV in dataset/ is based on [Dataset Wisata Jogja Sekitar on Kaggle](https://www.kaggle.com/datasets/farisrizqiawan/dataset-wisata-jogja-sekitar). The frontend uses a prepared JSON file generated by [scripts/prepare_dataset.py](scripts/prepare_dataset.py).

Regenerate the prepared data with:

    py scripts/prepare_dataset.py

The dataset's current license and redistribution permissions have not been independently confirmed. Check the Kaggle source terms and document the applicable attribution/license before redistributing the dataset as part of a public open-source release. The dataset also lacks some fields such as reliable opening hours and accessibility metadata; the app should not claim to filter on unavailable attributes.

## External service limitations and privacy

- OpenStreetMap tile servers are community infrastructure with best-effort availability. Keep the visible attribution, honor caching, and do not bulk-download tiles or offer offline tile downloads. See the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
- The public OSRM demo has no availability or route-quality guarantee. Route estimates use mapped road data and are not live-traffic estimates. For a production service, choose a supported routing provider or operate an appropriately provisioned instance.
- Browser geolocation requires user permission and a secure context such as HTTPS or localhost. The app uses the location to plan the current trip.
- Trips are stored in this browser profile. Clearing site data removes them; they are not synchronized across devices.
- Chat messages are sent to the configured Cloudflare Worker and Workers AI provider. Do not submit sensitive personal information.

## Development notes

- See [AGENTS.md](AGENTS.md) for repository-specific development rules.
- [LOG_SPRINT_WEBSITE.md](LOG_SPRINT_WEBSITE.md) is a dated technical status snapshot; confirm its accuracy against current code and Trello before quoting it as current.
- [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md) documents the Worker deployment path.
- The project does not currently include a dedicated test suite. Build status should not be presented as proof of full product acceptance.

## Contributing

Contributions and issue reports are welcome. Before opening a pull request:

1. Check the Trello board and GitHub issues for related work.
2. Keep changes focused and describe the behavior changed.
3. Include reproduction steps for bug fixes and screenshots for UI changes where useful.
4. Run the relevant build or checks and report exactly what was run.
5. Do not include credentials, private user data, or unlicensed source data.

A standalone contribution guide and code of conduct have not yet been added. Project maintainers should publish those policies before inviting a wider contributor community.

## Security

Do not report security vulnerabilities in public issues. Use GitHub's private vulnerability reporting feature for this repository if it is enabled; otherwise contact a repository maintainer privately. Do not include secrets or real user location data in bug reports.

## License and open-source readiness

No top-level LICENSE file is present yet, and the source dataset's redistribution terms remain unverified. Until maintainers select a code license and confirm dataset permissions, this repository should not be described as a fully licensed open-source release. Add the chosen license and required dataset attribution before distributing a public release.

## Acknowledgments

- OpenStreetMap contributors for map data.
- The maintainers of MapLibre GL JS, OSRM, React, Vite, Tailwind CSS, and Cloudflare Workers AI.
- Faris Rizqiawan for the Kaggle dataset source, subject to its applicable terms.
