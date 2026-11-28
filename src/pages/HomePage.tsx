import React, { useState, useEffect } from 'react';
import { 
  ChevronRight, 
  ChevronLeft, 
  Star, 
  Sparkles, 
  ArrowRight, 
  Zap, 
  TrendingUp, 
  CheckCircle2, 
  Truck, 
  ShieldCheck, 
  Store as StoreIcon 
} from 'lucide-react';
import type { Category, Store, Product, Banner } from '../types';
import { ProductCard } from '../components/product/ProductCard';
import { useLanguage } from '../context/LanguageContext';
import { VerifiedBadge } from '../components/common/VerifiedBadge';
import { getDisplayCategories, resolveCategoryImage } from '../lib/categoryDisplayHelper';

interface HomePageProps {
  categories: Category[];
  stores: Store[];
  products: Product[];
  banners: Banner[];
  onNavigate?: (path: string) => void;
  onNavigateProduct: (slug: string) => void;
  onNavigateStore: (slug: string) => void;
  onNavigateSearch: (params?: string) => void;
  onOpenChatWithStore: (storeId: string, storeName: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  categories,
  stores,
  products,
  banners,
  onNavigate,
  onNavigateProduct,
  onNavigateStore,
  onNavigateSearch,
  onOpenChatWithStore
}) => {
  const { lang, t } = useLanguage();
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);

  const activeBanners = banners.filter(b => b.isActive !== false);

  // Auto-scroll hero banner slider
  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setActiveBannerIndex(prev => (prev + 1) % activeBanners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  const handleBannerNavigate = (linkUrl?: string) => {
    const target = linkUrl && linkUrl.trim() ? linkUrl.trim() : '/search';
    if (onNavigate) {
      onNavigate(target);
      return;
    }
    if (target.startsWith('/search')) {
      const queryPart = target.includes('?') ? target.split('?')[1] : undefined;
      onNavigateSearch(queryPart);
    } else {
      onNavigateSearch();
    }
  };

  const displayCategories = getDisplayCategories(categories, 12).slice(0, 12);
  const flashDeals = products.filter(p => p.originalPrice && p.originalPrice > p.price);
  const activeStores = stores.filter(s => s.status === 'active');
  const previewStores = activeStores.slice(0, 4);

  const getCategoryVisibilityClass = (index: number) => {
    if (index < 4) return 'flex';
    if (index === 4) return 'flex sm:hidden md:flex';
    if (index === 5) return 'flex sm:hidden lg:flex';
    if (index < 8) return 'flex sm:hidden 2xl:flex';
    return 'flex sm:hidden';
  };

  return (
    <div className="space-y-6 sm:space-y-8 pb-12">
      {/* 1. Sleek Half-Height Hero Banner Slider (No overlay text, centered Shop Now button) */}
      {activeBanners.length > 0 && (
        <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-sm bg-slate-900 mx-auto">
          <div className="relative h-[125px] sm:h-[165px] md:h-[205px] lg:h-[245px] 2xl:h-[270px] w-full overflow-hidden">
            {activeBanners.map((banner, index) => (
              <div
                key={banner.bannerId}
                onClick={() => handleBannerNavigate(banner.linkUrl)}
                className={`absolute inset-0 transition-opacity duration-700 ease-in-out cursor-pointer ${
                  index === activeBannerIndex ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                <img
                  src={banner.imageUrl}
                  alt={banner.title || 'Promotional Banner'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                {/* Subtle bottom scrim so Shop Now button and pagination dots stay crisp */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

                {/* Centered Shop Now CTA */}
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    handleBannerNavigate(banner.linkUrl);
                  }}
                  className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 sm:px-6 sm:py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] sm:text-xs font-bold rounded-xl shadow-lg transition-transform hover:scale-105 active:scale-95 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border border-white/20"
                >
                  <span>Shop Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {/* Slider arrows */}
            {activeBanners.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous banner"
                  onClick={e => {
                    e.stopPropagation();
                    setActiveBannerIndex(prev => (prev - 1 + activeBanners.length) % activeBanners.length);
                  }}
                  className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next banner"
                  onClick={e => {
                    e.stopPropagation();
                    setActiveBannerIndex(prev => (prev + 1) % activeBanners.length);
                  }}
                  className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </>
            )}

            {/* Dots */}
            {activeBanners.length > 1 && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex gap-1.5">
                {activeBanners.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Slide ${i + 1}`}
                    onClick={e => {
                      e.stopPropagation();
                      setActiveBannerIndex(i);
                    }}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === activeBannerIndex ? 'w-5 bg-emerald-400' : 'w-1.5 bg-white/60 hover:bg-white/90'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Categories Section (Large Image Cards, Single Responsive Row: 4/5/6/8 + See All) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700" />
            <h2 className="font-extrabold text-base sm:text-lg text-slate-800">
              {t('nav.categories')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('/categories') : onNavigateSearch())}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <span>See All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile 2-row synced horizontal slider; Tablet/Desktop adaptive 4/5/6/8 single row */}
        <div className={`grid grid-rows-2 grid-flow-col auto-cols-[100px] gap-2 overflow-x-auto no-scrollbar py-0.5 sm:grid-rows-1 sm:grid-flow-row sm:overflow-visible sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 ${displayCategories.length >= 8 ? '2xl:grid-cols-8' : '2xl:grid-cols-6'} sm:gap-3`}>
          {displayCategories.map((cat, idx) => (
            <button
              key={cat.categoryId}
              type="button"
              onClick={() => onNavigateSearch(`category=${cat.slug}`)}
              className={`${getCategoryVisibilityClass(idx)} flex-col rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer w-full sm:w-auto text-center group p-1 sm:p-1.5 overflow-hidden`}
            >
              <div className="w-full aspect-[5/4] rounded-[10px] overflow-hidden bg-slate-100">
                <img
                  src={resolveCategoryImage(cat, categories)}
                  alt={cat.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <span className="px-1 pt-1.5 sm:pt-2 pb-1 text-[10px] sm:text-xs font-bold text-slate-800 group-hover:text-emerald-700 truncate w-full leading-tight">
                {lang === 'bn' && cat.nameBn ? cat.nameBn : cat.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Featured Official Stores (2 stores in 1 row on mobile, 4 stores on tablet/desktop + See All) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <StoreIcon className="w-4 h-4 text-emerald-700" />
            <h2 className="font-extrabold text-base sm:text-lg text-slate-800">
              {t('section.featuredStores')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('/stores') : undefined)}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <span>See All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3.5">
          {previewStores.map((store, idx) => (
            <button
              key={store.storeId}
              type="button"
              onClick={() => onNavigateStore(store.storeSlug)}
              className={`${idx >= 2 ? 'hidden sm:flex' : 'flex'} group bg-white rounded-2xl border border-slate-200/80 hover:border-emerald-300 p-2 sm:p-3 shadow-xs hover:shadow-md transition-all cursor-pointer items-center justify-between gap-1.5 sm:gap-2.5 text-left`}
            >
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
            </button>
          ))}
        </div>
      </section>

      {/* 4. Sunday Offer Section (6 per row on desktop, up to 12 products) */}
      {flashDeals.length > 0 && (
        <section className="bg-gradient-to-r from-emerald-800 to-teal-800 rounded-2xl p-3 sm:p-5 text-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-300 fill-amber-300 shrink-0" />
              <div>
                <h2 className="font-extrabold text-base sm:text-xl text-white">
                  {t('section.flashDeals')}
                </h2>
                <p className="text-xs text-emerald-100">Direct factory & verified merchant discounts</p>
              </div>
            </div>
            <button
              onClick={() => onNavigateSearch('discount=true')}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold backdrop-blur-xs transition-colors shrink-0 whitespace-nowrap cursor-pointer"
            >
              See All Offers
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3 lg:gap-4">
            {flashDeals.slice(0, 12).map(prod => (
              <ProductCard
                key={prod.productId}
                product={prod}
                onNavigateProduct={onNavigateProduct}
                onOpenChatWithStore={onOpenChatWithStore}
              />
            ))}
          </div>
        </section>
      )}

      {/* 5. Dynamic Product Grid (Mobile 2-col, Desktop 4 to 6 columns) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-700" />
            <h2 className="font-extrabold text-base sm:text-xl text-slate-900">
              {t('section.allProducts')}
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Showing {products.length} items
          </span>
        </div>

        {/* 2-column mobile, 4-6 column desktop */}
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3 lg:gap-4">
          {products.map(prod => (
            <ProductCard
              key={prod.productId}
              product={prod}
              onNavigateProduct={onNavigateProduct}
              onOpenChatWithStore={onOpenChatWithStore}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
