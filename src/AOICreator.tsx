import { type JSX, useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet-draw";

type AOIType = {
    id: string;
    name: string;
    geojson: GeoJSON.Feature;
    created: string;
};

type DrawAction = "polygon" | "pen" | "erase" | null;

(L.Icon.Default.prototype as any)._getIconUrl = function (name: string) {
    const urls: any = {
        "icon.png": "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        "icon-2x.png": "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        "shadow.png": "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    };
    return urls[name] || urls["icon.png"];
};

const POLYGON_COLOR = "#f97316";


export default function AOICreator(): JSX.Element {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const drawnItemsRef = useRef<L.FeatureGroup | null>(null);
    const wmsLayerRef = useRef<L.TileLayer.WMS | null>(null);
    const drawControlRef = useRef<any>(null);
    const layerMapRef = useRef<Map<string, L.Layer>>(new Map());
    const tempLayerRef = useRef<L.Layer | null>(null);
    const searchTimeout = useRef<any>(null);

    const [aoiList, setAoiList] = useState<AOIType[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [wmsVisible, setWmsVisible] = useState(true);
    const [currentDrawAction, setCurrentDrawAction] = useState<DrawAction | null>(null);

    const [searchQuery, setSearchQuery] = useState("Cologne City Proper");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [showSearchDropdown, setShowSearchDropdown] = useState(false);

    const [namingModalOpen, setNamingModalOpen] = useState(false);
    const [namingValue, setNamingValue] = useState("");

    // position for the on-cursor hint tag
    const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);


    // ---------- localStorage helpers ----------
    const getAoiKeys = useCallback(() => {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith("aoi:")) keys.push(key);
        }
        return keys;
    }, []);

    const loadAOIs = useCallback(() => {
        try {
            const keys = getAoiKeys();
            const aois: AOIType[] = [];
            for (const k of keys) {
                const raw = localStorage.getItem(k);
                if (!raw) continue;
                try {
                    const parsed = JSON.parse(raw);
                    aois.push(parsed);
                } catch (e) {
                    console.error("parse error for", k, e);
                }
            }
            aois.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime());
            setAoiList(aois);
        } catch (e) {
            console.error("loadAOIs failed", e);
        } finally {
            setIsLoading(false);
        }
    }, [getAoiKeys]);

    const saveAOI = useCallback((a: AOIType) => {
        try {
            localStorage.setItem(`aoi:${a.id}`, JSON.stringify(a));
        } catch (e) {
            console.error("saveAOI failed", e);
        }
    }, []);

    const deleteAOI = useCallback((id: string) => {
        try {
            localStorage.removeItem(`aoi:${id}`);
        } catch (e) {
            console.error("deleteAOI failed", e);
        }
    }, []);

    const clearAllStorage = useCallback(() => {
        try {
            const keys = getAoiKeys();
            for (const k of keys) localStorage.removeItem(k);
        } catch (e) {
            console.error("clearAllStorage failed", e);
        }
    }, [getAoiKeys]);

    useEffect(() => {
        loadAOIs();
    }, [loadAOIs]);

    // ---------- cancel temp layer ----------
    const cancelTempLayer = useCallback(() => {
        const layer = tempLayerRef.current;
        if (layer && drawnItemsRef.current) drawnItemsRef.current.removeLayer(layer);
        tempLayerRef.current = null;
        setCurrentDrawAction(null);
    }, []);

    // ---------- Drawing created handler (common for polygon/pen/rectangle) ----------
    const handleMapDrawCreated = useCallback(
        (e: any) => {
            const layer: L.Layer = e.layer;
            // Ensure it's visible while naming
            if (drawnItemsRef.current) drawnItemsRef.current.addLayer(layer);

            // dashed style while temporary
            if ((layer as any).setStyle) {
                try {
                    (layer as any).setStyle({
                        color: POLYGON_COLOR,
                        weight: 2,
                        fillOpacity: 0.2,
                        dashArray: "5,5",
                    });
                } catch {}
            }

            tempLayerRef.current = layer;
            // open naming modal seeded by searchQuery (if any)
            setNamingValue((prev) => prev || (searchQuery ? searchQuery.trim() : ""));
            setNamingModalOpen(true);
        },
        [searchQuery]
    );

    // ---------- Map initialization ----------
    useEffect(() => {
        if (!mapContainerRef.current || mapRef.current) return;

        const map = L.map(mapContainerRef.current, {
            center: [50.9375, 6.9603],
            zoom: 12,
            zoomControl: false,
            preferCanvas: true,
        });
        mapRef.current = map;

        // base
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "© OpenStreetMap contributors",
        }).addTo(map);

        // wms
        const wms = L.tileLayer.wms("https://www.wms.nrw.de/geobasis/wms_nw_dop", {
            layers: "nw_dop_rgb",
            format: "image/png",
            transparent: true,
            maxZoom: 20,
            opacity: 0.9,
        }).addTo(map);
        wmsLayerRef.current = wms;
        if (!wmsVisible) map.removeLayer(wms);

        // drawn featuregroup
        const drawn = new L.FeatureGroup();
        drawnItemsRef.current = drawn;
        map.addLayer(drawn);

        // draw control
        const drawControl = new (L.Control as any).Draw({
            position: "topright",
            draw: {
                polyline: false,
                polygon: {
                    allowIntersection: false,
                    showArea: true,
                    shapeOptions: { color: POLYGON_COLOR, weight: 2, fillOpacity: 0.2 },
                    repeatMode: false, // allows unlimited vertices for standard polygon and free-flow pen
                },
                rectangle: false,
                circle: false,
                marker: false,
                circlemarker: false,
            },
            edit: {
                featureGroup: drawn,
                remove: true,
            },
        });
        drawControlRef.current = drawControl;
        map.addControl(drawControl);

        // hide built-in draw toolbar UI (using custom controls in sidebar)
        const controlContainer = map.getContainer().querySelector(".leaflet-draw");
        if (controlContainer) (controlContainer as HTMLElement).style.display = "none";

        // events
        map.on((L as any).Draw.Event.CREATED, handleMapDrawCreated);

        map.on((L as any).Draw.Event.EDITED, (e: any) => {
            e.layers.eachLayer((layer: any) => {
                const id = (layer as any).aoiId;
                if (!id) return;
                const feature = layer.toGeoJSON();
                const existing = aoiList.find((a) => a.id === id);
                if (!existing) return;
                const updated = { ...existing, geojson: feature };
                saveAOI(updated);
                setAoiList((p) => p.map((x) => (x.id === id ? updated : x)));
            });
        });

        map.on((L as any).Draw.Event.DELETED, (e: any) => {
            const deletedIds: string[] = [];
            e.layers.eachLayer((layer: any) => {
                const id = (layer as any).aoiId;
                if (id) {
                    deletedIds.push(id);
                    deleteAOI(id);
                }
            });
            if (deletedIds.length) {
                setAoiList((p) => p.filter((x) => !deletedIds.includes(x.id)));
                deletedIds.forEach((id) => layerMapRef.current.delete(id));
            }
        });

        // cursor position listener for on-cursor hint tag
        const container = map.getContainer();
        const onMove = (ev: MouseEvent) => {
            // only track when drawing polygon or pen (visual hint)
            if (currentDrawAction === "polygon" || currentDrawAction === "pen") {
                setCursorPos({ x: ev.clientX, y: ev.clientY });
            } else {
                setCursorPos(null);
            }
        };
        container.addEventListener("mousemove", onMove);

        // Escape to cancel active draw/edit handlers
        const onKey = (ev: KeyboardEvent) => {
            if (ev.key === "Escape") {
                // disable all handlers
                try {
                    const drawModes = drawControlRef.current._toolbars.draw._modes;
                    Object.values(drawModes).forEach((m: any) => m.handler.disable());
                    const editModes = drawControlRef.current._toolbars.edit._modes;
                    if (editModes && editModes.remove && editModes.remove.handler.disable) editModes.remove.handler.disable();
                } catch {}
                setCurrentDrawAction(null);
                cancelTempLayer();
                setNamingModalOpen(false);
            }
        };
        window.addEventListener("keydown", onKey);

        // cleanup
        return () => {
            container.removeEventListener("mousemove", onMove);
            window.removeEventListener("keydown", onKey);
            map.remove();
            mapRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [handleMapDrawCreated]);

    // ---------- sync AOIs to map ----------
    useEffect(() => {
        if (!drawnItemsRef.current || !mapRef.current || isLoading) return;

        // remove all existing so we can re-add cleanly (keeps ids in sync)
        drawnItemsRef.current.clearLayers();
        layerMapRef.current.clear();

        aoiList.forEach((a) => {
            try {
                const group = L.geoJSON(a.geojson as any, {
                    style: { color: POLYGON_COLOR, weight: 2, fillOpacity: 0.2 },
                });
                group.eachLayer((layer: any) => {
                    (layer as any).aoiId = a.id;
                    layer.bindPopup(`<strong>${a.name}</strong>`);
                    drawnItemsRef.current?.addLayer(layer);
                    layerMapRef.current.set(a.id, layer);
                });
            } catch (err) {
                console.error("add AOI failed", err);
            }
        });
    }, [aoiList, isLoading]);

    // ---------- toggle WMS ----------
    const toggleWMS = useCallback(() => {
        if (!mapRef.current || !wmsLayerRef.current) return;
        if (mapRef.current.hasLayer(wmsLayerRef.current)) {
            mapRef.current.removeLayer(wmsLayerRef.current);
            setWmsVisible(false);
        } else {
            mapRef.current.addLayer(wmsLayerRef.current);
            setWmsVisible(true);
        }
    }, []);

    // ---------- execute draw action (polygon / pen / erase) ----------
    const executeDrawAction = useCallback(
        (action: DrawAction) => {
            if (!mapRef.current || !drawControlRef.current) return;

            // safe access to internal draw/edit handlers
            const drawModes = drawControlRef.current._toolbars?.draw?._modes || {};
            const editModes = drawControlRef.current._toolbars?.edit?._modes || {};

            // disable everything first (more robust cleanup)
            try {
                Object.values(drawModes).forEach((m: any) => m.handler && m.handler.disable && m.handler.disable());
            } catch {}
            try {
                if (editModes.remove && editModes.remove.handler && editModes.remove.handler.disable) editModes.remove.handler.disable();
            } catch {}

            // Toggling: if same action clicked -> disable
            if (action === currentDrawAction) {
                setCurrentDrawAction(null);
                return;
            }

            if (action === "erase") {
                if (editModes.remove && editModes.remove.handler && editModes.remove.handler.enable) {
                    editModes.remove.handler.enable();
                    setCurrentDrawAction("erase");
                }
                return;
            }

            // Both 'polygon' and 'pen' use the underlying 'polygon' handler
            if (action === "polygon" || action === "pen") {
                const handler = drawModes.polygon.handler;
                if (handler && handler.enable) {
                    // Force the handler to start correctly
                    handler.enable();
                    setCurrentDrawAction(action);
                }
                return;
            }

            setCurrentDrawAction(null);
        },
        [currentDrawAction]
    );

    // ---------- save temporary layer as AOI ----------
    const saveTempLayer = useCallback(
        (name: string) => {
            const layer = tempLayerRef.current;
            if (!layer) return;
            // finalize style
            try {
                (layer as any).setStyle && (layer as any).setStyle({ dashArray: "" });
            } catch {}
            const id = crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
            (layer as any).aoiId = id;
            (layer as any).bindPopup && (layer as any).bindPopup(`<strong>${name || `AOI-${id.slice(0, 6)}`}</strong>`);
            const feature = (layer as any).toGeoJSON();
            const newAoi: AOIType = {
                id,
                name: name.trim() || `AOI-${id.slice(0, 6)}`,
                geojson: feature,
                created: new Date().toISOString(),
            };
            saveAOI(newAoi);
            setAoiList((p) => [newAoi, ...p]);
            // ensure layerMap has reference
            layerMapRef.current.set(id, layer);
            tempLayerRef.current = null;
            setCurrentDrawAction(null);
        },
        [saveAOI]
    );

    // ---------- remove AOI ----------
    const removeAOI = useCallback(
        (id: string) => {
            const layer = layerMapRef.current.get(id);
            if (layer && drawnItemsRef.current) drawnItemsRef.current.removeLayer(layer);
            layerMapRef.current.delete(id);
            deleteAOI(id);
            setAoiList((p) => p.filter((x) => x.id !== id));
        },
        [deleteAOI]
    );

    // ---------- clear all ----------
    const clearAllAOIs = useCallback(() => {
        if (drawnItemsRef.current) drawnItemsRef.current.clearLayers();
        layerMapRef.current.clear();
        clearAllStorage();
        setAoiList([]);
    }, [clearAllStorage]);

    // ---------- export ----------
    const exportGeoJSON = useCallback(() => {
        const fc: GeoJSON.FeatureCollection = {
            type: "FeatureCollection",
            features: aoiList.map((a) => a.geojson),
        };
        const blob = new Blob([JSON.stringify(fc, null, 2)], { type: "application/geo+json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "flowbit-aoi.geojson";
        a.click();
        URL.revokeObjectURL(url);
    }, [aoiList]);

    // ---------- search ----------
    const goToLocation = useCallback((lat: number, lon: number, boundingbox?: [string, string, string, string]) => {
        if (!mapRef.current) return;
        if (boundingbox && boundingbox.length === 4) {
            const south = parseFloat(boundingbox[0]);
            const north = parseFloat(boundingbox[1]);
            const west = parseFloat(boundingbox[2]);
            const east = parseFloat(boundingbox[3]);
            const bounds = L.latLngBounds([[south, west], [north, east]]);
            mapRef.current.fitBounds(bounds.pad(0.15));
        } else {
            mapRef.current.setView([lat, lon], 13);
        }
    }, []);

    const handleLocationSelect = useCallback(
        (res: any) => {
            goToLocation(parseFloat(res.lat), parseFloat(res.lon), res.boundingbox);
            setShowSearchDropdown(false);
            setSearchQuery(res.display_name);
        },
        [goToLocation]
    );

    const handleSearchInput = useCallback((v: string) => {
        setSearchQuery(v);
        if (searchTimeout.current) clearTimeout(searchTimeout.current);
        if (!v.trim()) {
            setSearchResults([]);
            setShowSearchDropdown(false);
            return;
        }
        searchTimeout.current = setTimeout(async () => {
            setIsSearching(true);
            try {
                const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(v)}&limit=6`);
                const data = await r.json();
                setSearchResults(Array.isArray(data) ? data : []);
                setShowSearchDropdown(true);
            } catch {
                setSearchResults([]);
                setShowSearchDropdown(false);
            } finally {
                setIsSearching(false);
            }
        }, 350);
    }, []);

    // ---------- fly to AOI ----------
    const flyToAOI = useCallback((aoi: AOIType) => {
        if (!mapRef.current) return;
        const layer = layerMapRef.current.get(aoi.id) || L.geoJSON(aoi.geojson as any);
        const bounds = (layer as any).getBounds ? (layer as any).getBounds() : null;
        if (bounds && bounds.isValid && bounds.isValid()) {
            mapRef.current.fitBounds(bounds.pad(0.15));
        } else if (aoi.geojson.geometry.type === "Point") {
            const [lon, lat] = (aoi.geojson.geometry as any).coordinates;
            mapRef.current.setView([lat, lon], 14);
        }
    }, []);

    // ---------- locate user ----------
    const locateUser = useCallback(() => {
        if (!mapRef.current) return;
        mapRef.current.locate({ setView: true, maxZoom: 12 });
        mapRef.current.once("locationfound", (e: L.LocationEvent) => {
            const marker = L.circle(e.latlng, { radius: Math.max(20, e.accuracy / 2) }).addTo(mapRef.current!);
            setTimeout(() => {
                if (mapRef.current) mapRef.current.removeLayer(marker);
            }, 4000);
        });
        mapRef.current.once("locationerror", () => {
            // silent - but visible alert to user
            alert("Unable to determine your location. Check browser permissions.");
        });
    }, []);

    // ---------- zoom ----------
    const zoomMap = useCallback((direction: "in" | "out") => {
        if (!mapRef.current) return;
        direction === "in" ? mapRef.current.zoomIn() : mapRef.current.zoomOut();
    }, []);

    // ---------- handlers for naming modal ----------
    const handleSaveAOI = useCallback(
        (name: string) => {
            if (!name.trim()) return;
            saveTempLayer(name.trim());
            setNamingModalOpen(false);
            setNamingValue("");
        },
        [saveTempLayer]
    );

    const handleCancelAOI = useCallback(() => {
        cancelTempLayer();
        setNamingModalOpen(false);
        setNamingValue("");
    }, [cancelTempLayer]);

    // ---------- render ----------
    const isPolygonDrawing = currentDrawAction === "polygon";
    const isPenDrawing = currentDrawAction === "pen";
    const isDrawing = isPolygonDrawing || isPenDrawing;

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
                                {/* Search Input (Nominatim) */}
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
                                {/* Search Dropdown */}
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

                            {/* Draw Polygon Button */}
                            <button
                                onClick={() => {
                                    executeDrawAction(isPolygonDrawing ? null : "polygon");
                                }}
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

                            {/* Draw Free Flow Pen Button */}
                            <button
                                onClick={() => executeDrawAction(isPenDrawing ? null : "pen")}
                                className={`w-full py-2 mb-3 border rounded text-base flex items-center justify-center gap-2 ${
                                    isPenDrawing ? "bg-orange-50 text-orange-700 border-orange-300" : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                                }`}
                            >
                                {/* Pen Icon */}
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

                        {/* WMS / Locate Controls */}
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

                    {/* AOI List / Management */}
                    <h2 className="text-gray-900 text-lg font-bold mt-8 mb-3 border-t pt-4">Defined Areas ({aoiList.length})</h2>

                    {aoiList.length === 0 ? (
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

                {/* Bottom Confirm Button */}
                <div className="p-4 border-t border-gray-200">
                    <button className={`w-full py-3 rounded text-lg font-bold transition-colors ${aoiList.length > 0 ? "bg-orange-500 hover:bg-orange-600 text-white shadow-md" : "bg-gray-300 text-gray-600 cursor-not-allowed"}`} disabled={aoiList.length === 0}>
                        {aoiList.length > 0 ? `Confirm ${aoiList.length} Area(s)` : "Define Area(s) First"}
                    </button>
                </div>
            </div>

            {/* Right Map Container */}
            <div className="flex-1 relative" data-testid="map-container">
                <div ref={mapContainerRef} className="w-full h-full z-10" />

                {/* Map Controls Overlay (Top Right) */}
                <div className="absolute top-4 right-4 z-[401] flex flex-col items-end gap-2">
                    {/* Zoom Controls */}
                    <div className="bg-white rounded shadow-md flex flex-col overflow-hidden">
                        <button onClick={() => zoomMap("in")} className="p-2 border-b border-gray-200 text-gray-700 hover:bg-gray-50" aria-label="Zoom In">
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </button>
                        <button onClick={() => zoomMap("out")} className="p-2 text-gray-700 hover:bg-gray-50" aria-label="Zoom Out">
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </button>
                    </div>

                    {/* Drawing Tools */}
                    <div className="flex flex-col gap-2 bg-white/80 backdrop-blur-sm p-2 rounded-lg shadow-xl">
                        <div
                            className={`w-10 h-10 flex items-center justify-center rounded shadow-lg ${currentDrawAction ? "bg-orange-500 text-white" : "bg-white text-gray-700 hover:bg-gray-100"}`}
                            title="Drawing Tools"
                        >
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M12 20h9M16.5 3.5l-9 9-4 1 1-4 9-9 4 4z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </div>

                        <div className="flex flex-col gap-2 p-1 border-t border-gray-200 pt-2">
                            {/* Polygon Tool */}
                            <button onClick={() => executeDrawAction("polygon")} className={`w-10 h-10 flex items-center justify-center rounded ${isPolygonDrawing ? "bg-orange-500 text-white shadow-lg" : "bg-white text-gray-700 hover:bg-gray-100"}`} title="Draw Polygon">
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M12 2L2 9.5V20h20V9.5L12 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            </button>
                            {/* Free Flow Pen Tool */}
                            <button onClick={() => executeDrawAction("pen")} className={`w-10 h-10 flex items-center justify-center rounded ${isPenDrawing ? "bg-orange-500 text-white shadow-lg" : "bg-white text-gray-700 hover:bg-gray-100"}`} title="Free Flow Pen">
                                {/* Pen Icon */}
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                                </svg>
                            </button>
                            {/* Erase Tool */}
                            <button onClick={() => executeDrawAction("erase")} className={`w-10 h-10 flex items-center justify-center rounded ${currentDrawAction === "erase" ? "bg-red-100 text-red-600 shadow-lg" : "bg-white text-gray-700 hover:bg-gray-100"}`} title="Erase Area(s)">
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M10 11v6m4-6v6M4 7h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Naming Modal */}
            {namingModalOpen && (
                <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-[500]">
                    <div className="bg-white rounded-lg p-6 shadow-2xl w-full max-w-sm">
                        <h2 className="text-xl font-bold text-gray-900 mb-4">Name Your Area of Interest</h2>
                        <p className="text-sm text-gray-600 mb-4">Give this new shape a meaningful name for future identification.</p>
                        <input
                            type="text"
                            value={namingValue}
                            onChange={(e) => setNamingValue(e.target.value)}
                            placeholder="e.g., Cologne HQ Site, Project Alpha Zone"
                            className="w-full px-3 py-2 border border-gray-300 rounded shadow-sm focus:ring-orange-500 focus:border-orange-500 mb-6"
                            autoFocus
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && namingValue.trim()) handleSaveAOI(namingValue);
                                if (e.key === "Escape") handleCancelAOI();
                            }}
                        />
                        <div className="flex justify-end gap-3">
                            <button onClick={handleCancelAOI} className="px-4 py-2 text-gray-700 bg-gray-200 rounded hover:bg-gray-300 transition-colors">Cancel & Discard</button>
                            <button onClick={() => handleSaveAOI(namingValue)} className="px-4 py-2 text-white bg-orange-500 rounded hover:bg-orange-600 transition-colors disabled:bg-gray-400" disabled={!namingValue.trim()}>Save Area</button>
                        </div>
                    </div>
                </div>
            )}

            {/* On-cursor hint tag for double-click */}
            {cursorPos && isDrawing && (
                <div style={{ position: "fixed", left: cursorPos.x + 16, top: cursorPos.y + 16, zIndex: 9999 }} className="pointer-events-none">
                    <div className="bg-orange-600 text-white text-xs rounded px-2 py-1 shadow-lg">Double-click to finish</div>
                </div>
            )}
        </div>
    );
}