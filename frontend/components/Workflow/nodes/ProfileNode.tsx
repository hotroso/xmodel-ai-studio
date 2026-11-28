import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { SearchableSelect } from '../../Shared/SearchableSelect';

interface ProfileNodeData {
  profileId?: string;
  profiles: any[];
  onChange: (profileId: string) => void;
}

export function ProfileNode({ data }: NodeProps<ProfileNodeData>) {
  return (
    <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 w-[200px] relative group">
      <div className="text-xs font-bold text-teal-400 mb-2">CHARACTER PROFILE</div>
      <div className="nodrag">
        <SearchableSelect
          options={data.profiles?.map(p => ({ label: p.name, value: p.id })) || []}
          value={data.profileId || ''}
          onChange={data.onChange}
          placeholder="Select Profile"
        />
      </div>
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-teal-500" />
    </div>
  );
}