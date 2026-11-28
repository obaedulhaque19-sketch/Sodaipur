import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ShoppingBag,
  MessageSquare,
  Phone,
  MapPin,
  ShieldCheck,
  Truck,
  RotateCcw,
  Star,
  Package,
  User,
  X,
  ArrowLeft,
  Check,
  Sparkles,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import type { Store, Product } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  applyStorefrontDocumentMeta,
  buildStorefrontInternalPath,
  getEffectiveStorefrontConfig,
  getStoreSubdomain,
} from '../../lib/subdomain';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { CartDrawer } from '../cart/CartDrawer';
import { MobileFloatingCart } from '../cart/MobileFloatingCart';
import { AuthModal } from '../modals/AuthModal';
import { ProductDetailPage } from '../../pages/ProductDetailPage';
import { CheckoutPage } from '../../pages/CheckoutPage';
import { OrdersPage } from '../../pages/OrdersPage';
import { RealtimeChat } from '../chat/RealtimeChat';

interface IsolatedStorefrontAppProps {
  store: Store | null;
  stores: Store[];
  products: Product[];
  loading: boolean;
  isPreviewQuery: boolean;
  storeKey: string | null;
}

type PolicyModalType = 'about' | 'shipping' | 'return' | 'privacy' | null;

export const IsolatedStorefrontApp: React.FC<IsolatedStorefrontAppProps> = ({
  store,
  stores,
  products,
  loading,
  isPreviewQuery,
  storeKey,
}) => {
  const { currentUser } = useAuth();
  const { cartItems, addToCart, setIsCartOpen } = useCart();

  const [currentPath, setCurrentPath] = useState<string>(window.location.pathname || '/');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [policyModal, setPolicyModal] = useState<PolicyModalType>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 4000);
  };

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentPath]);

  const navigateStorefront = (path: string) => {
    const fullUrl = buildStorefrontInternalPath(path, isPreviewQuery, storeKey);
    const [pathname] = path.split('?');
    window.history.pushState({}, '', fullUrl);
    setCurrentPath(pathname || '/');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const exitPreviewToMarketplace = () => {
    window.location.href = '/';
  };

  // All approved products belonging strictly to this seller's store
  const storeProducts = useMemo(() => {
    if (!store) return [];
    return products.filter(p => p.storeId === store.storeId && p.status === 'approved');
  }, [products, store]);

  // Store-scoped cart items & count
  const scopedCartCount = useMemo(() => {
    if (!store) return 0;
    return cartItems
      .filter(i => i.product.storeId === store.storeId)
      .reduce((acc, i) => acc + i.quantity, 0);
  }, [cartItems, store]);

  // Categories derived strictly from this store's products
  const storeCategories = useMemo(() => {
    const cats = new Set<string>();
    storeProducts.forEach(p => {
      if (p.subCategory) cats.add(p.subCategory);
      else if (p.mainCategory) cats.add(p.mainCategory);
    });
    return Array.from(cats);
  }, [storeProducts]);

  // Filtered store products
  const filteredProducts = useMemo(() => {
    let list = storeProducts;
    if (selectedCategory !== 'ALL') {
      list = list.filter(
        p =>
          p.subCategory === selectedCategory ||
          p.mainCategory === selectedCategory ||
          p.childCategory === selectedCategory ||
          p.categoryPath?.includes(selectedCategory.toLowerCase())
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        p =>
          p.title.toLowerCase().includes(q) ||
          (p.titleBn && p.titleBn.toLowerCase().includes(q)) ||
          p.description.toLowerCase().includes(q) ||
          p.mainCategory.toLowerCase().includes(q)
      );
    }
    return list;
  }, [storeProducts, selectedCategory, searchQuery]);

  // Resolve product if path is /products/:slug or /stores/:s/products/:slug
  const activeProduct = useMemo(() => {
    const m1 = currentPath.match(/^\/products\/([^/]+)$/);
    const m2 = currentPath.match(/^\/stores\/[^/]+\/products\/([^/]+)$/);
    const slug = m1?.[1] || m2?.[1];
    if (!slug) return null;
    return (
      storeProducts.find(p => p.productSlug === slug || p.oldSlugs?.includes(slug)) || null
    );
  }, [currentPath, storeProducts]);

  // Apply dynamic document title & custom favicon
  useEffect(() => {
    if (store) {
      applyStorefrontDocumentMeta(store, activeProduct?.title, activeProduct?.description);
    }
  }, [store, activeProduct]);

  // Redirect to auth modal if visiting /checkout or /chat logged out
  useEffect(() => {
    if ((currentPath === '/checkout' || currentPath === '/chat') && !currentUser) {
      setIsAuthOpen(true);
    }
  }, [currentPath, currentUser]);

  // Loading Screen (minimal & instant)
  if (loading && !store) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6">
        <div className="w-10 h-10 rounded-full border-3 border-slate-200 border-t-slate-900 animate-spin" />
        <p className="text-xs font-semibold text-slate-500 mt-3 tracking-wide">
          Loading store...
        </p>
      </div>
    );
  }

  // Store Not Found / Suspended / Subdomain Disabled (Strict Isolation: NO marketplace leakage)
  if (!store || store.status !== 'active' || store.enableSubdomain === false || store.storefrontConfig?.enabled === false) {
    const isDisabled = store && (store.enableSubdomain === false || store.storefrontConfig?.enabled === false);
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900">
            {isDisabled ? 'Store Website Offline' : 'Store Not Found'}
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            {isDisabled
              ? `${store?.storeName || 'This seller'} has not activated their standalone storefront yet.`
              : `No active storefront matches "${storeKey || 'this address'}". Please verify the web address and try again.`}
          </p>
          {isPreviewQuery && (
            <button
              type="button"
              onClick={exitPreviewToMarketplace}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const config = getEffectiveStorefrontConfig(store);
  const accent = config.primaryColor || '#047857';
  const theme = config.themeStyle;

  const isFoodTheme = theme === 'food';
  const isFashionTheme = theme === 'fashion';
  const isLeatherTheme = theme === 'footwear_leather';
  const isTechTheme = theme === 'tech';

  const pageBgClass = isFoodTheme
    ? 'bg-[#faf8f5]'
    : isTechTheme
      ? 'bg-slate-50'
      : isFashionTheme
        ? 'bg-white'
        : 'bg-slate-50/70';

  const headerBgClass = isTechTheme
    ? 'bg-slate-950 text-white border-slate-800'
    : isLeatherTheme
      ? 'bg-stone-950 text-white border-stone-800'
      : 'bg-white/95 backdrop-blur-md text-slate-900 border-slate-200/80';

  const isDarkHeader = isTechTheme || isLeatherTheme;

  const handleOpenChat = () => {
    if (!currentUser) {
      setIsAuthOpen(true);
      return;
    }
    if (store.ownerUid === currentUser.uid) {
      showToast('এটি আপনার নিজস্ব স্টোর। নিজের স্টোরের সাথে চ্যাট করা যাবে না।');
      return;
    }
    navigateStorefront('/chat');
  };

  const handleWhatsApp = () => {
    if (!store.whatsapp) return;
    const clean = store.whatsapp.replace(/[^\d+]/g, '').replace('+', '');
    const msg = encodeURIComponent(`Hello ${store.storeName}, I would like to inquire about your products.`);
    window.open(`https://wa.me/${clean}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const handleQuickAdd = (e: React.MouseEvent, prod: Product) => {
    e.stopPropagation();
    addToCart(prod, 1);
    if (currentUser) {
      setAddedProductId(prod.productId);
      setTimeout(() => setAddedProductId(prev => (prev === prod.productId ? null : prev)), 1500);
    }
  };

  const handleOrderNow = (e: React.MouseEvent, prod: Product) => {
    e.stopPropagation();
    if (!currentUser) {
      addToCart(prod, 1);
      return;
    }
    addToCart(prod, 1);
    setIsCartOpen(false);
    navigateStorefront('/checkout');
  };

  // Render Active Storefront Route
  const renderStoreContent = () => {
    // 1. Product Detail Route inside Storefront
    if (currentPath.startsWith('/products/') || /^\/stores\/[^/]+\/products\/[^/]+$/.test(currentPath)) {
      if (!activeProduct) {
        return (
          <div className="max-w-lg mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Product Not Found</h2>
            <p className="text-xs text-slate-500">This item is unavailable or removed from {store.storeName}.</p>
            <button
              onClick={() => navigateStorefront('/')}
              style={{ backgroundColor: accent }}
              className="px-5 py-2.5 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Back to {store.storeName}
            </button>
          </div>
        );
      }

      return (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
          <ProductDetailPage
            product={activeProduct}
            store={store}
            onNavigateHome={() => navigateStorefront('/')}
            onNavigateCategory={cat => {
              setSelectedCategory(cat || 'ALL');
              navigateStorefront('/');
            }}
            onNavigateStore={() => navigateStorefront('/')}
            onOpenChatWithStore={() => handleOpenChat()}
            onNavigateCheckout={() => navigateStorefront('/checkout')}
          />
        </div>
      );
    }

    // 2. Store-Scoped Checkout Route
    if (currentPath === '/checkout') {
      if (!currentUser) {
        return (
          <div className="max-w-md mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Sign In to Complete Order</h2>
            <p className="text-xs text-slate-500">Log in quickly to place your order with {store.storeName}.</p>
            <button
              onClick={() => setIsAuthOpen(true)}
              style={{ backgroundColor: accent }}
              className="px-5 py-2.5 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Sign In / Register
            </button>
          </div>
        );
      }
      return (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
          <CheckoutPage
            scopedStoreId={store.storeId}
            scopedStoreName={store.storeName}
            onBackToShopping={() => navigateStorefront('/')}
            onOrderSuccess={() => navigateStorefront('/orders')}
          />
        </div>
      );
    }

    // 3. Orders Route
    if (currentPath === '/orders') {
      return (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
          <OrdersPage
            onNavigateHome={() => navigateStorefront('/')}
            onNavigateProduct={pSlug => navigateStorefront(`/products/${pSlug}`)}
          />
        </div>
      );
    }

    // 4. Direct Seller Chat Route
    if (currentPath === '/chat') {
      if (!currentUser) {
        return (
          <div className="max-w-md mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Sign In to Message {store.storeName}</h2>
            <p className="text-xs text-slate-500">Ask questions about sizes, delivery, or bulk orders directly.</p>
            <button
              onClick={() => setIsAuthOpen(true)}
              style={{ backgroundColor: accent }}
              className="px-5 py-2.5 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Sign In / Register
            </button>
          </div>
        );
      }
      return (
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-3">
          <button
            type="button"
            onClick={() => navigateStorefront('/')}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {store.storeName}</span>
          </button>
          <RealtimeChat
            stores={[store, ...stores.filter(s => s.storeId !== store.storeId)]}
            initialStoreId={store.storeId}
            initialStoreName={store.storeName}
          />
        </div>
      );
    }

    // 5. Default Isolated Store Home ('/')
    return (
      <div className="space-y-8 pb-12">
        {/* Hero Section (Theme-Specific Brand Craft) */}
        <section className={isFashionTheme ? 'border-b border-slate-200 bg-white' : ''}>
          <div className={`${isFashionTheme ? 'max-w-[1440px] mx-auto px-0 sm:px-6 pt-0 sm:pt-5' : 'max-w-[1440px] mx-auto px-3 sm:px-6 pt-4'}`}>
            <div
              className={`relative overflow-hidden ${
                isFashionTheme
                  ? 'sm:rounded-2xl h-[240px] sm:h-[360px] lg:h-[420px]'
                  : 'rounded-2xl sm:rounded-3xl h-[210px] sm:h-[310px] lg:h-[360px]'
              } bg-slate-900 shadow-sm`}
            >
              <img
                src={store.bannerUrl || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600'}
                alt={store.storeName}
                className="w-full h-full object-cover"
              />
              <div
                className={`absolute inset-0 ${
                  isFoodTheme
                    ? 'bg-gradient-to-r from-stone-950/80 via-stone-950/45 to-transparent'
                    : 'bg-gradient-to-r from-black/75 via-black/40 to-transparent'
                }`}
              />

              {/* Brand Hero Overlay */}
              <div className="absolute inset-0 flex items-center px-5 sm:px-10 lg:px-14">
                <div className="max-w-xl space-y-2.5 sm:space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold">
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {isFoodTheme
                        ? '100% Pure & Authentic Direct Source'
                        : isFashionTheme
                          ? 'Official Collection Storefront'
                          : isLeatherTheme
                            ? 'Crafted Quality & Heritage'
                            : 'Official Brand Storefront'}
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight">
                    {store.storeName}
                  </h1>

                  <p className="text-xs sm:text-sm text-white/90 font-medium max-w-md line-clamp-2">
                    {config.tagline || config.aboutStore}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <a
                      href="#store-catalog"
                      style={{ backgroundColor: accent }}
                      className="px-5 py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl shadow-lg hover:opacity-95 transition-opacity inline-flex items-center gap-2"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{isFoodTheme ? 'Order Pure Products' : 'Shop Collection'}</span>
                    </a>

                    {store.whatsapp && (
                      <button
                        type="button"
                        onClick={handleWhatsApp}
                        className="px-4 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-md text-white border border-white/25 text-xs sm:text-sm font-bold rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <WhatsAppIcon className="w-4 h-4 fill-white" />
                        <span>WhatsApp Order</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust & Purity Strip (Especially prominent for Ghorer Bazar / Food & Retail brands) */}
        {config.showPolicyBar !== false && (
          <section className="max-w-[1440px] mx-auto px-3 sm:px-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                <div
                  style={{ backgroundColor: `${accent}15`, color: accent }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {isFoodTheme ? '100% Pure & Natural' : '100% Authentic'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">Direct from {store.storeName}</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                <div
                  style={{ backgroundColor: `${accent}15`, color: accent }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                >
                  <Truck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">Fast COD Delivery</p>
                  <p className="text-[11px] text-slate-500 truncate">24–48h Dhaka • Nationwide</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                <div
                  style={{ backgroundColor: `${accent}15`, color: accent }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                >
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">Easy 7-Day Return</p>
                  <p className="text-[11px] text-slate-500 truncate">Check before payment</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                <div
                  style={{ backgroundColor: `${accent}15`, color: accent }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                >
                  <Star className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {store.rating || 4.9}★ Rated Store
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{store.totalSales || 100}+ happy orders</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Store Catalog & In-Store Category Tabs */}
        <section id="store-catalog" className="max-w-[1440px] mx-auto px-3 sm:px-6 space-y-5">
          {/* Header & Category Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5">
            <div>
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">
                {selectedCategory === 'ALL'
                  ? isFashionTheme
                    ? 'Featured Collection'
                    : isFoodTheme
                      ? 'Our Pure Catalog'
                      : 'All Products'
                  : selectedCategory}
              </h2>
              <p className="text-xs text-slate-500">
                Showing {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'} exclusively from {store.storeName}
              </p>
            </div>

            {/* Category Filter Tabs */}
            {storeCategories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  style={selectedCategory === 'ALL' ? { backgroundColor: accent, color: '#ffffff' } : undefined}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedCategory === 'ALL'
                      ? 'shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  All ({storeProducts.length})
                </button>
                {storeCategories.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={selectedCategory === cat ? { backgroundColor: accent, color: '#ffffff' } : undefined}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      selectedCategory === cat
                        ? 'shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
              <ShoppingBag className="w-12 h-12 stroke-1 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                {searchQuery ? `No products found matching "${searchQuery}"` : 'No products listed yet.'}
              </p>
              {(searchQuery || selectedCategory !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('ALL');
                  }}
                  style={{ backgroundColor: accent }}
                  className="px-4 py-2 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  View All Products
                </button>
              )}
            </div>
          ) : (
            <div
              className={`grid gap-3 sm:gap-4 ${
                isFashionTheme || isLeatherTheme
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
              }`}
            >
              {filteredProducts.map(prod => {
                const discountPct =
                  prod.originalPrice && prod.originalPrice > prod.price
                    ? Math.round(((prod.originalPrice - prod.price) / prod.originalPrice) * 100)
                    : 0;
                const isJustAdded = addedProductId === prod.productId;

                return (
                  <div
                    key={prod.productId}
                    onClick={() => navigateStorefront(`/products/${prod.productSlug}`)}
                    className={`group bg-white border border-slate-200/90 hover:border-slate-300 overflow-hidden transition-all duration-200 hover:shadow-lg flex flex-col cursor-pointer ${
                      isFashionTheme || isLeatherTheme ? 'rounded-2xl' : 'rounded-2xl sm:rounded-3xl'
                    }`}
                  >
                    {/* Product Image */}
                    <div
                      className={`relative bg-slate-100 overflow-hidden ${
                        isFashionTheme ? 'aspect-[4/5]' : 'aspect-square'
                      }`}
                    >
                      <img
                        src={prod.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600'}
                        alt={prod.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {prod.images?.[1] && (
                        <img
                          src={prod.images[1]}
                          alt={prod.title}
                          loading="lazy"
                          className="hidden sm:block absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        />
                      )}

                      {discountPct > 0 && (
                        <span
                          style={{ backgroundColor: accent }}
                          className="absolute top-2.5 left-2.5 px-2 py-0.5 text-white text-[10px] font-black rounded-md shadow-xs"
                        >
                          -{discountPct}%
                        </span>
                      )}

                      {prod.stock <= 0 && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <span className="px-3 py-1 bg-white text-slate-900 text-xs font-black rounded-lg">
                            Sold Out
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Product Info */}
                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between space-y-2.5">
                      <div className="space-y-1">
                        {prod.subCategory && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                            {prod.subCategory}
                          </span>
                        )}
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:opacity-80">
                          {prod.title}
                        </h3>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-sm sm:text-base font-black text-slate-900">
                            ৳{prod.price.toLocaleString()}
                          </span>
                          {prod.originalPrice && prod.originalPrice > prod.price && (
                            <span className="text-[11px] text-slate-400 line-through">
                              ৳{prod.originalPrice.toLocaleString()}
                            </span>
                          )}
                        </div>

                        {/* Quick Action Row */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={prod.stock <= 0}
                            onClick={e => handleQuickAdd(e, prod)}
                            className="flex-1 py-2 px-2.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {isJustAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                                <span className="text-emerald-700">Added</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>Add</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={prod.stock <= 0}
                            onClick={e => handleOrderNow(e, prod)}
                            style={{ backgroundColor: accent }}
                            className="flex-1 py-2 px-2.5 rounded-xl text-white text-[11px] font-bold hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer"
                          >
                            Order Now
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  };

  return (
    <div className={`min-h-screen flex flex-col font-sans ${pageBgClass} pb-16 xl:pb-0`}>
      {/* Optional Announcement Strip */}
      {config.announcementText && (
        <div
          style={{ backgroundColor: accent }}
          className="text-white text-[11px] sm:text-xs font-bold py-1.5 px-4 text-center tracking-wide"
        >
          {config.announcementText}
        </div>
      )}

      {/* Isolated Storefront Header (ONLY this seller's identity & navigation) */}
      <header className={`sticky top-0 z-40 border-b ${headerBgClass}`}>
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Seller Brand Logo & Name */}
          <button
            type="button"
            onClick={() => navigateStorefront('/')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer shrink-0"
          >
            <img
              src={store.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
              alt={store.storeName}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-slate-200/60 bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="font-black text-sm sm:text-base tracking-tight truncate max-w-[140px] sm:max-w-[240px]">
                  {store.storeName}
                </span>
                <VerifiedBadge size="xs" />
              </div>
              <span className={`text-[10px] font-medium block truncate max-w-[160px] sm:max-w-[240px] ${isDarkHeader ? 'text-slate-400' : 'text-slate-500'}`}>
                {config.tagline || `${getStoreSubdomain(store)}.sodaipur.com`}
              </span>
            </div>
          </button>

          {/* In-Store Search Bar (Searches ONLY this store's inventory) */}
          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isDarkHeader ? 'text-slate-400' : 'text-slate-400'}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                if (currentPath !== '/') navigateStorefront('/');
              }}
              placeholder={`Search products in ${store.storeName}...`}
              className={`w-full pl-10 pr-4 py-2 rounded-xl text-xs font-medium border focus:outline-none ${
                isDarkHeader
                  ? 'bg-white/10 border-white/15 text-white placeholder:text-slate-400 focus:bg-white/15'
                  : 'bg-slate-100/80 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:bg-white'
              }`}
            />
          </div>

          {/* Isolated Store Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenChat}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                isDarkHeader
                  ? 'border-white/15 bg-white/10 hover:bg-white/20 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>

            <button
              type="button"
              onClick={() => navigateStorefront('/orders')}
              title="My Orders"
              className={`p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                isDarkHeader
                  ? 'border-white/15 bg-white/10 hover:bg-white/20 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Package className="w-4 h-4" />
              <span className="hidden lg:inline">Orders</span>
            </button>

            <button
              type="button"
              onClick={() => (currentUser ? navigateStorefront('/orders') : setIsAuthOpen(true))}
              title={currentUser ? 'Account' : 'Sign In'}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isDarkHeader
                  ? 'border-white/15 bg-white/10 hover:bg-white/20 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <User className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              style={{ backgroundColor: accent }}
              className="relative px-3 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              {scopedCartCount > 0 && (
                <span className="px-1.5 py-0.2 bg-white text-slate-900 rounded-full text-[10px] font-black">
                  {scopedCartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar inside Store Header */}
        <div className={`md:hidden px-3 pb-2.5 ${isDarkHeader ? '' : ''}`}>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                if (currentPath !== '/') navigateStorefront('/');
              }}
              placeholder={`Search in ${store.storeName}...`}
              className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs border focus:outline-none ${
                isDarkHeader
                  ? 'bg-white/10 border-white/15 text-white placeholder:text-slate-400'
                  : 'bg-slate-100 border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{renderStoreContent()}</main>

      {/* Isolated Seller-Only Footer (NO Sodaipur footer links/branding) */}
      <footer className="bg-slate-950 text-slate-300 border-t border-slate-900 mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          {/* Seller Brand Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src={store.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
                alt={store.storeName}
                className="w-9 h-9 rounded-xl object-cover bg-white"
              />
              <div>
                <h3 className="font-black text-sm text-white flex items-center gap-1">
                  <span>{store.storeName}</span>
                  <VerifiedBadge size="xs" />
                </h3>
                <span className="text-[11px] text-slate-400">{getStoreSubdomain(store)}.sodaipur.com</span>
              </div>
            </div>
            <p className="text-slate-400 leading-relaxed">{config.aboutStore}</p>
          </div>

          {/* Store Quick Links */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Shop</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li>
                <button onClick={() => navigateStorefront('/')} className="hover:text-white cursor-pointer">
                  All Products ({storeProducts.length})
                </button>
              </li>
              <li>
                <button onClick={() => navigateStorefront('/orders')} className="hover:text-white cursor-pointer">
                  Track My Order
                </button>
              </li>
              <li>
                <button onClick={() => setIsCartOpen(true)} className="hover:text-white cursor-pointer">
                  Shopping Bag ({scopedCartCount})
                </button>
              </li>
            </ul>
          </div>

          {/* Store Policies */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Policies & Info</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li>
                <button onClick={() => setPolicyModal('about')} className="hover:text-white cursor-pointer">
                  About {store.storeName}
                </button>
              </li>
              <li>
                <button onClick={() => setPolicyModal('shipping')} className="hover:text-white cursor-pointer">
                  Shipping & Delivery Policy
                </button>
              </li>
              <li>
                <button onClick={() => setPolicyModal('return')} className="hover:text-white cursor-pointer">
                  Return & Exchange Policy
                </button>
              </li>
              <li>
                <button onClick={() => setPolicyModal('privacy')} className="hover:text-white cursor-pointer">
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>

          {/* Contact Seller Directly */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Contact Us</h4>
            <div className="space-y-2 text-slate-400">
              {store.address && (
                <p className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                  <span>{store.address}</span>
                </p>
              )}
              {store.phone && (
                <a href={`tel:${store.phone}`} className="flex items-center gap-2 hover:text-white">
                  <Phone className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  <span>{store.phone}</span>
                </a>
              )}
              {store.whatsapp && (
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer mt-1"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 fill-white" />
                  <span>WhatsApp Support</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-900 py-4 px-4 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} {store.storeName}. All rights reserved.
        </div>
      </footer>

      {/* Mobile Bottom Navigation (Strictly Scoped to This Store) */}
      <nav className="xl:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-4 gap-1 text-[10px] font-bold">
        <button
          type="button"
          onClick={() => navigateStorefront('/')}
          style={currentPath === '/' ? { color: accent } : undefined}
          className={`flex flex-col items-center py-1 cursor-pointer ${currentPath === '/' ? '' : 'text-slate-500'}`}
        >
          <ShoppingBag className="w-4 h-4 mb-0.5" />
          <span>Shop</span>
        </button>
        <button
          type="button"
          onClick={() => navigateStorefront('/orders')}
          style={currentPath === '/orders' ? { color: accent } : undefined}
          className={`flex flex-col items-center py-1 cursor-pointer ${currentPath === '/orders' ? '' : 'text-slate-500'}`}
        >
          <Package className="w-4 h-4 mb-0.5" />
          <span>Orders</span>
        </button>
        <button
          type="button"
          onClick={handleOpenChat}
          style={currentPath === '/chat' ? { color: accent } : undefined}
          className={`flex flex-col items-center py-1 cursor-pointer ${currentPath === '/chat' ? '' : 'text-slate-500'}`}
        >
          <MessageSquare className="w-4 h-4 mb-0.5" />
          <span>Chat</span>
        </button>
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="flex flex-col items-center py-1 text-slate-600 relative cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4 mb-0.5" />
          <span>Bag ({scopedCartCount})</span>
        </button>
      </nav>

      {/* Store-Scoped Floating Cart & Drawer */}
      <MobileFloatingCart scopedStoreId={store.storeId} />
      <CartDrawer
        scopedStoreId={store.storeId}
        scopedStoreName={store.storeName}
        onNavigateCheckout={() => navigateStorefront('/checkout')}
        onNavigateProduct={pSlug => navigateStorefront(`/products/${pSlug}`)}
      />

      {/* Auth Modal */}
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

      {/* Policy Modal */}
      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setPolicyModal(null)} />
          <div className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl z-10 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-base text-slate-900">
                {policyModal === 'about' && `About ${store.storeName}`}
                {policyModal === 'shipping' && 'Shipping & Delivery Policy'}
                {policyModal === 'return' && 'Return & Exchange Policy'}
                {policyModal === 'privacy' && 'Privacy Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {policyModal === 'about' && config.aboutStore}
              {policyModal === 'shipping' && config.shippingPolicy}
              {policyModal === 'return' && config.returnPolicy}
              {policyModal === 'privacy' && config.privacyPolicy}
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                style={{ backgroundColor: accent }}
                className="px-4 py-2 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Mode Exit Pill (ONLY shown when testing via ?storefront= on staging/localhost, NEVER on *.sodaipur.com) */}
      {isPreviewQuery && (
        <div className="fixed bottom-16 xl:bottom-4 left-3 z-50 bg-slate-900/95 backdrop-blur-md text-white px-3.5 py-2 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-2.5 text-[11px] font-bold">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="truncate max-w-[180px] sm:max-w-none">
            Preview: {getStoreSubdomain(store)}.sodaipur.com
          </span>
          <button
            type="button"
            onClick={exitPreviewToMarketplace}
            className="px-2.5 py-1 bg-white text-slate-900 hover:bg-slate-100 rounded-lg text-[10px] font-black cursor-pointer"
          >
            Exit Preview
          </button>
        </div>
      )}

      {/* Toast Notice */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-semibold border border-slate-700">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
