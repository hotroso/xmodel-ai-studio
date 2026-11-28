import React from 'react';

// Helper component for labels
export const Label: React.FC<{ children: React.ReactNode; vi: string }> = ({ children, vi }) => (
    <div className="flex flex-col mb-1">
        <span className="text-[10px] font-bold text-teal-400 uppercase tracking-wider">{children}</span>
        <span className="text-[9px] text-gray-500 uppercase tracking-tighter -mt-1">{vi}</span>
    </div>
);

export const Section: React.FC<{ title: string; vi: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, vi, icon, children }) => {
    return (
        <div className="bg-gray-800 p-6 rounded-2xl border border-gray-700 transition-all hover:border-gray-600 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-gray-900 rounded-lg">{icon}</div>
                <div>
                    <h3 className="text-xl font-bold leading-none">{title}</h3>
                    <p className="text-xs text-gray-500 mt-1 uppercase tracking-widest">{vi}</p>
                </div>
            </div>
            {children}
        </div>
    );
};

export function InputGroup({ label, vi, value, onChange }: { label: string; vi: string; value: string; onChange: (v: string) => void }) {
    return (
        <div className="bg-gray-900/50 p-4 rounded-2xl border border-gray-700/50">
            <Label vi={vi}>{label}</Label>
            <textarea value={value} onChange={e => onChange(e.target.value)} rows={2} className="w-full bg-transparent border-b border-gray-700 py-1 text-sm text-gray-200 focus:border-teal-500 outline-none resize-none" />
        </div>
    );
}

export function FormInput({ label, vi, name, defaultValue, placeholder, required, isTextArea, ...props }: any) {
    const InputComponent = isTextArea ? 'textarea' : 'input';
    return (
        <div className="flex flex-col gap-2">
            <div className="flex justify-between items-end px-1">
                <label className="text-[10px] font-black text-teal-400 uppercase tracking-widest">{label}</label>
                <span className="text-[8px] text-gray-500 uppercase font-bold">{vi}</span>
            </div>
            <InputComponent
                name={name}
                defaultValue={defaultValue}
                placeholder={placeholder}
                required={required}
                rows={isTextArea ? 3 : undefined}
                className={`w-full bg-gray-900 border border-gray-700 rounded-2xl px-5 py-3 lg:py-4 text-sm text-gray-200 focus:border-teal-500 outline-none ${isTextArea ? 'resize-none' : ''}`}
                {...props}
            />
        </div>
    );
}
