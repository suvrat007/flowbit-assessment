import { useState, useCallback, useEffect } from "react";
import L from "leaflet";
import { type AOIType } from "../types";

export function useAOIs() {
    const [aoiList, setAoiList] = useState<AOIType[]>([]);
    const [isLoading, setIsLoading] = useState(true);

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

    const clearAllAOIs = useCallback(() => {
        clearAllStorage();
        setAoiList([]);
    }, [clearAllStorage]);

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

    const updateAOI = useCallback((updated: AOIType) => {
        saveAOI(updated);
        setAoiList((prev) => prev.map((aoi) => (aoi.id === updated.id ? updated : aoi)));
    }, [saveAOI]);

    const bulkDeleteAOIs = useCallback((ids: string[]) => {
        ids.forEach((id) => deleteAOI(id));
        setAoiList((prev) => prev.filter((aoi) => !ids.includes(aoi.id)));
    }, [deleteAOI]);

    const flyToAOI = useCallback((aoi: AOIType, map: L.Map, layerMap: Map<string, L.Layer>) => {
        const layer = layerMap.get(aoi.id) || L.geoJSON(aoi.geojson as any);
        const bounds = (layer as any).getBounds ? (layer as any).getBounds() : null;
        if (bounds && bounds.isValid()) {
            map.fitBounds(bounds.pad(0.15));
        } else if (aoi.geojson.geometry.type === "Point") {
            const [lon, lat] = (aoi.geojson.geometry as any).coordinates;
            map.setView([lat, lon], 14);
        }
    }, []);

    const removeAOI = useCallback(
        (id: string, drawnItems?: L.FeatureGroup | null, layerMap?: Map<string, L.Layer>) => {
            if (drawnItems && layerMap) {
                const layer = layerMap.get(id);
                if (layer) drawnItems.removeLayer(layer);
                layerMap.delete(id);
            }
            bulkDeleteAOIs([id]);
        },
        [bulkDeleteAOIs]
    );

    useEffect(() => {
        loadAOIs();
    }, [loadAOIs]);

    return {
        aoiList,
        isLoading,
        saveAOI,
        updateAOI,
        bulkDeleteAOIs,
        deleteAOI,
        clearAllAOIs,
        exportGeoJSON,
        flyToAOI,
        removeAOI,
    };
}