import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { SearchIcon } from './Icons';

interface Option {
    label: string;
    value: string;
    subLabel?: string;
    thumbnail?: string;
    fallbackImage?: string;
}

interface SearchableSelectProps {
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
    options,
    value,
    onChange,
    placeholder = "Select an option...",
    className = ""
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");
    const wrapperRef = useRef<HTMLDivElement>(null);

    const searchInputRef = useRef<HTMLInputElement>(null);
    const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });

    useLayoutEffect(() => {
        if (isOpen && wrapperRef.current) {
            const rect = wrapperRef.current.getBoundingClientRect();
            setCoords({
                top: rect.bottom,
                left: rect.left,
                width: Math.max(rect.width, 300) // Enforce min-width of 300px
            });
        }
    }, [isOpen]);

    const selectedOption = options.find(o => o.value === value);

    // Event listener removed in favor of backdrop
    useEffect(() => {
        // cleanup if needed
    }, []);

    useEffect(() => {
        if (isOpen && searchInputRef.current) {
            searchInputRef.current.focus();
        }
        if (!isOpen) {
            setSearch(""); // Reset search on close
        }
    }, [isOpen]);

    const filteredOptions = options.filter(option =>
        option.label.toLowerCase().includes(search.toLowerCase()) ||
        (option.subLabel && option.subLabel.toLowerCase().includes(search.toLowerCase()))
    );

    return (
        <div className={`relative ${className}`} ref={wrapperRef}>
            {/* Trigger Button */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-left text-gray-200 focus:border-teal-500 outline-none flex justify-between items-start gap-2 transition-all hover:bg-gray-900/80"
            >
                <span className={`flex-1 break-words flex items-center gap-3 ${selectedOption ? "text-gray-200" : "text-gray-500"}`}>
                    {selectedOption?.thumbnail && (
                        <img src={selectedOption.thumbnail} alt="" className="w-8 h-8 rounded object-cover bg-gray-800" />
                    )}
                    <div className="flex flex-col text-left">
                        <span>{selectedOption ? selectedOption.label : placeholder}</span>
                        {selectedOption?.subLabel && <span className="text-[10px] text-gray-500 uppercase font-bold">{selectedOption.subLabel}</span>}
                    </div>
                </span>
                <span className="text-gray-500 flex-shrink-0 mt-0.5">
                    <svg className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                </span>
            </button>

            {/* Portal Dropdown Menu & Backdrop */}
            {isOpen && coords.width > 0 && createPortal(
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 z-[9999]"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                        }}
                    />

                    {/* Menu */}
                    <div
                        className="fixed z-[10000] bg-gray-800 border border-gray-700 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100 origin-top"
                        style={{
                            top: `${coords.top + 8}px`,
                            left: `${coords.left}px`,
                            width: `${coords.width}px`
                        }}
                        onWheel={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        {/* Search Input */}
                        <div className="p-2 border-b border-gray-700 bg-gray-800 sticky top-0">
                            <div className="relative">
                                <SearchIcon className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    className="w-full bg-gray-900 border border-gray-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-500 focus:border-teal-500 outline-none"
                                    placeholder="Search..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    autoFocus
                                />
                            </div>
                        </div>

                        {/* Options List */}
                        <div className="max-h-60 overflow-y-auto custom-scrollbar p-1 nowheel" onWheel={(e) => e.stopPropagation()}>
                            {filteredOptions.length > 0 ? (
                                filteredOptions.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => {
                                            onChange(option.value);
                                            setIsOpen(false);
                                        }}
                                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex justify-between items-center group ${option.value === value
                                            ? 'bg-teal-500/20 text-teal-400'
                                            : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            {option.thumbnail && (
                                                <img
                                                    src={option.thumbnail}
                                                    alt=""
                                                    className="w-10 h-10 rounded object-cover bg-gray-900 border border-gray-700"
                                                    onError={(e) => {
                                                        if (option.fallbackImage && e.currentTarget.src !== option.fallbackImage) {
                                                            e.currentTarget.src = option.fallbackImage;
                                                        }
                                                    }}
                                                />
                                            )}
                                            <div className="flex flex-col">
                                                <span>{option.label}</span>
                                                {option.subLabel && (
                                                    <span className={`text-[10px] uppercase font-bold ${option.value === value ? 'text-teal-500/70' : 'text-gray-600 group-hover:text-gray-500'
                                                        }`}>
                                                        {option.subLabel}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                ))
                            ) : (
                                <div className="px-4 py-8 text-center text-sm text-gray-500">
                                    No results found.
                                </div>
                            )}
                        </div>
                    </div>
                </>,
                document.body
            )}
        </div>
    );
};
