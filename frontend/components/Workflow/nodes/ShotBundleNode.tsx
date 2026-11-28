import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { SearchableSelect } from '../../Shared/SearchableSelect';
import { persistenceService } from '../../../services/persistenceService';
import { useState, useEffect } from 'react';

interface ShotBundleNodeData {
  bundleId?: string;
  shotBundles: any[];
  onChange: (bundleId: string) => void;
}

export function ShotBundleNode({ data }: NodeProps<ShotBundleNodeData>) {
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

  useEffect(() => {
    persistenceService.getAllThumbnails().then(({ bundles }) => {
      setThumbnails(bundles);
    });
  }, []);

  return (
    <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 w-[300px] relative group">
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-teal-500" />
      <div className="text-xs font-bold text-teal-400 mb-2">SHOT BUNDLE</div>
      <div className="nodrag">
        <SearchableSelect
          options={data.shotBundles?.sort((a, b) => a.name.localeCompare(b.name)).map(b => ({
            label: b.name,
            value: b.id,
            subLabel: `${b.shots?.length || 0} shots`,
            thumbnail: thumbnails[b.id]
          })) || []}
          value={data.bundleId || ''}
          onChange={data.onChange}
          placeholder="Select Bundle"
        />
      </div>
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-teal-500" />
    </div>
  );
}