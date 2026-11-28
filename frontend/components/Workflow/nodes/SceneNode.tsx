import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { SearchableSelect } from '../../Shared/SearchableSelect';
import { persistenceService } from '../../../services/persistenceService';
import { useState, useEffect } from 'react';

interface SceneNodeData {
  sceneId?: string;
  scenes: any[];
  onChange: (sceneId: string) => void;
}

export function SceneNode({ data }: NodeProps<SceneNodeData>) {
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

  useEffect(() => {
    persistenceService.getAllThumbnails().then(({ scenes }) => {
      setThumbnails(scenes);
    });
  }, []);

  return (
    <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 w-[300px] relative group">
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-teal-500" />
      <div className="text-xs font-bold text-teal-400 mb-2">SCENE</div>
      <div className="nodrag">
        <SearchableSelect
          options={data.scenes?.sort((a, b) => a.name.localeCompare(b.name)).map(s => ({
            label: s.name,
            value: s.id,
            thumbnail: thumbnails[s.id]
          })) || []}
          value={data.sceneId || ''}
          onChange={data.onChange}
          placeholder="Select Scene"
        />
      </div>
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-teal-500" />
    </div>
  );
}