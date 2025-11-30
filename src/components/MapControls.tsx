import { type JSX } from "react";
import type { DrawAction } from "../types";

type MapControlsProps = {
    currentDrawAction: DrawAction | null;
    executeDrawAction: (action: DrawAction) => void;
    zoomMap: (direction: "in" | "out") => void;
};

export default function MapControls({ currentDrawAction, executeDrawAction, zoomMap }: MapControlsProps): JSX.Element {
    const isPolygonDrawing = currentDrawAction === "polygon";
    const isPenDrawing = currentDrawAction === "pen";
    const isEraseActive = currentDrawAction === "erase";

    return (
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
                    <button onClick={() => executeDrawAction("polygon")} className={`w-10 h-10 flex items-center justify-center rounded ${isPolygonDrawing ? "bg-orange-500 text-white shadow-lg" : "bg-white text-gray-700 hover:bg-gray-100"}`} title="Draw Polygon">
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M12 2L2 9.5V20h20V9.5L12 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </button>
                    <button onClick={() => executeDrawAction("pen")} className={`w-10 h-10 flex items-center justify-center rounded ${isPenDrawing ? "bg-orange-500 text-white shadow-lg" : "bg-white text-gray-700 hover:bg-gray-100"}`} title="Free Flow Pen">
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                        </svg>
                    </button>
                    <button onClick={() => executeDrawAction("erase")} className={`w-10 h-10 flex items-center justify-center rounded ${isEraseActive ? "bg-red-100 text-red-600 shadow-lg" : "bg-white text-gray-700 hover:bg-gray-100"}`} title="Erase Area(s)">
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none"><path d="M10 11v6m4-6v6M4 7h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </button>
                </div>
            </div>
        </div>
    );
}