export type AOIType = {
    id: string;
    name: string;
    geojson: GeoJSON.Feature;
    created: string;
};

export type DrawAction = "polygon" | "pen" | "erase" | null;