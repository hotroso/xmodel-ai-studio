
import React from 'react';
// Separate type and component imports to fix "no exported member" errors
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';

interface OutputNodeData {
  status?: 'idle' | 'generating' | 'success' | 'error';
  onGenerate: () => void;
  taskCount?: number;
}

export function OutputNode({ data }: NodeProps<OutputNodeData>) {
  const status = data.status || 'idle';

  return (
    <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 min-w-[200px] relative group">
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-teal-500" />
      <div className="text-xs font-bold text-teal-400 mb-2">OUTPUT</div>
      
      <button
        onClick={data.onGenerate}
        disabled={status === 'generating'}
        className={`w-full py-2 px-4 rounded font-bold text-sm transition-all ${
          status === 'generating' 
            ? 'bg-gray-600 text-gray-400 cursor-not-allowed' 
            : status === 'success'
            ? 'bg-green-600 hover:bg-green-500 text-white'
            : status === 'error'
            ? 'bg-red-600 hover:bg-red-500 text-white'
            : 'bg-teal-600 hover:bg-teal-500 text-white'
        }`}
      >
        {status === 'generating' ? 'Adding...' : status === 'success' ? 'Added ✓' : status === 'error' ? 'Error' : `Add to Queue${data.taskCount ? ` (${data.taskCount})` : ''}`}
      </button>
    </div>
  );
}
