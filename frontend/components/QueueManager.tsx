import React from 'react';
import { GenerationState, QueueItem } from '../types';
import { PlayIcon, PauseIcon, TrashIcon, ClockIcon, CheckIcon, XIcon } from './Shared/Icons';

interface QueueManagerProps {
    genState: GenerationState;
    onTogglePause: () => void;
    onClearQueue: () => void;
    onRemoveTask: (taskId: string) => void;
}

export const QueueManager: React.FC<QueueManagerProps> = ({
    genState,
    onTogglePause,
    onClearQueue,
    onRemoveTask
}) => {
    const getStatusIcon = (status: string, isActive: boolean) => {
        if (isActive) return <div className="w-3 h-3 border border-teal-400 border-t-transparent rounded-full animate-spin" />;

        switch (status) {
            case 'completed': return <CheckIcon className="w-4 h-4 text-green-400" />;
            case 'failed': return <XIcon className="w-4 h-4 text-red-400" />;
            case 'processing': return <div className="w-3 h-3 border border-yellow-400 border-t-transparent rounded-full animate-spin" />;
            default: return <ClockIcon className="w-4 h-4 text-gray-400" />;
        }
    };

    const getStatusColor = (status: string, isActive: boolean) => {
        if (isActive) return 'border-teal-500/50 bg-teal-900/20';

        switch (status) {
            case 'completed': return 'border-green-500/30 bg-green-900/10';
            case 'failed': return 'border-red-500/30 bg-red-900/10';
            case 'processing': return 'border-yellow-500/30 bg-yellow-900/10';
            default: return 'border-gray-700 bg-gray-800/50';
        }
    };

    const formatTime = (timestamp?: string) => {
        if (!timestamp) return '--:--';
        return new Date(timestamp).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const getDuration = (start?: string, end?: string) => {
        if (!start) return null;
        const startTime = new Date(start).getTime();
        const endTime = end ? new Date(end).getTime() : Date.now();
        const duration = Math.round((endTime - startTime) / 1000);
        return `${duration}s`;
    };

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h2 className="text-2xl lg:text-3xl font-bold mb-2">Queue Management</h2>
                        <p className="text-gray-400 text-sm">
                            Monitor and control generation queue •
                            <span className="text-teal-400 font-bold mx-1">{genState.queue.length}</span>
                            tasks pending
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={onTogglePause}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all ${genState.isPaused
                                    ? 'bg-green-600 hover:bg-green-500 text-white'
                                    : 'bg-yellow-600 hover:bg-yellow-500 text-white'
                                }`}
                        >
                            {genState.isPaused ? <PlayIcon className="w-4 h-4" /> : <PauseIcon className="w-4 h-4" />}
                            {genState.isPaused ? 'Resume' : 'Pause'}
                        </button>

                        <button
                            onClick={onClearQueue}
                            disabled={genState.queue.length === 0}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                            <TrashIcon className="w-4 h-4" />
                            Clear All
                        </button>
                    </div>
                </div>

                {/* Queue Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-gray-800 rounded-2xl p-4 border border-gray-700">
                        <div className="text-2xl font-bold text-teal-400">{genState.queue.length}</div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider">Pending</div>
                    </div>
                    <div className="bg-gray-800 rounded-2xl p-4 border border-gray-700">
                        <div className="text-2xl font-bold text-yellow-400">
                            {genState.isGenerating ? '1' : '0'}
                        </div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider">Processing</div>
                    </div>
                    <div className="bg-gray-800 rounded-2xl p-4 border border-gray-700">
                        <div className="text-2xl font-bold text-gray-400">
                            {genState.isPaused ? 'PAUSED' : 'ACTIVE'}
                        </div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider">Status</div>
                    </div>
                    <div className="bg-gray-800 rounded-2xl p-4 border border-gray-700">
                        <div className="text-2xl font-bold text-blue-400">AUTO</div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider">Mode</div>
                    </div>
                </div>
            </header>

            {/* Error Display */}
            {genState.error && (
                <div className="mb-6 p-4 bg-red-900/20 border border-red-500/30 rounded-2xl">
                    <div className="flex items-center gap-2 text-red-400 font-bold mb-1">
                        <XIcon className="w-4 h-4" />
                        Queue Error
                    </div>
                    <p className="text-red-300 text-sm">{genState.error}</p>
                </div>
            )}

            {/* Queue List */}
            <div className="space-y-3">
                {genState.queue.length === 0 ? (
                    <div className="text-center py-20">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-800 flex items-center justify-center">
                            <ClockIcon className="w-8 h-8 text-gray-600" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-400 mb-2">Queue is Empty</h3>
                        <p className="text-gray-500 text-sm">Add scenes to batch generation to see tasks here</p>
                    </div>
                ) : (
                    genState.queue.map((task, index) => {
                        const isActive = genState.isGenerating && genState.currentSceneId === task.sceneSnapshot.id && index === 0;

                        return (
                            <div
                                key={task.id}
                                className={`p-4 rounded-2xl border transition-all ${getStatusColor(task.status, isActive)}`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4 flex-1">
                                        <div className="flex items-center gap-2">
                                            {getStatusIcon(task.status, isActive)}
                                            <span className="text-xs font-bold text-gray-500">#{index + 1}</span>
                                        </div>

                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <h4 className="font-bold text-white">{task.sceneSnapshot.name}</h4>
                                                <span className="text-xs px-2 py-1 bg-gray-700 rounded-full text-gray-300">
                                                    {task.profileSnapshot.name}
                                                </span>
                                                {task.shotSnapshot.shot_id && (
                                                    <span className="text-xs px-2 py-1 bg-blue-700 rounded-full text-blue-200">
                                                        Bundle: {task.shotSnapshot.shot_id}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-4 text-xs text-gray-400">
                                                <span className="text-white font-medium">{task.shotSnapshot.role} - {task.shotSnapshot.shot_type}</span>
                                                {task.outfitSnapshot ? (
                                                    <span className="text-purple-400" title={task.outfitSnapshot.outfit_override}>🎨 Custom Outfit</span>
                                                ) : (
                                                    <span className="text-gray-500">👔 Default Outfit</span>
                                                )}
                                                <span>•</span>
                                                <span>{formatTime(task.created_at)}</span>
                                                {task.startedAt && (
                                                    <>
                                                        <span>•</span>
                                                        <span>Started: {formatTime(task.startedAt)}</span>
                                                    </>
                                                )}
                                                {getDuration(task.startedAt, task.completedAt) && (
                                                    <>
                                                        <span>•</span>
                                                        <span className="text-teal-400">
                                                            {getDuration(task.startedAt, task.completedAt)}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => onRemoveTask(task.id)}
                                        disabled={isActive}
                                        className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                        title="Remove from queue"
                                    >
                                        <XIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};