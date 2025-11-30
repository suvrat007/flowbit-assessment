import { useState, useCallback, useRef } from "react";

type GoToLocationFn = (lat: number, lon: number, boundingbox?: [string, string, string, string]) => void;

export function useNominatimSearch(goToLocation: GoToLocationFn) {
    const [searchQuery, setSearchQuery] = useState("Cologne City Proper");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [showSearchDropdown, setShowSearchDropdown] = useState(false);
    const searchTimeout = useRef<any>(null);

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

    const handleLocationSelect = useCallback(
        (res: any) => {
            goToLocation(parseFloat(res.lat), parseFloat(res.lon), res.boundingbox);
            setShowSearchDropdown(false);
            setSearchQuery(res.display_name);
        },
        [goToLocation]
    );

    return {
        searchQuery,
        searchResults,
        isSearching,
        showSearchDropdown,
        setShowSearchDropdown,
        handleSearchInput,
        handleLocationSelect,
    };
}