export interface AOI {
    id: string;
    name: string;
    type: 'point' | 'line' | 'polygon' | 'rectangle';
    coordinates: [number, number][] | [number, number];
    area?: number;
    length?: number;
    created: Date;
}

export interface SearchResult {
    display_name: string;
    lat: string;
    lon: string;
    boundingbox: string[];
}