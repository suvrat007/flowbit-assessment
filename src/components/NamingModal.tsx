// components/NamingModal.tsx - Modal for naming new AOI

import { type JSX } from "react";

type NamingModalProps = {
    isOpen: boolean;
    value: string;
    onChange: (v: string) => void;
    onSave: (name: string) => void;
    onCancel: () => void;
};

export default function NamingModal({ isOpen, value, onChange, onSave, onCancel }: NamingModalProps): JSX.Element | null {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-[500]">
            <div className="bg-white rounded-lg p-6 shadow-2xl w-full max-w-sm">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Name Your Area of Interest</h2>
                <p className="text-sm text-gray-600 mb-4">Give this new shape a meaningful name for future identification.</p>
                <input
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="e.g., Cologne HQ Site, Project Alpha Zone"
                    className="w-full px-3 py-2 border border-gray-300 rounded shadow-sm focus:ring-orange-500 focus:border-orange-500 mb-6"
                    autoFocus
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && value.trim()) onSave(value);
                        if (e.key === "Escape") onCancel();
                    }}
                />
                <div className="flex justify-end gap-3">
                    <button onClick={onCancel} className="px-4 py-2 text-gray-700 bg-gray-200 rounded hover:bg-gray-300 transition-colors">Cancel & Discard</button>
                    <button onClick={() => onSave(value)} className="px-4 py-2 text-white bg-orange-500 rounded hover:bg-orange-600 transition-colors disabled:bg-gray-400" disabled={!value.trim()}>
                        Save Area
                    </button>
                </div>
            </div>
        </div>
    );
}