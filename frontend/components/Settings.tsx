import React from 'react';
import { ServiceWorkerDebug } from './ServiceWorkerDebug';

interface SettingsProps {
    currentSchema: string;
    availableSchemas: string[];
    onSchemaChange: (schema: string) => void;
    onNavigate: (tab: 'tracking' | 'queue') => void;
}

export const Settings: React.FC<SettingsProps> = ({ currentSchema, availableSchemas, onSchemaChange, onNavigate }) => {
    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10">
                <h2 className="text-2xl lg:text-3xl font-bold mb-2">Settings</h2>
                <p className="text-gray-400 text-sm">Application configuration and quick access.</p>
            </header>

            <div className="space-y-6 max-w-2xl">
                <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
                    <h3 className="text-lg font-bold mb-4 text-white">Database Schema</h3>
                    <div className="space-y-3">
                        <label className="text-xs text-gray-400 font-bold uppercase block">Current Schema</label>
                        <select 
                            value={currentSchema} 
                            onChange={(e) => onSchemaChange(e.target.value)} 
                            className="w-full bg-gray-900 border border-gray-700 text-white rounded-xl px-4 py-3 focus:ring-teal-500 focus:border-teal-500"
                        >
                            {availableSchemas.map(s => <option key={s} value={s}>{s}</option>)}
                            <option value="new">+ Create New Schema</option>
                        </select>
                        <p className="text-xs text-gray-500">Switch between different database schemas or create a new one.</p>
                    </div>
                </div>

                <ServiceWorkerDebug />

                <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
                    <h3 className="text-lg font-bold mb-4 text-white">Quick Access</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <button 
                            onClick={() => onNavigate('tracking')}
                            className="flex items-center gap-3 p-4 bg-gray-900 hover:bg-gray-700 rounded-xl transition-all border border-gray-700 hover:border-teal-500"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-teal-400">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                            </svg>
                            <div className="text-left">
                                <div className="font-bold text-white">Tracking Stats</div>
                                <div className="text-xs text-gray-400">View usage statistics</div>
                            </div>
                        </button>

                        <button 
                            onClick={() => onNavigate('queue')}
                            className="flex items-center gap-3 p-4 bg-gray-900 hover:bg-gray-700 rounded-xl transition-all border border-gray-700 hover:border-teal-500"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-teal-400">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <div className="text-left">
                                <div className="font-bold text-white">Queue Manager</div>
                                <div className="text-xs text-gray-400">Manage generation queue</div>
                            </div>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
