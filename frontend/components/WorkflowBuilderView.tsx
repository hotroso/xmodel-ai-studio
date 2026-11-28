import React, { useState, useCallback, useEffect } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Connection,
  Edge,
  Node,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { CharacterProfile, Outfit, Scene, Shot, ShotBundle, WorkflowConfig } from '../types';
import { persistenceService } from '../services/persistenceService';

interface WorkflowBuilderViewProps {
  profiles: CharacterProfile[];
  outfits: Outfit[];
  scenes: Scene[];
  shotBundles: ShotBundle[];
  workflows: WorkflowConfig[];
  setWorkflows: React.Dispatch<React.SetStateAction<WorkflowConfig[]>>;
  onEnqueueShots: (scene: Scene, profile: CharacterProfile, shots: Shot[], outfit?: Outfit | null) => number | false;
  addToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const WorkflowBuilderView: React.FC<WorkflowBuilderViewProps> = ({
  profiles,
  outfits,
  scenes,
  shotBundles,
  workflows,
  setWorkflows,
  onEnqueueShots,
  addToast,
}) => {
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(workflows[0]?.id || '');
  const [workflowName, setWorkflowName] = useState(workflows[0]?.name || 'New Studio Workflow');

  const [selectedProfileId, setSelectedProfileId] = useState(profiles[0]?.id || '');
  const [selectedOutfitId, setSelectedOutfitId] = useState(outfits[0]?.id || '');
  const [selectedSceneId, setSelectedSceneId] = useState(scenes[0]?.id || '');
  const [selectedBundleId, setSelectedBundleId] = useState(shotBundles[0]?.id || '');

  const buildGraphFromSelection = useCallback((): { nodes: Node[]; edges: Edge[] } => {
    const profile = profiles.find(p => p.id === selectedProfileId) || profiles[0];
    const outfit = outfits.find(o => o.id === selectedOutfitId);
    const scene = scenes.find(s => s.id === selectedSceneId) || scenes[0];
    const bundle = shotBundles.find(b => b.id === selectedBundleId) || shotBundles[0];

    const nodeStyle = {
      background: '#1f2937',
      color: '#f9fafb',
      border: '1px solid #14b8a6',
      borderRadius: '12px',
      padding: '10px 14px',
      fontSize: '12px',
      fontWeight: 600,
    };

    const nodes: Node[] = [
      {
        id: 'n_profile',
        position: { x: 40, y: 120 },
        data: { label: `Actor: ${profile?.name || 'None'}`, entityType: 'profile', entityId: profile?.id || '' },
        style: nodeStyle,
      },
      {
        id: 'n_outfit',
        position: { x: 300, y: 40 },
        data: { label: `Outfit: ${outfit?.name || 'Default Base Outfit'}`, entityType: 'outfit', entityId: outfit?.id || '' },
        style: { ...nodeStyle, border: '1px solid #8b5cf6' },
      },
      {
        id: 'n_scene',
        position: { x: 300, y: 200 },
        data: { label: `Scene: ${scene?.name || 'None'}`, entityType: 'scene', entityId: scene?.id || '' },
        style: { ...nodeStyle, border: '1px solid #3b82f6' },
      },
      {
        id: 'n_bundle',
        position: { x: 580, y: 120 },
        data: { label: `Bundle: ${bundle?.name || 'None'} (${bundle?.shots?.length || 0} shots)`, entityType: 'bundle', entityId: bundle?.id || '' },
        style: { ...nodeStyle, border: '1px solid #f59e0b' },
      },
    ];

    const edges: Edge[] = [
      { id: 'e1', source: 'n_profile', target: 'n_outfit', animated: true },
      { id: 'e2', source: 'n_profile', target: 'n_scene', animated: true },
      { id: 'e3', source: 'n_outfit', target: 'n_bundle', animated: true },
      { id: 'e4', source: 'n_scene', target: 'n_bundle', animated: true },
    ];
    return { nodes, edges };
  }, [profiles, outfits, scenes, shotBundles, selectedProfileId, selectedOutfitId, selectedSceneId, selectedBundleId]);

  const initialGraph = workflows[0]
    ? { nodes: workflows[0].nodes || [], edges: workflows[0].edges || [] }
    : buildGraphFromSelection();

  const [nodes, setNodes, onNodesChange] = useNodesState(initialGraph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialGraph.edges);

  useEffect(() => {
    if (!selectedWorkflowId && workflows.length > 0) {
      setSelectedWorkflowId(workflows[0].id);
      setWorkflowName(workflows[0].name);
      setNodes(workflows[0].nodes || []);
      setEdges(workflows[0].edges || []);
    }
  }, [workflows, selectedWorkflowId, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const handleLoadWorkflow = (id: string) => {
    setSelectedWorkflowId(id);
    const wf = workflows.find(w => w.id === id);
    if (wf) {
      setWorkflowName(wf.name);
      setNodes(wf.nodes || []);
      setEdges(wf.edges || []);
    }
  };

  const handleApplySelectionToGraph = () => {
    const graph = buildGraphFromSelection();
    setNodes(graph.nodes);
    setEdges(graph.edges);
  };

  const handleSaveWorkflow = async () => {
    const id = selectedWorkflowId || `wf_${Date.now()}`;
    const wf: WorkflowConfig = {
      id,
      name: workflowName.trim() || 'Untitled Workflow',
      nodes,
      edges,
      updated_at: new Date().toISOString(),
    };
    try {
      await persistenceService.saveWorkflow(wf);
      setWorkflows(prev =>
        prev.some(w => w.id === wf.id) ? prev.map(w => (w.id === wf.id ? wf : w)) : [wf, ...prev]
      );
      setSelectedWorkflowId(wf.id);
      addToast('Saved workflow to MongoDB', 'success');
    } catch (err: any) {
      addToast(`Failed to save workflow: ${err.message}`, 'error');
    }
  };

  const handleNewWorkflow = () => {
    setSelectedWorkflowId('');
    setWorkflowName(`Workflow ${workflows.length + 1}`);
    handleApplySelectionToGraph();
  };

  const handleRunWorkflow = () => {
    const profileNode = nodes.find(n => n.data?.entityType === 'profile');
    const outfitNode = nodes.find(n => n.data?.entityType === 'outfit');
    const sceneNode = nodes.find(n => n.data?.entityType === 'scene');
    const bundleNode = nodes.find(n => n.data?.entityType === 'bundle');

    const profile = profiles.find(p => p.id === (profileNode?.data?.entityId || selectedProfileId));
    const outfit = outfits.find(o => o.id === (outfitNode?.data?.entityId || selectedOutfitId)) || null;
    const scene = scenes.find(s => s.id === (sceneNode?.data?.entityId || selectedSceneId));
    const bundle = shotBundles.find(b => b.id === (bundleNode?.data?.entityId || selectedBundleId));

    if (!profile || !scene) {
      addToast('Select a valid Profile and Scene first', 'error');
      return;
    }

    const shots = bundle?.shots?.length ? bundle.shots : scene.shots || [];
    const count = onEnqueueShots(scene, profile, shots, outfit);
    if (count === false) {
      addToast('No shots found in selected bundle or scene', 'error');
    } else {
      addToast(`Enqueued ${count} shots from workflow "${workflowName}"`, 'success');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Workflow Studio</h2>
          <p className="text-sm text-gray-400">Visually connect Actor → Outfit → Scene → Shot Bundle and batch enqueue to AI Worker</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedWorkflowId}
            onChange={e => handleLoadWorkflow(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-xs text-white"
          >
            <option value="">-- Unsaved Workflow --</option>
            {workflows.map(w => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <input
            type="text"
            value={workflowName}
            onChange={e => setWorkflowName(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-xs text-white"
            placeholder="Workflow name"
          />
          <button onClick={handleNewWorkflow} className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-xs font-bold text-white rounded-xl">
            New
          </button>
          <button onClick={handleSaveWorkflow} className="px-4 py-2 bg-gray-700 hover:bg-teal-600 text-xs font-bold text-white rounded-xl">
            Save
          </button>
          <button onClick={handleRunWorkflow} className="px-4 py-2 bg-teal-500 hover:bg-teal-600 text-xs font-bold text-gray-950 rounded-xl shadow-lg shadow-teal-500/20">
            ▶ Run &amp; Enqueue
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-gray-800 border border-gray-700 rounded-2xl p-4 items-end">
        <div>
          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Actor</label>
          <select value={selectedProfileId} onChange={e => setSelectedProfileId(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-2 text-xs text-white">
            {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Outfit</label>
          <select value={selectedOutfitId} onChange={e => setSelectedOutfitId(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-2 text-xs text-white">
            <option value="">(Default Base Outfit)</option>
            {outfits.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Scene</label>
          <select value={selectedSceneId} onChange={e => setSelectedSceneId(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-2 text-xs text-white">
            {scenes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Shot Bundle</label>
          <select value={selectedBundleId} onChange={e => setSelectedBundleId(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-2 text-xs text-white">
            {shotBundles.map(b => <option key={b.id} value={b.id}>{b.name} ({b.shots.length})</option>)}
          </select>
        </div>
        <button
          onClick={handleApplySelectionToGraph}
          className="px-3 py-2 bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/40 text-teal-300 text-xs font-bold rounded-lg"
        >
          Update Graph Nodes
        </button>
      </div>

      <div className="h-[480px] bg-gray-950 border border-gray-700 rounded-2xl overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          fitView
        >
          <Background color="#374151" gap={20} />
          <Controls />
          <MiniMap nodeColor="#14b8a6" maskColor="rgba(17, 24, 39, 0.7)" />
        </ReactFlow>
      </div>
    </div>
  );
};
