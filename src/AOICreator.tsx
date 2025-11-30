import { type JSX, useRef, useCallback } from "react";
import L from "leaflet";
import { useAOIs } from "./hooks/useAOIs";
import { useNominatimSearch } from "./hooks/useNominatimSearch";
import { useLeafletMap } from "./hooks/useLeafletMap";
import AOISidebar from "./components/AOISidebar";
import NamingModal from "./components/NamingModal";
import MapControls from "./components/MapControls";
import type { AOIType } from "./types";

(L.Icon.Default.prototype as any)._getIconUrl = function (name: string) {
    const urls: any = {
        "icon.png": "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        "icon-2x.png": "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        "shadow.png": "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    };
    return urls[name] || urls["icon.png"];
};

export default function AOICreator(): JSX.Element {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);

    // AOI management
    const {
        aoiList,
        isLoading: aoisLoading,
        saveAOI,
        updateAOI,
        bulkDeleteAOIs,
        clearAllAOIs,
        exportGeoJSON,
        flyToAOI,
        removeAOI,
    } = useAOIs();

    // Map and drawing setup
    const {
        map,
        drawnItems,
        layerMapRef,
        wmsVisible,
        currentDrawAction,
        cursorPos,
        goToLocation,
        toggleWMS,
        locateUser,
        zoomMap,
        executeDrawAction,
        namingModalOpen,
        namingValue,
        setNamingValue,
        handleSaveAOI,
        handleCancelAOI,
    } = useLeafletMap({
        mapContainerRef,
        searchQuery: "", // Placeholder, actual searchQuery from below
        saveAOI,
        updateAOI,
        bulkDeleteAOIs,
        aoiList,
        flyToAOI,
        removeAOI,
    });

    // Search
    const {
        searchQuery,
        searchResults,
        isSearching,
        showSearchDropdown,
        setShowSearchDropdown,
        handleSearchInput,
        handleLocationSelect,
    } = useNominatimSearch(goToLocation);

    // Wrapped handlers for sidebar
    const handleFlyToAOI = useCallback(
        (aoi: AOIType) => {
            if (!map || !layerMapRef?.current) return;
            flyToAOI(aoi, map, layerMapRef.current);
        },
        [map, layerMapRef, flyToAOI]
    );

    const handleRemoveAOI = useCallback(
        (id: string) => {
            if (!drawnItems || !layerMapRef?.current) return;
            removeAOI(id, drawnItems, layerMapRef.current);
        },
        [drawnItems, layerMapRef, removeAOI]
    );

    // Draw actions (polygon/pen/erase)
    const isPolygonDrawing = currentDrawAction === "polygon";
    const isPenDrawing = currentDrawAction === "pen";
    const isDrawing = isPolygonDrawing || isPenDrawing;

    const handleConfirmAreas = () => {
        // Placeholder for confirming areas (e.g., proceed to next step)
        if (aoiList.length > 0) {
            alert(`Confirmed ${aoiList.length} area(s)!`); // Replace with actual logic
        }
    };

    return (
        <div className="h-screen w-screen flex bg-gray-100 font-sans">
            {/* Sidebar Navigation (Leftmost bar) */}
            <div className="w-16 bg-gray-800 flex flex-col items-center py-4 gap-4">
                <div className="w-10 h-10 bg-orange-500 flex items-center justify-center rounded cursor-pointer">
                    <div className="w-0 h-0 border-l-[10px] border-l-transparent border-b-[16px] border-b-white border-r-[10px] border-r-transparent" />
                </div>
                <button className="w-10 h-10 flex items-center justify-center text-white bg-gray-700 rounded cursor-pointer" aria-label="home">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M3 9.5L12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" strokeWidth="1.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <button className="w-10 h-10 flex items-center justify-center text-white hover:bg-gray-700 rounded cursor-pointer" aria-label="grid">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="7" rx="1" fill="currentColor"/><rect x="14" y="3" width="7" height="7" rx="1" fill="currentColor"/><rect x="14" y="14" width="7" height="7" rx="1" fill="currentColor"/><rect x="3" y="14" width="7" height="7" rx="1" fill="currentColor"/></svg>
                </button>
                <div className="flex-1" />
                <button className="w-10 h-10 flex items-center justify-center text-white hover:bg-gray-700 rounded cursor-pointer" aria-label="user">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" strokeWidth="1.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="7" r="4" strokeWidth="1.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <button className="w-10 h-10 flex items-center justify-center text-white hover:bg-gray-700 rounded cursor-pointer" aria-label="settings">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" fill="currentColor"/></svg>
                </button>
            </div>

            {/* Left Panel (Sidebar) */}
            <AOISidebar
                aoiList={aoiList}
                isLoading={aoisLoading}
                searchQuery={searchQuery}
                searchResults={searchResults}
                isSearching={isSearching}
                showSearchDropdown={showSearchDropdown}
                setShowSearchDropdown={setShowSearchDropdown}
                handleSearchInput={handleSearchInput}
                handleLocationSelect={handleLocationSelect}
                wmsVisible={wmsVisible}
                toggleWMS={toggleWMS}
                currentDrawAction={currentDrawAction}
                executeDrawAction={executeDrawAction}
                flyToAOI={handleFlyToAOI}
                removeAOI={handleRemoveAOI}
                exportGeoJSON={exportGeoJSON}
                clearAllAOIs={clearAllAOIs}
                locateUser={locateUser}
                onConfirm={handleConfirmAreas}
            />

            {/* Right Map Container */}
            <div className="flex-1 relative" data-testid="map-container">
                <div ref={mapContainerRef} className="w-full h-full z-10" />

                {/* Map Controls Overlay */}
                <MapControls
                    currentDrawAction={currentDrawAction}
                    executeDrawAction={executeDrawAction}
                    zoomMap={zoomMap}
                />
            </div>

            {/* Naming Modal */}
            <NamingModal
                isOpen={namingModalOpen}
                value={namingValue}
                onChange={setNamingValue}
                onSave={handleSaveAOI}
                onCancel={handleCancelAOI}
            />

            {/* On-cursor hint tag for double-click */}
            {cursorPos && isDrawing && (
                <div style={{ position: "fixed", left: cursorPos.x + 16, top: cursorPos.y + 16, zIndex: 9999 }} className="pointer-events-none">
                    <div className="bg-orange-600 text-white text-xs rounded px-2 py-1 shadow-lg">Double-click to finish</div>
                </div>
            )}
        </div>
    );
}