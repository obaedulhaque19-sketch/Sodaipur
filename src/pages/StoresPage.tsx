import React, { useState } from 'react';
import { ArrowLeft, Search, Star, Store as StoreIcon, Globe, ExternalLink } from 'lucide-react';
import type { Store } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { VerifiedBadge } from '../components/common/VerifiedBadge';
import { getStoreSubdomain, isStoreWebsiteEnabled, openStorefrontWebsite } from '../lib/subdomain';

interface StoresPageProps {
  stores: Store[];
  onNavigateStore: (slug: string) => void;
  onNavigateHome: () => void;
  onNavigate?: (path: string) => void;
}

export const StoresPage: React.FC<StoresPageProps> = ({
  stores,
  onNavigateStore,
  onNavigateHome,
  onNavigate
}) => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');

  const activeStores = stores
    .filter(s => s.status === 'active')
    .filter(s => {
      if (!searchTerm.trim()) return true;
      return s.storeName.toLowerCase().includes(searchTerm.toLowerCase());
    });

  return (
    <div className="pb-14 space-y-5">
      {/* Header */}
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
              <StoreIcon className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700" />
              <span>{t('section.featuredStores')}</span>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                ({activeStores.length})
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              ভেরিফায়েড অফিশিয়াল স্টোরসমূহ ভিজিট করে তাদের সকল পণ্য দেখুন
            </p>
          </div>
        </div>

        {/* Search Stores */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search official stores..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-emerald-600"
          />
        </div>
      </div>

      {/* All Official Stores Grid */}
      {activeStores.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
          <StoreIcon className="w-10 h-10 mx-auto mb-2 text-slate-300" />
          <p className="text-sm font-semibold text-slate-600">No stores match "{searchTerm}"</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3.5">
          {activeStores.map(store => {
            const hasWebsite = isStoreWebsiteEnabled(store);
            const subLabel = `${getStoreSubdomain(store)}.sodaipur.com`;
            return (
              <div
                key={store.storeId}
                onClick={() => onNavigateStore(store.storeSlug)}
                role="button"
                tabIndex={0}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onNavigateStore(store.storeSlug); }}
                className="group bg-white rounded-2xl border border-slate-200/80 hover:border-emerald-300 p-2 sm:p-3 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2 text-left"
              >
                <div className="flex items-center justify-between gap-1.5 sm:gap-2.5">
                  <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
                    <img
                      src={store.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
                      alt={store.storeName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl object-cover bg-slate-100 border border-slate-200 group-hover:scale-105 transition-transform shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <h3 className="font-bold text-[11px] sm:text-sm text-slate-900 truncate group-hover:text-emerald-700">
                          {store.storeName}
                        </h3>
                        <VerifiedBadge size="xs" />
                      </div>
                      <div className="flex items-center gap-1 mt-0.5 text-[10px] sm:text-[11px] text-amber-500 font-bold tabular-nums">
                        <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-amber-400 stroke-amber-400 shrink-0" />
                        <span>{store.rating || 4.9}</span>
                        <span className="text-slate-400 font-normal truncate">
                          ({store.totalSales || 100}+<span className="hidden sm:inline"> sold</span>)
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="text-[10px] sm:text-xs text-emerald-700 font-bold group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
                    Visit →
                  </span>
                </div>

                {hasWebsite && (
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      openStorefrontWebsite(store, onNavigate);
                    }}
                    title={`Open standalone website: ${subLabel}`}
                    className="w-full px-2 py-1 rounded-lg bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 hover:border-emerald-200 text-[10px] font-semibold text-slate-600 hover:text-emerald-800 flex items-center justify-between gap-1 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1 truncate">
                      <Globe className="w-3 h-3 text-emerald-700 shrink-0" />
                      <span className="truncate font-mono">{subLabel}</span>
                    </span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-70" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
