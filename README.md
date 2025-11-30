# Flowbitai AOI Creator - Frontend Engineer Internship Assignment

This repository contains the solution for the Flowbitai Frontend Engineer Internship assignment. The goal was to translate the provided Figma design into a functional single-page application focused on interactive map features and Area of Interest (AOI) creation.

---

## Getting Started

### Prerequisites

* Node.js (v18+)
* npm or yarn

### Setup and Running the Application

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/suvrat007/flowbit-assessment.git
    cd flowbitai-aoi-creator
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    # or
    yarn install
    ```

3.  **Run the application (Development Mode):**
    ```bash
    npm run dev
    # or
    yarn dev
    ```
    The application will typically start on `http://localhost:5173/`.

### Running Tests (Playwright)

1.  **Install Playwright browsers (if needed):**
    ```bash
    npx playwright install
    ```

2.  **Run the tests:**
    ```bash
    npm run test
    # or
    yarn test
    ```

---

##  Architecture and Technical Decisions

### Technical Stack Justification

| Technology | Reason for Selection |
| :--- | :--- |
| **React + TypeScript** | [cite_start]Required stack[cite: 18]. TypeScript ensures strong typing, enhances code quality, and improves maintainability, which is crucial for complex geospatial logic and API interactions. |
| **Vite** | [cite_start]Required stack[cite: 18]. Provides an extremely fast development server and optimized build process, leading to a smooth developer experience. |
| **Tailwind CSS** | [cite_start]Required stack[cite: 18]. [cite_start]Used for rapidly implementing the pixel-perfect Figma design [cite: 24] [cite_start]and ensuring responsiveness [cite: 47] with utility-first classes. |
| **Leaflet (Map Library Choice)** | Leaflet was chosen due to its **lightweight footprint** and its strong, well-maintained **plugin ecosystem** (specifically `leaflet-draw`). It offers a high-performance rendering engine that is ideal for handling the interactive vector data required for AOI creation. **Alternatives considered** included MapLibre (chosen for performance with large raster maps/WebGL, overkill for WMS/vector drawing) and OpenLayers (more feature-rich but generally heavier and steeper learning curve for a focused application). |
| **State Management** | **Local React State (useState, useContext)** and **Imperative Refs (useRef)**. The majority of the UI state (AOI list, search results, draw action) is managed with standard React hooks. The map instance (`mapRef`), feature group (`drawnItemsRef`), and drawing controls (`drawControlRef`) are managed using `useRef` to bridge the declarative React environment with the imperative Leaflet API. This avoids unnecessary map re-renders. |

### Architecture Decisions and Code Structure

The application follows a modular, client-side architectural pattern:

1.  **Core Component (`AOICreator.tsx`):** Acts as the primary container, managing all high-level state (AOI list, drawing mode, search queries) and holding the React Refs to the imperative Leaflet objects.
2.  **Imperative Map Logic (within `useEffect`):** The map initialization, WMS layer setup, and Leaflet.Draw event handlers are isolated within the main `useEffect` hook. This ensures that Leaflet's DOM manipulation and event subscriptions occur outside the React rendering cycle.
3.  **Declarative UI Logic (JSX):** The sidebar controls, AOI list, and search dropdown are purely reactive, driven by React state. The `executeDrawAction` function translates declarative button clicks into imperative map commands.
4.  [cite_start]**Data Persistence (`localStorage`):** AOI data is loaded and saved directly to `localStorage` using wrapper utility functions (`loadAOIs`, `saveAOI`, `deleteAOI`), meeting the requirement for persistent features[cite: 54].

### API Documentation and Schema Overview

#### Data Schema (Conceptual ER Diagram)

The application primarily uses a single data structure, **AOIType**, which is stored locally.

| Field | Type | Description | Persistence |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Unique identifier (UUID). | LocalStorage |
| `name` | `string` | User-defined name for the AOI. | LocalStorage |
| `geojson` | `GeoJSON.Feature` | The geometric data (Polygon/Rectangle) in GeoJSON format. | LocalStorage |
| `created` | `string` | ISO string timestamp for sorting. | LocalStorage |

#### External API Routes (Geocoding)

| Route | Method | Purpose | Notes |
| :--- | :--- | :--- | :--- |
| `nominatim.openstreetmap.org/search` | `GET` | Geocoding lookup for location search functionality. | [cite_start]Public third-party API[cite: 53]. Parameters include `format=json`, `q={searchQuery}`, and `limit=6`. |
| `wms.nrw.de/geobasis/wms_nw_dop` | `GET` | WMS Tile Layer. | [cite_start]Required WMS API[cite: 19]. Handled internally by Leaflet. |

