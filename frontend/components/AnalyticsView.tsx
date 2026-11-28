import React, { useEffect, useState, useCallback, useRef } from 'react';
import { GenerationState, TrackingLog } from '../types';
import { persistenceService } from '../services/persistenceService';
import { IS_QUEUE_ONLY } from '../services/authService';

interface AnalyticsViewProps {
  genState: GenerationState;
  onRefreshQueue: () => Promise<void>;
  onTogglePause: () => void;
  onClearQueue: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  genState,
  onRefreshQueue,
  onTogglePause,
  onClearQueue,
}) => {
  const [logs, setLogs] = useState<TrackingLog[]>([]);
  const [totalGenerated, setTotalGenerated] = useState(0);
  const [loading, setLoading] = useState(true);
  const refreshQueueRef = useRef(onRefreshQueue);
  refreshQueueRef.current = onRefreshQueue;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [trackingLogs, count] = await Promise.all([
        persistenceService.loadTrackingLogs(50),
        persistenceService.getGeneratedCount(),
      ]);
      setLogs(trackingLogs);
      setTotalGenerated(count);
      await refreshQueueRef.current();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const successCount = logs.filter(l => l.status === 'success').length;
  const failedCount = logs.filter(l => l.status === 'failed').length;
  const successRate = logs.length > 0 ? Math.round((successCount / logs.length) * 100) : 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Queue &amp; Usage Analytics</h2>
          <p className="text-sm text-gray-400">
            Execution Mode: <span className="text-teal-400 font-semibold">{IS_QUEUE_ONLY ? 'Server-Side AI Worker (Queue-Only)' : 'Direct Browser Mode'}</span>
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-xs font-bold text-teal-400 rounded-xl"
        >
          {loading ? 'Refreshing...' : '↻ Refresh'}
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-5">
          <div className="text-xs font-bold uppercase text-gray-400">Total Generated</div>
          <div className="text-3xl font-black text-teal-400 mt-1">{totalGenerated}</div>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-5">
          <div className="text-xs font-bold uppercase text-gray-400">Queue Pending</div>
          <div className="text-3xl font-black text-blue-400 mt-1">{genState.queue.length}</div>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-5">
          <div className="text-xs font-bold uppercase text-gray-400">Recent Success Rate</div>
          <div className="text-3xl font-black text-emerald-400 mt-1">{successRate}%</div>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-5">
          <div className="text-xs font-bold uppercase text-gray-400">Recent Failures</div>
          <div className="text-3xl font-black text-red-400 mt-1">{failedCount}</div>
        </div>
      </div>

      <div className="bg-gray-800 border border-gray-700 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-white">Active Queue ({genState.queue.length})</h3>
          <div className="flex gap-2">
            <button
              onClick={onTogglePause}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${genState.isPaused ? 'bg-emerald-600 text-white' : 'bg-yellow-600/20 text-yellow-400 border border-yellow-500/30'}`}
            >
              {genState.isPaused ? '▶ Resume Queue' : '⏸ Pause Queue'}
            </button>
            <button
              onClick={onClearQueue}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-900/30 hover:bg-red-700 text-red-300 border border-red-500/30"
            >
              Clear All
            </button>
          </div>
        </div>

        {genState.queue.length === 0 ? (
          <div className="text-sm text-gray-500 py-6 text-center">Queue is empty.</div>
        ) : (
          <div className="divide-y divide-gray-700/70 max-h-64 overflow-y-auto">
            {genState.queue.map(item => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-xs gap-4">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {item.sceneSnapshot?.name || item.sceneId} — {item.shotSnapshot?.role || item.shot?.role || 'Shot'}
                  </div>
                  <div className="text-gray-400 font-mono text-[11px]">{item.id}</div>
                </div>
                <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${item.status === 'processing' ? 'bg-yellow-500/20 text-yellow-300' : 'bg-blue-500/20 text-blue-300'}`}>
                  {item.status || 'pending'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-gray-800 border border-gray-700 rounded-2xl p-5 space-y-3">
        <h3 className="text-lg font-bold text-white">Recent Generation Logs (Last 50)</h3>
        {logs.length === 0 ? (
          <div className="text-sm text-gray-500 py-6 text-center">No tracking logs recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-gray-400 border-b border-gray-700">
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Scene</th>
                  <th className="py-2 pr-4">Shot</th>
                  <th className="py-2 pr-4">Profile</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700/50">
                {logs.map((log, i) => (
                  <tr key={log.id || i} className="text-gray-300">
                    <td className="py-2 pr-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${log.status === 'success' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2 pr-4 font-mono">{log.scene_id}</td>
                    <td className="py-2 pr-4">{log.shot_name}</td>
                    <td className="py-2 pr-4 font-mono">{log.profile_id}</td>
                    <td className="py-2 text-gray-400">{log.time_done || log.time_created}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
