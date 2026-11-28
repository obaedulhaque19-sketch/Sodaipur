import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Grid, Search } from 'lucide-react';
import type { Category, Product } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { resolveCategoryImage } from '../lib/categoryDisplayHelper';

interface CategoriesPageProps {
  categories: Category[];
  products: Product[];
  onSelectCategory: (slug: string) => void;
  onNavigateHome: () => void;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  categories,
  products,
  onSelectCategory,
  onNavigateHome
}) => {
  const { lang, t } = useLanguage();
  const [filterText, setFilterText] = useState('');

  const mainCategories = categories.filter(c => c.level === 0);

  // Order categories: root level 0 first, then level 1, then deeper levels
  const sortedAllCategories = [...categories].sort((a, b) => a.level - b.level);

  const filteredGridCategories = sortedAllCategories.filter(c => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return c.name.toLowerCase().includes(q) || Boolean(c.nameBn && c.nameBn.includes(filterText));
  });

  const filteredMain = mainCategories.filter(c => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.nameBn && c.nameBn.includes(filterText)) ||
      categories.some(
        sub =>
          sub.parentId === c.categoryId &&
          (sub.name.toLowerCase().includes(q) || (sub.nameBn && sub.nameBn.includes(filterText)))
      )
    );
  });

  return (
    <div className="pb-14 space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onNavigateHome}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <Grid className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700" />
              <span>{t('nav.categories')}</span>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                ({filteredGridCategories.length})
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              যেকোনো ক্যাটাগরিতে ক্লিক করে সংশ্লিষ্ট সকল পণ্য ও ফিল্টার দেখুন
            </p>
          </div>
        </div>

        {/* Quick Category Search */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterText}
            onChange={e => setFilterText(e.target.value)}
            placeholder="Search categories..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-emerald-600"
          />
        </div>
      </div>

      {/* All Categories Grid (Same compact card size as Homepage across mobile & desktop) */}
      <section className="space-y-3">
        {filteredGridCategories.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">
            <p className="text-sm font-semibold text-slate-600">No categories match "{filterText}"</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-8 gap-2 sm:gap-3">
            {filteredGridCategories.map(cat => (
              <button
                key={cat.categoryId}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                className="flex flex-col rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer overflow-hidden text-center group p-1.5"
              >
                <div className="w-full aspect-[5/4] rounded-[10px] overflow-hidden bg-slate-100">
                  <img
                    src={resolveCategoryImage(cat, categories)}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <span className="px-1 pt-2 pb-1 text-[11px] sm:text-xs font-bold text-slate-800 group-hover:text-emerald-700 truncate w-full leading-tight">
                  {lang === 'bn' && cat.nameBn ? cat.nameBn : cat.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Sub-Categories Breakdown for Easy Deep Browsing */}
      {filteredMain.some(main => categories.some(c => c.parentId === main.categoryId)) && (
        <section className="space-y-3 pt-2">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-800">
            Category Hierarchy
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4">
            {filteredMain.map(main => {
              const subs = categories.filter(c => c.parentId === main.categoryId);
              if (subs.length === 0) return null;
              return (
                <div
                  key={`sub-group-${main.categoryId}`}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCategory(main.slug)}
                    className="w-full flex items-center justify-between pb-2.5 border-b border-slate-100 group cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={resolveCategoryImage(main, categories)}
                        alt={main.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-lg object-cover bg-slate-100 shrink-0"
                      />
                      <span className="font-bold text-sm text-slate-900 group-hover:text-emerald-700 truncate">
                        {lang === 'bn' && main.nameBn ? main.nameBn : main.name}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 shrink-0" />
                  </button>

                  <div className="space-y-1.5">
                    {subs.map(sub => {
                      const children = categories.filter(c => c.parentId === sub.categoryId);
                      return (
                        <div key={sub.categoryId} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => onSelectCategory(sub.slug)}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center justify-between cursor-pointer transition-colors"
                          >
                            <span>{lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>

                          {children.length > 0 && (
                            <div className="pl-3 flex flex-wrap gap-x-3 gap-y-1 pb-1">
                              {children.map(child => (
                                <button
                                  key={child.categoryId}
                                  type="button"
                                  onClick={() => onSelectCategory(child.slug)}
                                  className="text-[11px] text-slate-500 hover:text-emerald-700 hover:underline cursor-pointer"
                                >
                                  {lang === 'bn' && child.nameBn ? child.nameBn : child.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