---

## Performance and Scalability

### Performance Considerations (1000s of Features)

[cite_start]The implementation anticipates the future requirement of handling thousands of features[cite: 41, 47]:

1.  **Leaflet Canvas Renderer:** The map is initialized with `preferCanvas: true`. Canvas rendering is significantly faster than SVG for drawing a large number of vector features (polygons, lines) and drastically improves performance compared to DOM-based drawing.
2.  **Feature Group Management:** All drawn AOIs are added to a single `L.FeatureGroup`. This group allows Leaflet to optimize rendering and event handling for a clustered set of vector layers.
3.  **Efficient Data Structure:** Features are stored and managed internally as GeoJSON objects (`AOIType[]`). GeoJSON is lightweight and standard, allowing easy interchange and efficient loading by the map library.
4.  **Debouncing (Search):** The Nominatim search uses a 350ms debounce (`searchTimeout.current`) to prevent excessive API calls and rapid state updates, improving responsiveness during typing.

### Production Readiness Enhancements

To prepare this application for production, I would add/change the following:

* **Error Handling and UI Feedback:** Implement dedicated toast notifications or alerts for failed API calls (Nominatim) or unsuccessful `localStorage` operations.
* **Centralized State Management (Context/Zustand):** While local state is adequate now, for true scalability, migrating the `aoiList` and related CRUD operations into a centralized React Context or a lightweight library like Zustand would simplify global access and testing.
* **Advanced WMS Caching/Load Balancing:** For enterprise production use, the WMS tiles would need proxying and caching infrastructure to ensure reliable, high-speed tile serving.
* [cite_start]**Accessibility (A11Y) Audit:** Focus on ensuring keyboard navigation and proper ARIA labels for custom controls and the map container[cite: 59].

---

## Testing Strategy

[cite_start]The requirement is a minimum of 2–3 Playwright tests demonstrating a strategic approach[cite: 27].

### Tests Implemented (Playwright)

1.  **AOI Creation and Persistence Test:**
    * **Objective:** Verify the entire AOI lifecycle: drawing, saving via the modal, and persistence across a simulated reload.
    * **Strategy:** Simulate user interaction to draw a polygon, intercept the naming modal, save the AOI, and verify its entry in the sidebar list. The test then reloads the page and confirms the AOI is still displayed on the map and in the list (validating the `localStorage` implementation).

2.  **Location Search and Navigation Test:**
    * **Objective:** Validate the Nominatim integration and the map's ability to navigate based on search results.
    * **Strategy:** Type a known location ("Cologne") into the search box, wait for the dropdown to appear, click a result, and confirm that the map moves to the appropriate bounding box/center coordinates (using map inspection tools or visual assertion).

3.  **WMS Toggle and State Synchronization Test:**
    * **Objective:** Ensure the WMS layer correctly toggles visibility.
    * **Strategy:** Click the "Satellite View ON/OFF" button and verify that the button text and the internal `wmsVisible` state synchronize correctly.

### What Would Be Tested with More Time

Given more time, I would focus on:

* **Unit Tests:** Implement unit tests (Jest/Vitest) for utility functions, specifically `getAoiKeys`, `loadAOIs`, and geometry conversion utilities to ensure data integrity separate from the UI.
* **Edge Case Tests (Drawing):** Test complex drawing scenarios, such as creating a polygon with intersecting lines (which should be prevented by the Leaflet.Draw configuration), and test cancellation (`Escape` key).
* **Accessibility Testing:** Use Playwright's accessibility checks to ensure ARIA labels are correctly applied to the custom map controls.

---

## Time Spent Breakdown

| Task | Estimated Time (Hours) |
| :--- | :--- |
| Map Setup (Leaflet, WMS, LayerGroup, Control integration) | 2.5 |
| Drawing Logic (Polygon, Pen, Erase handlers) | 3.0 |
| AOI Management (localStorage CRUD, flyToAOI, removeAOI) | 2.5 |
| UI/Figma Integration (Tailwind CSS, Sidebar, Custom Controls) | 3.0 |
| Geocoding/Search Implementation (Nominatim API) | 1.5 |
| Playwright Test Development | 2.0 |
| **Documentation (README)** | 1.0 |
| **Total Estimated Time** | **15.5 Hours** |