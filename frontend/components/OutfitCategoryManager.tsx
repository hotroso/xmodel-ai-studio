import React, { useState } from 'react';
import { Category, Outfit } from '../types';
import { persistenceService } from '../services/persistenceService';
import { storageService } from '../services/storageService';
import { TrashIcon } from './Shared/Icons';

interface OutfitCategoryManagerProps {
  outfits: Outfit[];
  setOutfits: React.Dispatch<React.SetStateAction<Outfit[]>>;
  categories: Category[];
  setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  addToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const OutfitCategoryManager: React.FC<OutfitCategoryManagerProps> = ({
  outfits,
  setOutfits,
  categories,
  setCategories,
  addToast,
}) => {
  const [subTab, setSubTab] = useState<'outfits' | 'categories'>('outfits');

  // Outfit form state
  const [editingOutfitId, setEditingOutfitId] = useState<string | null>(null);
  const [outfitName, setOutfitName] = useState('');
  const [outfitDesc, setOutfitDesc] = useState('');
  const [outfitTags, setOutfitTags] = useState('');
  const [outfitImageUrl, setOutfitImageUrl] = useState('');
  const [outfitImageDisabled, setOutfitImageDisabled] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catTags, setCatTags] = useState('');

  const resetOutfitForm = () => {
    setEditingOutfitId(null);
    setOutfitName('');
    setOutfitDesc('');
    setOutfitTags('');
    setOutfitImageUrl('');
    setOutfitImageDisabled(false);
  };

  const handleEditOutfit = (o: Outfit) => {
    setEditingOutfitId(o.id);
    setOutfitName(o.name);
    setOutfitDesc(o.description);
    setOutfitTags((o.tags || []).join(', '));
    setOutfitImageUrl(o.image?.url || '');
    setOutfitImageDisabled(o.image?.isDisabled || false);
  };

