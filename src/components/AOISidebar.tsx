import { type JSX } from "react";
import type { AOIType, DrawAction } from "../types";

type AOISidebarProps = {
    aoiList: AOIType[];
    isLoading: boolean;
    searchQuery: string;
    searchResults: any[];
    isSearching: boolean;
    showSearchDropdown: boolean;
    setShowSearchDropdown: (open: boolean) => void;
    handleSearchInput: (v: string) => void;
    handleLocationSelect: (res: any) => void;
    wmsVisible: boolean;
    toggleWMS: () => void;
    currentDrawAction: DrawAction | null;
    executeDrawAction: (action: DrawAction) => void;
    flyToAOI: (aoi: AOIType) => void;
    removeAOI: (id: string) => void;
    exportGeoJSON: () => void;
    clearAllAOIs: () => void;
    locateUser: () => void;
    onConfirm: () => void;
};

export default function AOISidebar({
                                       aoiList,
                                       isLoading,
                                       searchQuery,
                                       searchResults,
                                       isSearching,
                                       showSearchDropdown,
                                       setShowSearchDropdown,
                                       handleSearchInput,
                                       handleLocationSelect,
                                       wmsVisible,
                                       toggleWMS,
                                       currentDrawAction,
                                       executeDrawAction,
                                       flyToAOI,
                                       removeAOI,
                                       exportGeoJSON,
                                       clearAllAOIs,
                                       locateUser,
                                       onConfirm,
                                   }: AOISidebarProps): JSX.Element {
    const isPolygonDrawing = currentDrawAction === "polygon";
    const isPenDrawing = currentDrawAction === "pen";

    return (
        <div className="w-[380px] bg-[#F5F5F1] shadow-lg flex flex-col transition-all overflow-hidden text-[#2D2D2D]">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <button className="p-1 hover:bg-gray-100 rounded cursor-pointer">
                        <svg className="w-5 h-5 text-gray-600" viewBox="0 0 24 24" fill="none"><path d="M15 19l-7-7 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </button>
                    <h1 className="font-semibold text-gray-900 text-base">Define Area of Interest</h1>
                </div>
            </div>

            <div className="p-6 flex-1 overflow-y-auto">
                <p className="text-gray-900 text-base font-semibold mb-2">Define the area(s) where you will apply your object count & detection model</p>
                <div className="space-y-4">
                    <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                        <p className="text-sm font-medium text-gray-700 mb-3">Options:</p>

                        <div className="relative mb-3">
                            <div className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded bg-white shadow-sm focus-within:ring-1 focus-within:ring-orange-500">
                                <svg className="w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="none"><path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="11" cy="11" r="6" stroke="currentColor" strokeWidth="2"/></svg>
                                <input
                                    value={searchQuery}
                                    onChange={(e) => handleSearchInput(e.target.value)}
                                    onFocus={() => searchResults.length > 0 && setShowSearchDropdown(true)}
                                    onBlur={() => setTimeout(() => setShowSearchDropdown(false), 200)}
                                    placeholder="Search for a city, town..."
                                    className="flex-1 outline-none text-base text-gray-700 placeholder-gray-400 cursor-text"
                                    aria-label="Search location"
                                />
                                {isSearching && <div className="animate-spin w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full"/>}
                            </div>
                            {showSearchDropdown && searchResults.length > 0 && (
                                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-48 overflow-y-auto z-50">
                                    {searchResults.map((r, i) => (
                                        <button key={i} onClick={() => handleLocationSelect(r)} className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm border-b border-gray-100 last:border-b-0 cursor-pointer">
                                            <span className="font-medium text-gray-800">{r.display_name.split(',')[0]}</span>
                                            <span className="text-gray-500 text-xs block truncate">{r.display_name}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => executeDrawAction(isPolygonDrawing ? null : "polygon")}
                            className={`w-full py-2 mb-3 border rounded text-base flex items-center justify-center gap-2 ${
                                isPolygonDrawing ? "bg-orange-50 text-orange-700 border-orange-300" : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                            }`}
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none"><path d="M12 2L2 9.5V20h20V9.5L12 2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            {isPolygonDrawing ? "Drawing Active... (Double-click to finish)" : "Draw Area Manually (Polygon)"}
                        </button>
                        {isPolygonDrawing && (
                            <p className="text-xs text-orange-600 mb-3 -mt-2 px-1">💡 Click to add points, double-click the last point to complete the polygon</p>
                        )}

                        <button
                            onClick={() => executeDrawAction(isPenDrawing ? null : "pen")}
                            className={`w-full py-2 mb-3 border rounded text-base flex items-center justify-center gap-2 ${
                                isPenDrawing ? "bg-orange-50 text-orange-700 border-orange-300" : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                            }`}
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                            </svg>
                            {isPenDrawing ? "Free Flow Pen Active..." : "Free Flow Pen"}
                        </button>
                        {isPenDrawing && (
                            <p className="text-xs text-orange-600 mb-3 -mt-2 px-1">💡 Click to add points freely, double-click the last point to complete the shape</p>
                        )}

                        <button className="w-full py-2 border border-gray-300 rounded text-base text-gray-700 bg-white hover:bg-gray-50">
                            Upload a shape file
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <button onClick={toggleWMS} className={`px-3 py-2 border rounded text-sm font-medium ${wmsVisible ? "bg-orange-50 text-orange-700 border-orange-200" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"}`}>
                            {wmsVisible ? "Satellite View ON" : "Map View ON"}
                        </button>
                        <button onClick={locateUser} className="px-3 py-2 border border-gray-300 rounded text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 flex items-center justify-center gap-1">
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" fill="currentColor"/></svg>
                            Locate Me
                        </button>
                    </div>
                </div>

                <h2 className="text-gray-900 text-lg font-bold mt-8 mb-3 border-t pt-4">Defined Areas ({aoiList.length})</h2>

                {isLoading ? (
                    <div className="text-gray-500 text-sm text-center py-6">Loading...</div>
                ) : aoiList.length === 0 ? (
                    <div className="text-gray-500 text-sm text-center py-6 border rounded-lg bg-gray-50">
                        No areas defined yet. Start drawing or searching!
                    </div>
                ) : (
                    <div className="space-y-3" data-testid="area-list">
                        {aoiList.map((aoi) => (
                            <div key={aoi.id} className="flex items-center justify-between p-3 border rounded-lg bg-white shadow-sm hover:shadow-md transition-shadow">
                                <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-gray-800 truncate" title={aoi.name}>{aoi.name}</p>
                                    <p className="text-xs text-gray-500">Created: {new Date(aoi.created).toLocaleDateString()}</p>
                                </div>
                                <div className="flex items-center gap-2 ml-4">
                                    <button onClick={() => flyToAOI(aoi)} className="p-1 text-gray-500 hover:text-orange-500 hover:bg-gray-100 rounded" title="Fly to Area">
                                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" fill="currentColor"/></svg>
                                    </button>
                                    <button onClick={() => removeAOI(aoi.id)} className="p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded" title="Delete Area">
                                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M10 11v6m4-6v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 6h-4l-1-1H8L7 6H3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                    </button>
                                </div>
                            </div>
                        ))}
                        <div className="flex justify-between mt-4">
                            <button onClick={exportGeoJSON} className="px-3 py-1 text-sm text-gray-700 border border-gray-300 rounded hover:bg-gray-50">Export All GeoJSON</button>
                            <button onClick={clearAllAOIs} className="px-3 py-1 text-sm text-red-600 border border-red-300 rounded hover:bg-red-50">Clear All</button>
                        </div>
                    </div>
                )}
            </div>

            <div className="p-4 border-t border-gray-200">
                <button className={`w-full py-3 rounded text-lg font-bold transition-colors ${aoiList.length > 0 ? "bg-orange-500 hover:bg-orange-600 text-white shadow-md" : "bg-gray-300 text-gray-600 cursor-not-allowed"}`} disabled={aoiList.length === 0} onClick={onConfirm}>
                    {aoiList.length > 0 ? `Confirm ${aoiList.length} Area(s)` : "Define Area(s) First"}
                </button>
            </div>
        </div>
    );
}