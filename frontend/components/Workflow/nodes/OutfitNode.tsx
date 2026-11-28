import React, { useState, useEffect } from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { persistenceService } from '../../../services/persistenceService';
import { SearchableSelect } from '../../Shared/SearchableSelect';

interface OutfitNodeData {
  outfitId?: string;
  outfitImageUrl?: string;
  onChange: (outfitId: string, imageUrl: string) => void;
}

export function OutfitNode({ data }: NodeProps<OutfitNodeData>) {
  const [outfits, setOutfits] = useState<any[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

  useEffect(() => {
    const loadData = async () => {
      const loaded = await persistenceService.loadOutfits();
      const sorted = (loaded || []).sort((a, b) => a.name.localeCompare(b.name));
      setOutfits(sorted);

      const { outfits: thumbs } = await persistenceService.getAllThumbnails();
      setThumbnails(thumbs);
    };
    loadData();
  }, []);

  const selectedOutfit = outfits.find(o => o.id === data.outfitId);
  const thumbnail = data.outfitId ? thumbnails[data.outfitId] : null;

  return (
    <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 w-[300px] relative group">
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-teal-500" />
      <div className="text-xs font-bold text-teal-400 mb-2">OUTFIT</div>
      <div className="nodrag">
        <SearchableSelect
          options={outfits.map(o => ({
            label: o.name,
            value: o.id,
            thumbnail: thumbnails[o.id]
          }))}
          value={data.outfitId || ''}
          onChange={(value) => {
            const outfit = outfits.find(o => o.id === value);
            data.onChange(value, outfit?.outfit_override || outfit?.description || '');
          }}
          placeholder="Select Outfit"
        />
      </div>
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-teal-500" />
    </div>
  );
}