  const handleUploadOutfitImg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const url = await storageService.uploadImage(reader.result as string, 'outfits');
        setOutfitImageUrl(url);
        setOutfitImageDisabled(false);
        addToast('Uploaded outfit reference image', 'success');
      } catch (err: any) {
        addToast(`Upload failed: ${err.message}`, 'error');
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveOutfit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outfitName.trim()) return;

    const outfit: Outfit = {
      id: editingOutfitId || `outfit_${Date.now()}`,
      name: outfitName.trim(),
      description: outfitDesc.trim(),
      tags: outfitTags.split(',').map(t => t.trim()).filter(Boolean),
      image: outfitImageUrl ? { url: outfitImageUrl, isDisabled: outfitImageDisabled } : undefined,
    };

    try {
      await persistenceService.saveOutfit(outfit);
      setOutfits(prev =>
        prev.some(o => o.id === outfit.id)
          ? prev.map(o => (o.id === outfit.id ? outfit : o))
          : [outfit, ...prev]
      );
      addToast(editingOutfitId ? 'Updated outfit' : 'Created outfit', 'success');
      resetOutfitForm();
    } catch (err: any) {
      addToast(`Failed to save outfit: ${err.message}`, 'error');
    }
  };

  const handleDeleteOutfit = async (id: string) => {
    try {
      await persistenceService.deleteOutfit(id);
      setOutfits(prev => prev.filter(o => o.id !== id));
      addToast('Deleted outfit', 'info');
    } catch (err: any) {
      addToast(`Failed to delete outfit: ${err.message}`, 'error');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    const category: Category = {
      id: `cat_${Date.now()}`,
      name: catName.trim(),
      tags: catTags.split(',').map(t => t.trim()).filter(Boolean),
      created_at: new Date().toISOString(),
    };

    try {
      await persistenceService.saveCategory(category);
      setCategories(prev => [category, ...prev]);
      setCatName('');
      setCatTags('');
      addToast('Created category', 'success');
    } catch (err: any) {
      addToast(`Failed to save category: ${err.message}`, 'error');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await persistenceService.deleteCategory(id);
      setCategories(prev => prev.filter(c => c.id !== id));
      addToast('Deleted category', 'info');
    } catch (err: any) {
      addToast(`Failed to delete category: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Outfits &amp; Categories</h2>
          <p className="text-sm text-gray-400">Manage reusable outfits (with optional reference images) and scene categories</p>
        </div>
        <div className="flex bg-gray-800 border border-gray-700 rounded-xl p-1">
          <button
            onClick={() => setSubTab('outfits')}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${subTab === 'outfits' ? 'bg-teal-600 text-white' : 'text-gray-400 hover:text-white'}`}
          >
            Outfits ({outfits.length})
          </button>
          <button
            onClick={() => setSubTab('categories')}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${subTab === 'categories' ? 'bg-teal-600 text-white' : 'text-gray-400 hover:text-white'}`}
          >
            Categories ({categories.length})
          </button>
        </div>
      </div>

      {subTab === 'outfits' ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form onSubmit={handleSaveOutfit} className="bg-gray-800 border border-gray-700 rounded-2xl p-6 space-y-4 h-fit">
            <h3 className="text-lg font-bold text-white">
              {editingOutfitId ? 'Edit Outfit' : 'New Outfit'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Name</label>
              <input
                type="text"
                value={outfitName}
                onChange={e => setOutfitName(e.target.value)}
                required
                placeholder="e.g. Minimalist Linen Set"
                className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Prompt Description</label>
              <textarea
                value={outfitDesc}
                onChange={e => setOutfitDesc(e.target.value)}
                rows={4}
                placeholder="Describe fabric, colors, fit, accessories..."
                className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Tags (comma-separated)</label>
              <input
                type="text"
                value={outfitTags}
                onChange={e => setOutfitTags(e.target.value)}
                placeholder="casual, summer, editorial"
                className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-400 uppercase">Reference Image (Optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadOutfitImg}
                disabled={isUploading}
                className="block w-full text-xs text-gray-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-teal-600/20 file:text-teal-300 hover:file:bg-teal-600/30"
              />
              {outfitImageUrl && (
                <div className="flex items-center gap-3 p-2 bg-gray-900 rounded-xl border border-gray-700">
                  <img src={outfitImageUrl} alt="Outfit ref" className="w-12 h-12 rounded-lg object-cover" />
                  <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!outfitImageDisabled}
                      onChange={e => setOutfitImageDisabled(!e.target.checked)}
                    />
                    Use as Gemini image reference
                  </label>
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={isUploading}
                className="flex-1 bg-teal-500 hover:bg-teal-600 text-gray-950 font-bold py-2.5 rounded-xl text-sm transition-colors"
              >
                {editingOutfitId ? 'Save Changes' : 'Create Outfit'}
              </button>
              {editingOutfitId && (
                <button
                  type="button"
                  onClick={resetOutfitForm}
                  className="px-4 py-2.5 bg-gray-700 hover:bg-gray-600 text-white rounded-xl text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
            {outfits.length === 0 && (
              <div className="md:col-span-2 p-10 text-center bg-gray-800/50 border border-dashed border-gray-700 rounded-2xl text-gray-400">
                No outfits yet. Create your first reusable outfit on the left.
              </div>
            )}
            {outfits.map(outfit => (
              <div key={outfit.id} className="bg-gray-800 border border-gray-700 rounded-2xl p-4 flex flex-col justify-between gap-3">
                <div className="flex gap-3">
                  {outfit.image?.url && (
                    <img
                      src={outfit.image.url}
                      alt={outfit.name}
                      className={`w-16 h-20 rounded-xl object-cover shrink-0 border ${outfit.image.isDisabled ? 'opacity-40 border-gray-700' : 'border-teal-500/40'}`}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-white truncate">{outfit.name}</h4>
                    <p className="text-xs text-gray-400 mt-1 line-clamp-3">{outfit.description || 'No description'}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-gray-700/70">
                  <div className="flex flex-wrap gap-1">
                    {(outfit.tags || []).map(tag => (
                      <span key={tag} className="px-2 py-0.5 bg-gray-900 text-teal-400 rounded text-[10px] font-semibold">
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEditOutfit(outfit)}
                      className="px-2.5 py-1 bg-gray-700 hover:bg-gray-600 text-xs text-white rounded-lg"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteOutfit(outfit.id)}
                      className="p-1.5 bg-red-900/30 hover:bg-red-900/60 text-red-400 rounded-lg"
                      title="Delete outfit"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleSaveCategory} className="bg-gray-800 border border-gray-700 rounded-2xl p-6 space-y-4 h-fit">
            <h3 className="text-lg font-bold text-white">New Category</h3>
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Category Name</label>
              <input
                type="text"
                value={catName}
                onChange={e => setCatName(e.target.value)}
                required
                placeholder="e.g. Lifestyle & Urban"
                className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Tags (comma-separated)</label>
              <input
                type="text"
                value={catTags}
                onChange={e => setCatTags(e.target.value)}
                placeholder="street, outdoor, cafe"
                className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-teal-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-teal-500 hover:bg-teal-600 text-gray-950 font-bold py-2.5 rounded-xl text-sm transition-colors"
            >
              Add Category
            </button>
          </form>

          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
            {categories.length === 0 && (
              <div className="md:col-span-2 p-10 text-center bg-gray-800/50 border border-dashed border-gray-700 rounded-2xl text-gray-400">
                No categories yet.
              </div>
            )}
            {categories.map(cat => (
              <div key={cat.id} className="bg-gray-800 border border-gray-700 rounded-2xl p-4 flex items-center justify-between gap-4">
                <div>
                  <h4 className="font-bold text-white">{cat.name}</h4>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(cat.tags || []).map(tag => (
                      <span key={tag} className="px-2 py-0.5 bg-gray-900 text-teal-400 rounded text-[10px] font-semibold">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="p-2 bg-red-900/30 hover:bg-red-900/60 text-red-400 rounded-lg"
                  title="Delete category"
                >
                  <TrashIcon />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
