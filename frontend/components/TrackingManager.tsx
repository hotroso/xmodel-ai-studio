import React, { useEffect, useState } from 'react';
import { persistenceService } from '../services/persistenceService';
import { Toast } from './Shared/Toast';

interface TrackingManagerProps {
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

interface TrackingLog {
    tracking_id: string;
    time_created: string;
    time_done: string;
    status: 'success' | 'failed';
    scene_id: string;
    shot_name: string;
    profile_id: string;
    error_message?: string;
}

interface MergedTrackingData {
    trackingId: string;
    name: string;
    logs: TrackingLog[];
    totalCalls: number;
    successCalls: number;
    failedCalls: number;
    lastActive: string;
    dateLabel: string; // "Today" or "Yesterday"
}

export const TrackingManager: React.FC<TrackingManagerProps> = ({ addToast }) => {
    const [data, setData] = useState<MergedTrackingData[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState("");

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const today = new Date();
            const yesterday = new Date();
            yesterday.setDate(today.getDate() - 1);

            const [logsToday, logsYesterday, infos] = await Promise.all([
                persistenceService.loadTrackingLogs(today),
                persistenceService.loadTrackingLogs(yesterday),
                persistenceService.loadTrackingInfos()
            ]);

            const processLogs = (logs: TrackingLog[], dateLabel: string): MergedTrackingData[] => {
                const grouped: Record<string, TrackingLog[]> = {};
                logs.forEach(log => {
                    if (!log.tracking_id) return;
                    if (!grouped[log.tracking_id]) grouped[log.tracking_id] = [];
                    grouped[log.tracking_id].push(log);
                });

                return Object.keys(grouped).map(tid => {
                    const groupLogs = grouped[tid].sort((a, b) => new Date(b.time_created).getTime() - new Date(a.time_created).getTime());
                    return {
                        trackingId: tid,
                        name: infos[tid] || "Unknown Name",
                        logs: groupLogs,
                        totalCalls: groupLogs.length,
                        successCalls: groupLogs.filter(l => l.status === 'success').length,
                        failedCalls: groupLogs.filter(l => l.status === 'failed').length,
                        lastActive: groupLogs[0]?.time_created || "",
                        dateLabel: dateLabel
                    };
                });
            };

            const dataToday = processLogs(logsToday || [], "Today");
            const dataYesterday = processLogs(logsYesterday || [], "Yesterday");

            // Combine and sort by last usage
            const merged = [...dataToday, ...dataYesterday].sort((a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime());

            setData(merged);
        } catch (e) {
            console.error(e);
            addToast("Lỗi tải dữ liệu tracking", 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleStartEdit = (item: MergedTrackingData) => {
        setEditingId(item.trackingId);
        setEditName(item.name);
    };

    const handleSaveName = async () => {
        if (!editingId) return;
        try {
            await persistenceService.saveTrackingInfo(editingId, editName);
            setData(prev => prev.map(p => p.trackingId === editingId ? { ...p, name: editName } : p));
            setEditingId(null);
            addToast("Đã cập nhật tên", 'success');
        } catch (e) {
            addToast("Lỗi lưu tên", 'error');
        }
    };

    if (loading) return <div className="text-white p-8 text-center">Loading Tracking Data...</div>;

    return (
        <div className="p-4 md:p-8 text-gray-200 overflow-x-hidden">
            <h1 className="text-2xl font-bold mb-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col md:flex-row md:items-baseline gap-1 md:gap-2">
                    <span>Tracking Manager</span>
                    <span className="text-sm font-normal text-gray-400">(Yesterday & Today)</span>
                </div>
                <button onClick={loadData} className="text-sm bg-gray-800 hover:bg-gray-700 px-4 py-2 w-full md:w-auto rounded-lg transition-colors border border-gray-700">Refresh</button>
            </h1>

            <div className="grid gap-4 md:gap-6">
                {data.map(item => (
                    <div key={item.trackingId} className="bg-gray-800 rounded-xl p-3 md:p-6 border border-gray-700 shadow-sm overflow-hidden">
                        <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-4">
                            <div className="flex items-center gap-4 w-full md:w-auto">
                                <div className="w-10 h-10 md:w-12 md:h-12 bg-teal-900/50 rounded-full flex items-center justify-center text-teal-400 font-bold border border-teal-500/20 shrink-0">
                                    {item.name.charAt(0).toUpperCase()}
                                </div>
                                <div className="flex-1 min-w-0 max-w-full">
                                    <div className="flex items-center gap-2">
                                        {editingId === item.trackingId ? (
                                            <div className="flex items-center gap-2 w-full">
                                                <input
                                                    value={editName}
                                                    onChange={e => setEditName(e.target.value)}
                                                    className="bg-gray-900 border border-gray-600 rounded px-2 py-1 text-sm text-white focus:border-teal-500 outline-none w-full min-w-0"
                                                />
                                                <button onClick={handleSaveName} className="text-green-400 hover:text-green-300 text-xs uppercase font-bold shrink-0">Save</button>
                                                <button onClick={() => setEditingId(null)} className="text-gray-500 hover:text-gray-400 text-xs uppercase font-bold shrink-0">Cancel</button>
                                            </div>
                                        ) : (
                                            <>
                                                <h3 className="font-bold text-base md:text-lg text-white truncate">{item.name}</h3>
                                                <button onClick={() => handleStartEdit(item)} className="text-gray-500 hover:text-teal-400 transition-colors shrink-0">
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                    </svg>
                                                </button>
                                            </>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className={`text-[10px] md:text-xs font-bold px-2 py-0.5 rounded ${item.dateLabel === 'Today' ? 'bg-teal-900/50 text-teal-400 border border-teal-500/30' : 'bg-gray-700/50 text-gray-400 border border-gray-600/30'}`}>
                                            {item.dateLabel}
                                        </span>
                                        <div className="text-[10px] md:text-xs text-gray-400 font-mono break-all">{item.trackingId}</div>
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 w-full md:w-auto bg-gray-900/30 p-3 rounded-lg md:bg-transparent md:p-0 shrink-0">
                                <div className="text-center">
                                    <div className="text-lg md:text-2xl font-bold text-white">{item.totalCalls}</div>
                                    <div className="text-[8px] md:text-[10px] uppercase text-gray-500 font-bold tracking-wider">Total</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-lg md:text-2xl font-bold text-green-400">{item.successCalls}</div>
                                    <div className="text-[8px] md:text-[10px] uppercase text-gray-500 font-bold tracking-wider">Success</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-lg md:text-2xl font-bold text-red-400">{item.failedCalls}</div>
                                    <div className="text-[8px] md:text-[10px] uppercase text-gray-500 font-bold tracking-wider">Failed</div>
                                </div>
                            </div>
                        </div>

                        {/* Recent Logs Preview */}
                        <div className="mt-4 border-t border-gray-700/50 pt-4">
                            <h4 className="text-xs font-bold text-gray-500 uppercase mb-2">Recent Activity</h4>
                            <div className="space-y-2">
                                {item.logs.slice(0, 5).map((log, idx) => (
                                    <div key={idx} className="flex flex-col md:flex-row md:items-center text-sm bg-gray-900/50 p-3 md:p-2 rounded border border-gray-700/50 gap-2 md:gap-0">
                                        <div className="flex items-center gap-2 md:w-32 text-gray-500 text-xs">
                                            <div className={`w-2 h-2 rounded-full ${log.status === 'success' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                                            {new Date(log.time_created).toLocaleTimeString()}
                                        </div>
                                        <div className="flex-1 min-w-0 font-medium text-gray-300 md:ml-3 break-words">{log.shot_name}</div>
                                        {log.error_message && <div className="text-red-400 text-xs md:max-w-xs break-words md:truncate mt-1 md:mt-0" title={log.error_message}>{log.error_message}</div>}
                                    </div>
                                ))}
                                {item.logs.length > 5 && (
                                    <div className="text-center text-xs text-gray-500 pt-1">
                                        + {item.logs.length - 5} more records
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))
                }

                {
                    data.length === 0 && (
                        <div className="text-center py-20 bg-gray-800/50 rounded-xl border border-dashed border-gray-700">
                            <div className="text-gray-500">No tracking data found for yesterday or today.</div>
                        </div>
                    )
                }
            </div>
        </div>
    );
};
