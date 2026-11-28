import React, { useState } from 'react';
import { Category } from '../types';
import { FormInput } from './Shared/UIComponents';
import { EditIcon, TrashIcon, DownloadIcon, UploadIcon } from './Shared/Icons';
import { ConfirmModal } from './Modals/ConfirmModal';

interface CategoryManagerProps {
    categories: Category[];
    setCategories: (categories: Category[]) => void;
    onRefresh: () => Promise<Category[]>;
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

export const CategoryManager: React.FC<CategoryManagerProps> = ({ categories, setCategories, onRefresh, addToast }) => {
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
    const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 9;

    const filteredCategories = categories.filter(c =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.tags && c.tags.some(t => t.toLowerCase().includes(searchTerm.toLowerCase())))
    );

    const totalPages = Math.ceil(filteredCategories.length / ITEMS_PER_PAGE);
    const paginatedCategories = filteredCategories.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    React.useEffect(() => { setCurrentPage(1); }, [searchTerm]);

    const handleSaveCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingCategory) return;

        const categoryToSave = editingCategory.id
            ? editingCategory
            : { ...editingCategory, id: `cat_${Date.now()}`, created_at: new Date().toISOString() };

        const updatedCategories = editingCategory.id
            ? categories.map(c => c.id === categoryToSave.id ? categoryToSave : c)
            : [...categories, categoryToSave];

        setCategories(updatedCategories);

        const { persistenceService } = await import('../services/persistenceService');
        await persistenceService.saveCategory(categoryToSave);

        setEditingCategory(null);
        addToast('Category saved successfully', 'success');
    };

    const handleExportCategories = () => {
        const dataStr = JSON.stringify(categories, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
        const exportFileDefaultName = 'categories.json';

        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    };

    const handleImportCategories = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const importedCategories = JSON.parse(event.target?.result as string);
                if (Array.isArray(importedCategories)) {
                    const { persistenceService } = await import('../services/persistenceService');
                    const merged = [...categories];

                    setImportProgress({ current: 0, total: importedCategories.length });

                    const categoriesToSave = importedCategories.map(category => {
                        if (!category.id) {
                            category.id = `cat_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
                        }
                        if (!category.created_at) {
                            category.created_at = new Date().toISOString();
                        }

                        const idx = merged.findIndex(c => c.id === category.id);
                        if (idx >= 0) {
                            merged[idx] = category;
                        } else {
                            merged.push(category);
                        }
                        return category;
                    });

                    console.log('📦 Importing categories:', categoriesToSave);
                    await persistenceService.bulkSaveCategories(categoriesToSave);
                    setImportProgress({ current: importedCategories.length, total: importedCategories.length });

                    console.log('✅ Merged categories:', merged);
                    setCategories(merged);
                    setImportProgress(null);
                    addToast(`Imported ${importedCategories.length} categories successfully.`, 'success');
                } else {
                    addToast("Invalid JSON: Root must be an array.", 'error');
                }
            } catch (err) {
                setImportProgress(null);
                addToast("Failed to parse JSON.", 'error');
            }
        };
        reader.readAsText(file);
        e.target.value = "";
    };

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 flex justify-between items-end">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Category Manager</h2>
                    <p className="text-gray-400 text-sm">Organize your scenes with categories.</p>
                </div>
                {!editingCategory && (
                    <div className="flex gap-2 items-center">
                        <div className="relative mr-2">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            </div>
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search categories..."
                                className="bg-gray-900 border border-gray-700 text-gray-300 text-sm rounded-xl focus:ring-teal-500 focus:border-teal-500 block w-full pl-10 p-2.5"
                            />
                        </div>

                        <input
                            type="file"
                            accept=".json"
                            ref={fileInputRef}
                            onChange={handleImportCategories}
                            className="hidden"
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2"
                            title="Import JSON"
                        >
                            <UploadIcon className="w-5 h-5" />
                        </button>
                        <button
                            onClick={handleExportCategories}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2"
                            title="Export JSON"
                        >
                            <DownloadIcon className="w-5 h-5" />
                        </button>
                        <button
                            onClick={async () => {
                                await onRefresh();
                                addToast('Categories refreshed', 'success');
                            }}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2"
                            title="Refresh"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        </button>
                        <button
                            onClick={() => setEditingCategory({ id: '', name: '', created_at: '', tags: [] })}
                            className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all whitespace-nowrap"
                        >
                            + New
                        </button>
                    </div>
                )}
            </header>

            {editingCategory ? (
                <div className="bg-gray-800 rounded-[2.5rem] border border-gray-700 p-8 shadow-2xl">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-xl font-bold text-white">{editingCategory.id ? 'Edit Category' : 'New Category'}</h3>
                        <button onClick={() => setEditingCategory(null)} className="text-gray-400 hover:text-white text-sm font-bold uppercase">Cancel</button>
                    </div>

                    <form onSubmit={handleSaveCategory} className="space-y-6">
                        <FormInput label="Category Name" vi="Tên danh mục" value={editingCategory.name} onChange={(e: any) => setEditingCategory({ ...editingCategory, name: e.target.value })} required />

                        <div>
                            <label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Tags (comma separated)</label>
                            <input
                                type="text"
                                value={editingCategory.tags?.join(', ') || ''}
                                onChange={e => setEditingCategory({ ...editingCategory, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                                className="w-full bg-gray-800 border-none rounded-lg text-xs p-2.5 text-white focus:ring-1 focus:ring-teal-500"
                                placeholder="e.g. outdoor, indoor, studio"
                            />
                            {editingCategory.tags && editingCategory.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                    {editingCategory.tags.map((t, i) => <span key={i} className="text-[9px] bg-teal-900 text-teal-300 px-1.5 py-0.5 rounded border border-teal-500/20">{t}</span>)}
                                </div>
                            )}
                        </div>

                        <div className="flex gap-4 pt-4">
                            <button type="submit" className="flex-1 bg-teal-600 hover:bg-teal-500 text-white py-4 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all">Save Category</button>
                        </div>
                    </form>
                </div>
            ) : (
                <>
                    {totalPages > 1 && (
                        <div className="flex justify-center items-center gap-2 mb-6">
                            <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold">Prev</button>
                            <span className="text-xs text-gray-400 px-2">{currentPage} / {totalPages}</span>
                            <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold">Next</button>
                        </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                        {paginatedCategories.length > 0 ? paginatedCategories.map(category => (
                            <div key={category.id} className="bg-gray-800 rounded-3xl p-6 border border-gray-700 hover:border-teal-500/50 transition-all group">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h3 className="text-xl font-bold text-white group-hover:text-teal-400 transition-colors">{category.name}</h3>
                                        <p className="text-xs text-gray-400 mt-1">{new Date(category.created_at).toLocaleDateString()}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => setEditingCategory(category)} className="p-2 bg-gray-900 rounded-lg text-teal-400 hover:bg-teal-600 hover:text-white transition-all"><EditIcon className="w-4 h-4" /></button>
                                        <button onClick={() => setCategoryToDelete(category)} className="p-2 bg-gray-900 rounded-lg text-gray-500 hover:bg-red-600 hover:text-white transition-all"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                </div>
                                {category.tags && category.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                        {category.tags.map((t, i) => <span key={i} className="text-[9px] bg-teal-900/50 text-teal-300 px-1.5 py-0.5 rounded border border-teal-500/20">{t}</span>)}
                                    </div>
                                )}
                            </div>
                        )) : (
                            <div className="col-span-full text-center py-20 text-gray-500 border border-dashed border-gray-700 rounded-3xl">
                                No categories found matching "{searchTerm}"
                            </div>
                        )}
                    </div>
                    {totalPages > 1 && (
                        <div className="flex justify-center items-center gap-2">
                            <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold">Prev</button>
                            <span className="text-xs text-gray-400 px-2">{currentPage} / {totalPages}</span>
                            <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold">Next</button>
                        </div>
                    )}
                </>
            )}

            {importProgress && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
                    <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700 w-80">
                        <h3 className="text-lg font-bold mb-4">Importing Categories...</h3>
                        <div className="w-full bg-gray-700 rounded-full h-2 mb-2">
                            <div className="bg-teal-500 h-2 rounded-full transition-all" style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}></div>
                        </div>
                        <p className="text-sm text-gray-400 text-center">{importProgress.current} / {importProgress.total}</p>
                    </div>
                </div>
            )}

            {categoryToDelete && (
                <ConfirmModal
                    title="Delete Category"
                    message={`Are you sure you want to delete "${categoryToDelete.name}"? This action cannot be undone.`}
                    confirmText="Delete Category"
                    isDanger
                    onConfirm={async () => {
                        setCategories(categories.filter(c => c.id !== categoryToDelete.id));

                        const { persistenceService } = await import('../services/persistenceService');
                        await persistenceService.deleteCategory(categoryToDelete.id);

                        setCategoryToDelete(null);
                        addToast(`Deleted category "${categoryToDelete.name}"`, 'success');
                    }}
                    onCancel={() => setCategoryToDelete(null)}
                />
            )}
        </div>
    );
};
