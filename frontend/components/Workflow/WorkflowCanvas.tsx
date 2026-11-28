
import React, { useCallback, useState } from 'react';
// Corrected imports for reactflow v11+ to handle potential named export resolution issues
import ReactFlow, {
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  MiniMap,
} from 'reactflow';
import type {
  Node,
  Edge,
  Connection,
  NodeProps,
} from 'reactflow';

import { ProfileNode } from './nodes/ProfileNode';
import { SceneNode } from './nodes/SceneNode';
import { OutfitNode } from './nodes/OutfitNode';
import { ShotBundleNode } from './nodes/ShotBundleNode';
import { OutputNode } from './nodes/OutputNode';
import { persistenceService } from '../../services/persistenceService';
import { Outfit, Scene, Shot } from "../../types";

const nodeTypes = {
  profile: ProfileNode,
  scene: SceneNode,
  outfit: OutfitNode,
  shotBundle: ShotBundleNode,
  output: OutputNode,
};

interface WorkflowCanvasProps {
  profiles: any[];
  scenes: any[];
  shotBundles: any[];
  outfits: Outfit[],
  activeProfile: any;
  userName: string;
  addToQueue: (scene: Scene, shots: Shot[], outfit: Outfit) => Promise<number | false>;
  addToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export function WorkflowCanvas({ profiles, scenes, shotBundles, outfits, activeProfile, userName,
  addToQueue, addToast }: WorkflowCanvasProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [nodeIdCounter, setNodeIdCounter] = useState(1);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [currentWorkflowId, setCurrentWorkflowId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [workflowName, setWorkflowName] = useState('');
  const [workflowDescription, setWorkflowDescription] = useState('');
  const executingRef = React.useRef<Set<string>>(new Set());
  const nodesRef = React.useRef(nodes);
  const edgesRef = React.useRef(edges);

  // Keep refs in sync
  React.useEffect(() => {
    nodesRef.current = nodes;
    edgesRef.current = edges;
  }, [nodes, edges]);

  // Load workflows on mount
  React.useEffect(() => {
    const loadWorkflows = async () => {
      const loaded = await persistenceService.loadWorkflows();
      setWorkflows(loaded);
    };
    loadWorkflows();
  }, []);

  const onConnect = useCallback(
    (params: Connection) => {
      // Validate connection rules
      const sourceNode = nodes.find(n => n.id === params.source);
      const targetNode = nodes.find(n => n.id === params.target);

      if (!sourceNode || !targetNode) return;

      const validConnections: Record<string, string[]> = {
        profile: ['scene'],
        scene: ['shotBundle'],
        shotBundle: ['output', 'outfit'],
        outfit: ['output'],
      };

      const allowedTargets = validConnections[sourceNode.type || ''];
      if (!allowedTargets || !allowedTargets.includes(targetNode.type || '')) {
        addToast('Invalid connection! Check workflow rules', 'error');
        return;
      }

      setEdges((eds) => addEdge(params, eds));
    },
    [setEdges, nodes, addToast]
  );

  const updateNodeData = useCallback((nodeId: string, newData: any) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === nodeId) {
          return { ...node, data: { ...node.data, ...newData } };
        }
        return node;
      })
    );
  }, [setNodes]);

  const addNode = (type: string) => {
    const id = `${type}_${nodeIdCounter}`;
    setNodeIdCounter(nodeIdCounter + 1);

    const baseData: any = {};

    if (type === 'profile') {
      baseData.profiles = profiles;
      baseData.onChange = (profileId: string) => updateNodeData(id, { profileId });
    } else if (type === 'scene') {
      baseData.scenes = scenes;
      baseData.onChange = (sceneId: string) => updateNodeData(id, { sceneId });
    } else if (type === 'outfit') {
      baseData.onChange = (outfitId: string, imageUrl: string) =>
        updateNodeData(id, { outfitId, outfitImageUrl: imageUrl });
    } else if (type === 'shotBundle') {
      baseData.shotBundles = shotBundles;
      baseData.onChange = (bundleId: string) => updateNodeData(id, { bundleId });
    } else if (type === 'output') {
      const executeOnce = (id: string) => {
        if (executingRef.current.has(id)) {
          console.log('⏭️ Already executing, skipping...');
          return;
        }
        console.log('🎯 Generate button clicked for:', id);
        executeGeneration(id);
      };
      baseData.onGenerate = () => executeOnce(id);
      baseData.taskCount = 0;
    }

    const newNode: Node = {
      id,
      type,
      position: { x: Math.random() * 400 + 100, y: Math.random() * 300 + 100 },
      data: baseData,
    };

    console.log('➕ Adding node:', newNode);
    setNodes((nds) => [...nds, newNode]);
  };

  const executeGeneration = React.useCallback(async (outputNodeId: string) => {
    // Prevent duplicate execution
    if (executingRef.current.has(outputNodeId)) {
      console.log('⏭️ Already executing, skipping...');
      return;
    }
    executingRef.current.add(outputNodeId);
    console.log('🔒 Execution locked for:', outputNodeId);

    // Immediately update status to prevent re-clicks
    updateNodeData(outputNodeId, { status: 'generating' });

    try {
      // Get current nodes and edges from refs
      const currentNodes = nodesRef.current;
      const currentEdges = edgesRef.current;

      // Find all (scene, bundle, outfit) triples connected to this output
      const triples = collectSceneBundleOutfitTriples(outputNodeId, currentNodes, currentEdges);
      console.log('🎬 Scene-Bundle-Outfit triples:', triples);

      if (triples.length === 0) throw new Error('No scene-bundle-outfit triples found');

      // Get common data (profile)
      const data = await collectNodeData(outputNodeId, currentNodes, currentEdges);
      console.log('🔍 Collected data:', data);

      if (!data.profileId) throw new Error('No profile selected');

      const profile = profiles.find(p => p.id === data.profileId);
      if (!profile) throw new Error('Profile not found');

      let totalTasks = 0;

      // Add each (scene, bundle, outfit) triple to queue
      for (const triple of triples) {
        const scene = scenes.find(s => s.id === triple.sceneId);
        const bundle = shotBundles.find(b => b.id === triple.bundleId);
        const outfit = outfits.find(x => x.id === triple.outfitId)

        if (!scene || !bundle || !outfit) continue;

        console.log('✅ Adding:', scene.name, '+', bundle.name, outfit.outfit_override);

        const count = await addToQueue(scene, bundle.shots, outfit);
        if (count !== false) totalTasks += count;
      }

      if (totalTasks === 0) throw new Error('Failed to add to queue');

      updateNodeData(outputNodeId, { status: 'success' });
      addToast(`Added ${totalTasks} tasks to queue`, 'success');

      // Wait a bit then reset to idle
      await new Promise(resolve => setTimeout(resolve, 1500));
      updateNodeData(outputNodeId, { status: 'idle' });
    } catch (err: any) {
      console.error('❌ Execute error:', err);
      updateNodeData(outputNodeId, { status: 'error' });
      addToast(err.message || 'Failed to add to queue', 'error');
    } finally {
      executingRef.current.delete(outputNodeId);
      console.log('🔓 Execution unlocked for:', outputNodeId);
    }
  }, [profiles, scenes, shotBundles, addToQueue, addToast, updateNodeData]);

  const collectSceneBundleOutfitTriples = (nodeId: string, currentNodes: Node[], currentEdges: Edge[], visited = new Set<string>()): Array<{ sceneId: string, bundleId: string, outfitId?: string, outfitImageUrl?: string }> => {
    if (visited.has(nodeId)) return [];
    visited.add(nodeId);

    const node = currentNodes.find(n => n.id === nodeId);
    if (!node) return [];

    const incomingEdges = currentEdges.filter(e => e.target === nodeId);

    // If this is an outfit node, collect from incoming bundles and add outfit info
    if (node.type === 'outfit') {
      const triples: Array<{ sceneId: string, bundleId: string, outfitId?: string, outfitImageUrl?: string }> = [];

      for (const edge of incomingEdges) {
        const sourcePairs = collectSceneBundleOutfitTriples(edge.source, currentNodes, currentEdges, new Set(visited));
        // Add outfit info to each pair
        sourcePairs.forEach(pair => {
          triples.push({
            ...pair,
            outfitId: node.data.outfitId,
            outfitImageUrl: node.data.outfitImageUrl
          });
        });
      }

      return triples;
    }

    // If this is a shotBundle node, find all scenes connected to it
    if (node.type === 'shotBundle' && node.data.bundleId) {
      const triples: Array<{ sceneId: string, bundleId: string, outfitId?: string, outfitImageUrl?: string }> = [];

      for (const edge of incomingEdges) {
        const sourceNode = currentNodes.find(n => n.id === edge.source);
        if (sourceNode?.type === 'scene' && sourceNode.data.sceneId) {
          triples.push({
            sceneId: sourceNode.data.sceneId,
            bundleId: node.data.bundleId
          });
        }
      }

      return triples;
    }

    // Otherwise, collect from ALL incoming edges
    const triples: Array<{ sceneId: string, bundleId: string, outfitId?: string, outfitImageUrl?: string }> = [];

    for (const edge of incomingEdges) {
      const sourceTriples = collectSceneBundleOutfitTriples(edge.source, currentNodes, currentEdges, new Set(visited));
      triples.push(...sourceTriples);
    }

    return triples;
  };

  const calculateTaskCount = useCallback((outputNodeId: string) => {
    const triples = collectSceneBundleOutfitTriples(outputNodeId, nodesRef.current, edgesRef.current);
    let total = 0;
    triples.forEach(triple => {
      const bundle = shotBundles.find(b => b.id === triple.bundleId);
      if (bundle) total += bundle.shots.length;
    });
    return total;
  }, [shotBundles]);

  // Update task counts when nodes/edges change
  React.useEffect(() => {
    nodes.forEach(node => {
      if (node.type === 'output') {
        const count = calculateTaskCount(node.id);
        if (node.data.taskCount !== count) {
          updateNodeData(node.id, { taskCount: count });
        }
      }
    });
  }, [nodes, edges, shotBundles, calculateTaskCount, updateNodeData]);

  const collectNodeData = async (nodeId: string, currentNodes: Node[], currentEdges: Edge[]): Promise<any> => {
    const node = currentNodes.find(n => n.id === nodeId);
    console.log(`🔎 Collecting from node: ${nodeId}, type: ${node?.type}`);
    if (!node) return {};

    const data = { ...node.data };
    console.log(`📦 Node data before cleanup:`, data);
    const incomingEdges = currentEdges.filter(e => e.target === nodeId);
    console.log(`🔗 Incoming edges:`, incomingEdges.length);

    // For data collection, only use first edge to avoid overwrite
    // (we collect scenes separately in collectAllScenes)
    if (incomingEdges.length > 0) {
      const sourceData = await collectNodeData(incomingEdges[0].source, currentNodes, currentEdges);
      Object.assign(data, sourceData);
    }

    // Clean up handler functions before returning
    delete data.onChange;
    delete data.onGenerate;
    delete data.profiles;
    delete data.scenes;
    delete data.shotBundles;

    console.log(`✨ Node data after cleanup:`, data);
    return data;
  };

  const deleteNode = useCallback((nodeId: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
  }, [setNodes, setEdges]);

  const saveWorkflow = async () => {
    if (!workflowName.trim()) {
      addToast('Workflow name is required', 'error');
      return;
    }

    const workflow = {
      id: currentWorkflowId || `workflow_${Date.now()}`,
      name: workflowName,
      description: workflowDescription,
      nodes: nodes.map(n => ({
        id: n.id,
        type: n.type,
        position: n.position,
        data: {
          profileId: n.data.profileId,
          sceneId: n.data.sceneId,
          bundleId: n.data.bundleId,
          outfitId: n.data.outfitId,
          outfitImageUrl: n.data.outfitImageUrl,
        }
      })),
      edges,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await persistenceService.saveWorkflow(workflow);
    setCurrentWorkflowId(workflow.id);
    setWorkflows(prev => {
      const existing = prev.findIndex(w => w.id === workflow.id);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = workflow;
        return updated;
      }
      return [...prev, workflow];
    });
    setShowSaveModal(false);
    addToast('Workflow saved', 'success');
  };

  const loadWorkflow = (workflowId: string) => {
    const workflow = workflows.find(w => w.id === workflowId);
    if (!workflow) return;

    setCurrentWorkflowId(workflow.id);
    setWorkflowName(workflow.name);
    setWorkflowDescription(workflow.description || '');

    // Restore nodes with handlers
    const restoredNodes = workflow.nodes.map((n: any) => {
      const baseData = { ...n.data };

      if (n.type === 'profile') {
        baseData.profiles = profiles;
        baseData.onChange = (profileId: string) => updateNodeData(n.id, { profileId });
      } else if (n.type === 'scene') {
        baseData.scenes = scenes;
        baseData.onChange = (sceneId: string) => updateNodeData(n.id, { sceneId });
      } else if (n.type === 'outfit') {
        // Corrected 'id' to 'n.id' to fix variable resolution error
        baseData.onChange = (outfitId: string, imageUrl: string) =>
          updateNodeData(n.id, { outfitId, outfitImageUrl: imageUrl });
      } else if (n.type === 'shotBundle') {
        baseData.shotBundles = shotBundles;
        baseData.onChange = (bundleId: string) => updateNodeData(n.id, { bundleId });
      } else if (n.type === 'output') {
        const executeOnce = (nodeId: string) => {
          if (executingRef.current.has(nodeId)) {
            console.log('⏭️ Already executing, skipping...');
            return;
          }
          executeGeneration(nodeId);
        };
        baseData.onGenerate = () => executeOnce(n.id);
      }

      return { ...n, data: baseData, type: n.type };
    });

    setNodes(restoredNodes);
    setEdges(workflow.edges);
    setNodeIdCounter(Math.max(...restoredNodes.map((n: any) => {
      const match = n.id.match(/_([0-9]+)$/);
      return match ? parseInt(match[1]) : 0;
    }), 0) + 1);
    addToast(`Loaded: ${workflow.name}`, 'success');
  };

  const newWorkflow = () => {
    setNodes([]);
    setEdges([]);
    setCurrentWorkflowId(null);
    setWorkflowName('');
    setWorkflowDescription('');
    setNodeIdCounter(1);
  };

  const deleteWorkflow = async (workflowId: string) => {
    await persistenceService.deleteWorkflow(workflowId);
    setWorkflows(prev => prev.filter(w => w.id !== workflowId));
    if (currentWorkflowId === workflowId) {
      newWorkflow();
    }
    addToast('Workflow deleted', 'success');
  };

  return (
    <div className="h-full flex flex-col">
      <div className="bg-gray-800 border-b border-gray-700 p-4 flex gap-2 flex-wrap items-center">
        <select
          value={currentWorkflowId || ''}
          onChange={(e) => e.target.value && loadWorkflow(e.target.value)}
          className="bg-gray-900 border border-gray-600 rounded px-3 py-2 text-sm text-white"
        >
          <option value="">Select Workflow</option>
          {workflows.map(w => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
        <button onClick={newWorkflow} className="px-3 py-2 bg-gray-600 hover:bg-gray-500 rounded text-sm font-bold">
          New
        </button>
        <button onClick={() => setShowSaveModal(true)} className="px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-bold">
          Save
        </button>
        {currentWorkflowId && (
          <button onClick={() => deleteWorkflow(currentWorkflowId)} className="px-3 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-bold">
            Delete
          </button>
        )}
        <div className="flex-1" />
        <button onClick={() => addNode('profile')} className="px-3 py-2 bg-teal-600 hover:bg-teal-500 rounded text-sm font-bold">
          + Profile
        </button>
        <button onClick={() => addNode('scene')} className="px-3 py-2 bg-teal-600 hover:bg-teal-500 rounded text-sm font-bold">
          + Scene
        </button>
        <button onClick={() => addNode('shotBundle')} className="px-3 py-2 bg-teal-600 hover:bg-teal-500 rounded text-sm font-bold">
          + Shot Bundle
        </button>
        <button onClick={() => addNode('outfit')} className="px-3 py-2 bg-teal-600 hover:bg-teal-500 rounded text-sm font-bold">
          + Outfit
        </button>
        <button onClick={() => addNode('output')} className="px-3 py-2 bg-purple-600 hover:bg-purple-500 rounded text-sm font-bold">
          + Output
        </button>
      </div>

      <div className="flex-1">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          deleteKeyCode="Delete"
          edgesUpdatable
          edgesFocusable
        >
          <Background className="bg-gray-900" />
          <Controls className="bg-gray-800 border border-gray-700" />
          <MiniMap className="bg-gray-800 border border-gray-700" nodeColor="#1f2937" />
        </ReactFlow>
      </div>

      {showSaveModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold text-white mb-4">Save Workflow</h3>
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Workflow name"
                  value={workflowName}
                  onChange={(e) => setWorkflowName(e.target.value)}
                  className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white focus:border-teal-500 outline-none"
                  autoFocus
                />
                <textarea
                  placeholder="Description (optional)"
                  value={workflowDescription}
                  onChange={(e) => setWorkflowDescription(e.target.value)}
                  className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white focus:border-teal-500 outline-none h-24 resize-none"
                />
              </div>
            </div>
            <div className="bg-gray-900/50 p-4 flex gap-3 justify-end border-t border-gray-700">
              <button onClick={() => setShowSaveModal(false)} className="px-4 py-2 rounded-lg text-sm font-bold text-gray-400 hover:bg-gray-800 transition-all">
                Cancel
              </button>
              <button onClick={saveWorkflow} className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-teal-600 hover:bg-teal-500 shadow-lg transition-all">
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
