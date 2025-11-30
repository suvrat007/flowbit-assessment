// hooks/useLeafletMap.ts - Custom hook for map initialization and drawing

import { useRef, useState, useEffect, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet-draw";
import type { AOIType, DrawAction } from "../types";

type UseLeafletMapProps = {
    mapContainerRef: React.RefObject<HTMLDivElement | null>;
    searchQuery: string;
    saveAOI: (a: AOIType) => void;
    updateAOI: (updated: AOIType) => void;
    bulkDeleteAOIs: (ids: string[]) => void;
    aoiList: AOIType[];
    flyToAOI: (aoi: AOIType, map: L.Map, layerMap: Map<string, L.Layer>) => void;
    removeAOI: (id: string, drawnItems?: L.FeatureGroup | null, layerMap?: Map<string, L.Layer>) => void;
};

const POLYGON_COLOR = "#f97316";

export function useLeafletMap({
                                  mapContainerRef,
                                  searchQuery,
                                  saveAOI,
                                  updateAOI,
                                  bulkDeleteAOIs,
                                  aoiList,
                                  flyToAOI,
                                  removeAOI,
                              }: UseLeafletMapProps) {
    const mapRef = useRef<L.Map | null>(null);
    const drawnItemsRef = useRef<L.FeatureGroup | null>(null);
    const wmsLayerRef = useRef<L.TileLayer.WMS | null>(null);
    const drawControlRef = useRef<any>(null);
    const layerMapRef = useRef<Map<string, L.Layer>>(new Map());
    const tempLayerRef = useRef<L.Layer | null>(null);

    const [wmsVisible, setWmsVisible] = useState(true);
    const [currentDrawAction, setCurrentDrawAction] = useState<DrawAction | null>(null);
    const [namingModalOpen, setNamingModalOpen] = useState(false);
    const [namingValue, setNamingValue] = useState("");
    const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

    // Refs for current values to avoid stale closures in event handlers
    const searchQueryRef = useRef(searchQuery);
    useEffect(() => {
        searchQueryRef.current = searchQuery;
    }, [searchQuery]);

    const aoiListRef = useRef(aoiList);
    useEffect(() => {
        aoiListRef.current = aoiList;
    }, [aoiList]);

    const updateAOIRef = useRef(updateAOI);
    useEffect(() => {
        updateAOIRef.current = updateAOI;
    }, [updateAOI]);

    const bulkDeleteAOIsRef = useRef(bulkDeleteAOIs);
    useEffect(() => {
        bulkDeleteAOIsRef.current = bulkDeleteAOIs;
    }, [bulkDeleteAOIs]);

    const currentDrawActionRef = useRef(currentDrawAction);
    useEffect(() => {
        currentDrawActionRef.current = currentDrawAction;
    }, [currentDrawAction]);

    const map = mapRef.current;
    const drawnItems = drawnItemsRef.current;

    // Stable event handlers
    const handleMapDrawCreated = useCallback((e: any) => {
        const layer: L.Layer = e.layer;
        if (drawnItemsRef.current) drawnItemsRef.current.addLayer(layer);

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
        setNamingValue((prev) => prev || (searchQueryRef.current ? searchQueryRef.current.trim() : ""));
        setNamingModalOpen(true);
    }, []);

    const onMove = useCallback((ev: MouseEvent) => {
        if (currentDrawActionRef.current === "polygon" || currentDrawActionRef.current === "pen") {
            setCursorPos({ x: ev.clientX, y: ev.clientY });
        } else {
            setCursorPos(null);
        }
    }, []);

    const onKey = useCallback((ev: KeyboardEvent) => {
        if (ev.key === "Escape") {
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
    }, []);

    // Map initialization
    useEffect(() => {
        if (!mapContainerRef.current || mapRef.current) return;

        const map = L.map(mapContainerRef.current, {
            center: [50.9375, 6.9603],
            zoom: 12,
            zoomControl: false,
            preferCanvas: true,
        });
        mapRef.current = map;

        // Base layer
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "© OpenStreetMap contributors",
        }).addTo(map);

        // WMS layer
        const wms = L.tileLayer.wms("https://www.wms.nrw.de/geobasis/wms_nw_dop", {
            layers: "nw_dop_rgb",
            format: "image/png",
            transparent: true,
            maxZoom: 20,
            opacity: 0.9,
        }).addTo(map);
        wmsLayerRef.current = wms;
        if (!wmsVisible) map.removeLayer(wms);

        // Drawn feature group
        const drawn = new L.FeatureGroup();
        drawnItemsRef.current = drawn;
        map.addLayer(drawn);

        // Draw control
        const drawControl = new (L.Control as any).Draw({
            position: "topright",
            draw: {
                polyline: false,
                polygon: {
                    allowIntersection: false,
                    showArea: true,
                    shapeOptions: { color: POLYGON_COLOR, weight: 2, fillOpacity: 0.2 },
                    repeatMode: false,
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

        // Hide built-in draw toolbar
        const controlContainer = map.getContainer().querySelector(".leaflet-draw");
        if (controlContainer) (controlContainer as HTMLElement).style.display = "none";

        // Events
        map.on((L as any).Draw.Event.CREATED, handleMapDrawCreated);

        map.on((L as any).Draw.Event.EDITED, (e: any) => {
            e.layers.eachLayer((layer: any) => {
                const id = (layer as any).aoiId;
                if (!id) return;
                const feature = layer.toGeoJSON();
                const existing = aoiListRef.current.find((a) => a.id === id);
                if (!existing) return;
                const updated = { ...existing, geojson: feature };
                updateAOIRef.current(updated);
            });
        });

        map.on((L as any).Draw.Event.DELETED, (e: any) => {
            const deletedIds: string[] = [];
            e.layers.eachLayer((layer: any) => {
                const id = (layer as any).aoiId;
                if (id) {
                    deletedIds.push(id);
                    layerMapRef.current.delete(id);
                }
            });
            if (deletedIds.length) {
                bulkDeleteAOIsRef.current(deletedIds);
            }
        });

        // Cursor position
        const container = map.getContainer();
        container.addEventListener("mousemove", onMove);

        // Escape key
        window.addEventListener("keydown", onKey);

        return () => {
            container.removeEventListener("mousemove", onMove);
            window.removeEventListener("keydown", onKey);
            map.remove();
            mapRef.current = null;
        };
    }, []); // Empty deps: init only once

    // Sync AOIs to map
    useEffect(() => {
        if (!drawnItemsRef.current || !mapRef.current) return;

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
    }, [aoiList]);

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

    const cancelTempLayer = useCallback(() => {
        const layer = tempLayerRef.current;
        if (layer && drawnItemsRef.current) drawnItemsRef.current.removeLayer(layer);
        tempLayerRef.current = null;
        setCurrentDrawAction(null);
    }, []);

    const executeDrawAction = useCallback((action: DrawAction) => {
        if (!mapRef.current || !drawControlRef.current) return;

        const drawModes = drawControlRef.current._toolbars?.draw?._modes || {};
        const editModes = drawControlRef.current._toolbars?.edit?._modes || {};

        // Disable all
        Object.values(drawModes).forEach((m: any) => m.handler && m.handler.disable && m.handler.disable());
        if (editModes.remove && editModes.remove.handler && editModes.remove.handler.disable) editModes.remove.handler.disable();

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

        if (action === "polygon" || action === "pen") {
            const handler = drawModes.polygon.handler;
            if (handler && handler.enable) {
                handler.enable();
                setCurrentDrawAction(action);
            }
            return;
        }

        setCurrentDrawAction(null);
    }, [currentDrawAction]);

    const saveTempLayer = useCallback(
        (name: string) => {
            const layer = tempLayerRef.current;
            if (!layer) return;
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
            layerMapRef.current.set(id, layer);
            tempLayerRef.current = null;
            setCurrentDrawAction(null);
        },
        [saveAOI]
    );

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
            alert("Unable to determine your location. Check browser permissions.");
        });
    }, []);

    const zoomMap = useCallback((direction: "in" | "out") => {
        if (!mapRef.current) return;
        direction === "in" ? mapRef.current.zoomIn() : mapRef.current.zoomOut();
    }, []);

    return {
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
        setNamingModalOpen,
        namingValue,
        setNamingValue,
        handleSaveAOI,
        handleCancelAOI,
    };
}