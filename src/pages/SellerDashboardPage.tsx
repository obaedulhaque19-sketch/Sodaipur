import React, { useState, useEffect } from 'react';
import { 
  Store as StoreIcon, 
  Plus, 
  Package, 
  MessageSquare, 
  Settings, 
  Upload, 
  Trash2, 
  Edit, 
  Check, 
  Star, 
  AlertCircle, 
  Layers, 
  DollarSign, 
  ShoppingBag, 
  Image as ImageIcon,
  Loader2,
  ChevronDown,
  ArrowLeftRight,
  X,
  User as UserIcon,
  Camera,
  Globe,
  Copy,
  ExternalLink,
  Palette
} from 'lucide-react';
import type { Category, Store, Product, Order, StorefrontThemeStyle } from '../types';
import { CategoryCascadeSelector } from '../components/product/CategoryCascadeSelector';
import { RealtimeChat } from '../components/chat/RealtimeChat';
import { VerifiedBadge, VerifiedStoreName } from '../components/common/VerifiedBadge';
import { 
  createStore, 
  updateStore,
  createProduct, 
  updateProduct, 
  deleteProduct, 
  subscribeStoreOrders, 
  updateOrderStatus,
  isSubdomainAvailable
} from '../lib/firestoreService';
import { uploadToCloudinary, uploadMultipleToCloudinary } from '../lib/cloudinary';
import { generateStoreSlug } from '../lib/slugify';
import {
  sanitizeSubdomain,
  getStoreSubdomain,
  getStorefrontPublicUrl,
  isStoreWebsiteEnabled,
  openStorefrontWebsite,
  getEffectiveStorefrontConfig,
  STOREFRONT_THEME_OPTIONS,
  STOREFRONT_COLOR_PRESETS
} from '../lib/subdomain';
import { useAuth } from '../context/AuthContext';

interface SellerDashboardProps {
  categories: Category[];
  stores: Store[];
  products: Product[];
  initialTab?: 'overview' | 'inventory' | 'new_product' | 'orders' | 'chat' | 'website' | 'settings';
  onNavigateProduct: (slug: string) => void;
  onNavigate?: (path: string) => void;
}

export const SellerDashboardPage: React.FC<SellerDashboardProps> = ({
  categories,
  stores,
  products,
  initialTab = 'overview',
  onNavigateProduct,
  onNavigate
}) => {
  const { currentUser, userProfile, persona, switchAccount, switchStore, updateProfileData } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'inventory' | 'new_product' | 'orders' | 'chat' | 'website' | 'settings'>(initialTab);

  // Store Media & Customer Avatar Live Update States
  const [isUpdatingLogo, setIsUpdatingLogo] = useState(false);
  const [isUpdatingBanner, setIsUpdatingBanner] = useState(false);
  const [isUpdatingCustomerAvatar, setIsUpdatingCustomerAvatar] = useState(false);

  const handleUpdateStoreLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myStore) return;
    setIsUpdatingLogo(true);
    try {
      const url = await uploadToCloudinary(file, 'image', 'logo_500');
      await updateStore(myStore.storeId, { logoUrl: url });
      myStore.logoUrl = url;
      if (persona?.type === 'store' && persona?.storeId === myStore.storeId) {
        await updateProfileData({ activeStoreLogo: url });
      }
    } catch (err) {
      console.error('Failed to update store logo:', err);
    } finally {
      setIsUpdatingLogo(false);
    }
  };

  const handleUpdateStoreBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myStore) return;
    setIsUpdatingBanner(true);
    try {
      const url = await uploadToCloudinary(file, 'image', 'banner');
      await updateStore(myStore.storeId, { bannerUrl: url });
      myStore.bannerUrl = url;
    } catch (err) {
      console.error('Failed to update store banner:', err);
    } finally {
      setIsUpdatingBanner(false);
    }
  };

  const handleUpdateCustomerAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUpdatingCustomerAvatar(true);
    try {
      const url = await uploadToCloudinary(file, 'image', 'avatar_500');
      await updateProfileData({ avatarUrl: url });
    } catch (err) {
      console.error('Failed to update customer avatar:', err);
    } finally {
      setIsUpdatingCustomerAvatar(false);
    }
  };

  useEffect(() => {
    if (initialTab === 'chat' && onNavigate) {
      onNavigate('/chat');
    }
  }, [initialTab, onNavigate]);

  // Stores owned by this user account (up to 10)
  const userStores = stores.filter(s => 
    s.ownerUid === userProfile?.uid || 
    (currentUser?.uid && s.ownerUid === currentUser.uid) || 
    userProfile?.storeIds?.includes(s.storeId) || 
    s.storeId === userProfile?.storeId
  );

  // Store currently connected/active
  const myStore =
    userStores.find(s => s.storeId === persona?.storeId) ||
    userStores.find(s => s.storeId === userProfile?.activeStoreId) ||
    userStores.find(s => s.storeId === userProfile?.storeId) ||
    userStores[0];

  // Store Onboarding Form State
  const [showNewStoreModal, setShowNewStoreModal] = useState(false);
  const [showSwitcherModal, setShowSwitcherModal] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [storeWhatsapp, setStoreWhatsapp] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeLogoFile, setStoreLogoFile] = useState<File | null>(null);
  const [storeBannerFile, setStoreBannerFile] = useState<File | null>(null);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [previewSlug, setPreviewSlug] = useState('');
  const [onboardEnableWebsite, setOnboardEnableWebsite] = useState(true);
  const [onboardSubdomain, setOnboardSubdomain] = useState('');
  const [onboardSubdomainEdited, setOnboardSubdomainEdited] = useState(false);
  const [onboardThemeStyle, setOnboardThemeStyle] = useState<StorefrontThemeStyle>('general');

  // Update slug & default subdomain preview as store name types
  useEffect(() => {
    if (storeName) {
      const slug = generateStoreSlug(storeName);
      setPreviewSlug(slug);
      if (!onboardSubdomainEdited) {
        setOnboardSubdomain(sanitizeSubdomain(slug));
      }
    }
  }, [storeName, onboardSubdomainEdited]);

  // Active Store Website Customization State
  const [webEnabled, setWebEnabled] = useState(true);
  const [webSubdomain, setWebSubdomain] = useState('');
  const [webThemeStyle, setWebThemeStyle] = useState<StorefrontThemeStyle>('general');
  const [webPrimaryColor, setWebPrimaryColor] = useState('#047857');
  const [webFaviconUrl, setWebFaviconUrl] = useState('');
  const [webTagline, setWebTagline] = useState('');
  const [webAnnouncement, setWebAnnouncement] = useState('');
  const [webAbout, setWebAbout] = useState('');
  const [webShippingPolicy, setWebShippingPolicy] = useState('');
  const [webReturnPolicy, setWebReturnPolicy] = useState('');
  const [webPrivacyPolicy, setWebPrivacyPolicy] = useState('');
  const [webShowPolicyBar, setWebShowPolicyBar] = useState(true);
  const [isSavingWebsite, setIsSavingWebsite] = useState(false);
  const [isUploadingFavicon, setIsUploadingFavicon] = useState(false);
  const [websiteSaveMsg, setWebsiteSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);

  useEffect(() => {
    if (!myStore) return;
    const eff = getEffectiveStorefrontConfig(myStore);
    setWebEnabled(isStoreWebsiteEnabled(myStore));
    setWebSubdomain(getStoreSubdomain(myStore));
    setWebThemeStyle(eff.themeStyle);
    setWebPrimaryColor(eff.primaryColor || '#047857');
    setWebFaviconUrl(eff.faviconUrl || myStore.logoUrl || '');
    setWebTagline(eff.tagline || '');
    setWebAnnouncement(eff.announcementText || '');
    setWebAbout(eff.aboutStore || '');
    setWebShippingPolicy(eff.shippingPolicy || '');
    setWebReturnPolicy(eff.returnPolicy || '');
    setWebPrivacyPolicy(eff.privacyPolicy || '');
    setWebShowPolicyBar(eff.showPolicyBar !== false);
    setWebsiteSaveMsg(null);
  }, [myStore?.storeId]);

  const handleUploadFavicon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myStore) return;
    setIsUploadingFavicon(true);
    try {
      const url = await uploadToCloudinary(file, 'image', 'logo_500');
      setWebFaviconUrl(url);
    } catch (err) {
      console.error('Favicon upload failed:', err);
    } finally {
      setIsUploadingFavicon(false);
    }
  };

  const handleSaveWebsiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myStore) return;
    setIsSavingWebsite(true);
    setWebsiteSaveMsg(null);

    try {
      const cleanSub = sanitizeSubdomain(webSubdomain) || getStoreSubdomain(myStore);
      const available = await isSubdomainAvailable(cleanSub, myStore.storeId);
      if (!available) {
        setWebsiteSaveMsg({
          type: 'err',
          text: `"${cleanSub}.sodaipur.com" ইতিমধ্যে ব্যবহৃত হচ্ছে বা সংরক্ষিত। অন্য একটি নাম দিন।`,
        });
        setIsSavingWebsite(false);
        return;
      }

      const nextConfig = {
        enabled: webEnabled,
        themeStyle: webThemeStyle,
        primaryColor: webPrimaryColor,
        faviconUrl: webFaviconUrl || myStore.logoUrl || '',
        tagline: webTagline.trim(),
        announcementText: webAnnouncement.trim(),
        showPolicyBar: webShowPolicyBar,
        aboutStore: webAbout.trim(),
        shippingPolicy: webShippingPolicy.trim(),
        returnPolicy: webReturnPolicy.trim(),
        privacyPolicy: webPrivacyPolicy.trim(),
      };

      await updateStore(myStore.storeId, {
        subdomain: cleanSub,
        enableSubdomain: webEnabled,
        storefrontConfig: nextConfig,
      });

      myStore.subdomain = cleanSub;
      myStore.enableSubdomain = webEnabled;
      myStore.storefrontConfig = nextConfig;
      setWebSubdomain(cleanSub);

      setWebsiteSaveMsg({
        type: 'ok',
        text: `সেটিংস সেভ হয়েছে! আপনার ওয়েবসাইট: ${cleanSub}.sodaipur.com`,
      });
    } catch (err: any) {
      setWebsiteSaveMsg({
        type: 'err',
        text: err?.message || 'সেটিংস সেভ করতে সমস্যা হয়েছে।',
      });
    } finally {
      setIsSavingWebsite(false);
    }
  };

  // New Product Form State
  const [prodTitleEn, setProdTitleEn] = useState('');
  const [prodTitleBn, setProdTitleBn] = useState('');
  const [prodPrice, setProdPrice] = useState<number | ''>('');
  const [prodOriginalPrice, setProdOriginalPrice] = useState<number | ''>('');
  const [prodStock, setProdStock] = useState<number | ''>('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodVideoUrl, setProdVideoUrl] = useState('');
  const [prodIsFeatured, setProdIsFeatured] = useState(false);
  const [prodImages, setProdImages] = useState<File[]>([]);
  const [prodImagePreviews, setProdImagePreviews] = useState<string[]>([]);
  const [prodUploading, setProdUploading] = useState(false);
  const [prodUploadError, setProdUploadError] = useState<string | null>(null);
  const [prodUploadSuccess, setProdUploadSuccess] = useState<string | null>(null);
  const [categoryData, setCategoryData] = useState<{
    mainCategory: string;
    subCategory?: string;
    childCategory?: string;
    microCategory?: string;
    categoryPath: string[];
  }>({
    mainCategory: "Men's Fashion",
    subCategory: 'Men Clothing',
    childCategory: 'Tops & T-Shirts',
    microCategory: 'Polo T-Shirts',
    categoryPath: ['mens-fashion', 'men-clothing', 'tops-t-shirts', 'polo-t-shirts']
  });

  // Orders received for this store
  const [storeOrders, setStoreOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (myStore?.storeId) {
      const unsub = subscribeStoreOrders(myStore.storeId, setStoreOrders);
      return () => unsub();
    }
  }, [myStore?.storeId]);

  // Filter products scoped strictly to storeId == currentUser.storeId
  const myProducts = myStore ? products.filter(p => p.storeId === myStore.storeId) : [];

  // Quick edit stock & price inline
  const handleQuickUpdate = async (productId: string, updates: Partial<Product>) => {
    try {
      await updateProduct(productId, updates);
    } catch (e) {
      console.error('Failed to update product:', e);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (window.confirm('Are you sure you want to delete this product listing?')) {
      try {
        await deleteProduct(productId);
      } catch (e) {
        console.error('Delete product error:', e);
      }
    }
  };

  // Handle Store Onboarding Submission (With Auto-Compress to lightweight KB)
  const handleOnboardStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser && !userProfile) return;

    if (userStores.length >= 10) {
      setOnboardingError('আপনি ইতিমধ্যে সর্বোচ্চ ১০টি স্টোর তৈরি করেছেন (Maximum 10 stores limit reached)।');
      return;
    }

    setOnboardingLoading(true);
    setOnboardingError(null);

    try {
      let logoUrl = 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160';
      let bannerUrl = 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200';

      if (storeLogoFile) {
        logoUrl = await uploadToCloudinary(storeLogoFile, 'image', 'logo_500');
      }
      if (storeBannerFile) {
        bannerUrl = await uploadToCloudinary(storeBannerFile, 'image', 'banner');
      }

      const uid = userProfile?.uid || currentUser?.uid || 'owner_tts_user';
      const selectedThemeOption = STOREFRONT_THEME_OPTIONS.find(t => t.id === onboardThemeStyle);
      const newStore = await createStore(uid, {
        storeName,
        whatsapp: storeWhatsapp,
        phone: storePhone,
        address: storeAddress,
        logoUrl,
        bannerUrl,
        subdomain: onboardSubdomain || previewSlug,
        enableSubdomain: onboardEnableWebsite,
        storefrontConfig: {
          enabled: onboardEnableWebsite,
          themeStyle: onboardThemeStyle,
          primaryColor: selectedThemeOption?.defaultColor || '#047857',
          faviconUrl: logoUrl,
          showPolicyBar: true,
        },
      });

      // Automatically connect to the newly created store
      await switchAccount(newStore.storeId, newStore.storeName, newStore.logoUrl);

      // Clear onboarding form inputs
      setStoreName('');
      setStoreWhatsapp('');
      setStorePhone('');
      setStoreAddress('');
      setStoreLogoFile(null);
      setStoreBannerFile(null);
      setOnboardSubdomain('');
      setOnboardSubdomainEdited(false);
      setOnboardEnableWebsite(true);
      setShowNewStoreModal(false);
      setActiveTab('overview');
    } catch (err: any) {
      console.error('Store registration failed:', err);
      setOnboardingError(err.message || 'স্টোর তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setOnboardingLoading(false);
    }
  };

  // Handle Multi-Image Selection for Product
  const handleProductImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setProdUploadError(null);
      setProdImages(prev => [...prev, ...files]);
      files.forEach(file => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setProdImagePreviews(prev => [...prev, reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });
      e.target.value = '';
    }
  };

  // Handle Product Upload (Auto-compressed to lightweight KB)
  const handleCreateProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myStore) {
      setProdUploadError('প্রোডাক্ট আপলোড করার আগে আপনার একটি স্টোর কানেক্ট করুন।');
      return;
    }
    if (!currentUser) {
      setProdUploadError('প্রোডাক্ট আপলোড করতে আপনার অ্যাকাউন্টে সাইন-ইন থাকা প্রয়োজন।');
      return;
    }

    setProdUploading(true);
    setProdUploadError(null);
    setProdUploadSuccess(null);

    try {
      let finalImages: string[] = [];

      if (prodImages.length > 0) {
        finalImages = await uploadMultipleToCloudinary(prodImages, 'image', 'product');
      } else {
        // High quality placeholder
        finalImages = ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800'];
      }

      // Guard against Firestore 1MB document limit when local DataURL fallback is used
      const totalMediaBytes = finalImages.reduce((acc, url) => acc + (url?.length || 0), 0);
      if (totalMediaBytes > 880_000) {
        throw new Error('নির্বাচিত ছবিগুলোর মোট সাইজ বেশি হয়ে গেছে। অনুগ্রহ করে ১-৪টি ছবি দিয়ে আবার চেষ্টা করুন।');
      }

      await createProduct({
        storeId: myStore.storeId,
        ownerUid: currentUser.uid || userProfile?.uid || myStore.ownerUid,
        storeName: myStore.storeName,
        storeLogo: myStore.logoUrl || '',
        title: prodTitleEn.trim(),
        titleBn: prodTitleBn.trim(),
        price: Number(prodPrice),
        originalPrice: prodOriginalPrice ? Number(prodOriginalPrice) : undefined,
        stock: Number(prodStock),
        categoryPath: categoryData.categoryPath,
        mainCategory: categoryData.mainCategory,
        subCategory: categoryData.subCategory || '',
        childCategory: categoryData.childCategory || '',
        microCategory: categoryData.microCategory || '',
        description: prodDescription.trim(),
        images: finalImages,
        videoUrl: prodVideoUrl.trim() || undefined,
        isFeatured: prodIsFeatured,
        status: 'approved'
      });

      // Reset form
      setProdTitleEn('');
      setProdTitleBn('');
      setProdPrice('');
      setProdOriginalPrice('');
      setProdStock('');
      setProdDescription('');
      setProdVideoUrl('');
      setProdIsFeatured(false);
      setProdImages([]);
      setProdImagePreviews([]);
      setProdUploadSuccess('প্রোডাক্ট সফলভাবে আপলোড হয়েছে!');
      setActiveTab('inventory');
    } catch (err: any) {
      console.error('Failed to create product:', err);
      setProdUploadError(err?.message || 'প্রোডাক্ট আপলোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setProdUploading(false);
    }
  };

  // Render the Store Registration Form (used for first store or creating additional stores up to 10)
  const renderStoreRegistrationForm = (isModal: boolean = false) => (
    <div className={`bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-10 shadow-lg ${isModal ? 'mb-6' : 'max-w-2xl mx-auto py-8'}`}>
      <div className="text-center mb-6">
        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto mb-3">
          <StoreIcon className="w-7 h-7" />
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
          {userStores.length > 0 ? `Open Another Store (${userStores.length + 1}/10)` : 'Open Your Store on Sodaipur'}
        </h2>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          আপনার কাস্টমার অ্যাকাউন্টের মাধ্যমে সর্বোচ্চ ১০টি স্টোর খুলতে এবং পরিচালনা করতে পারবেন।
        </p>
      </div>

      {onboardingError && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {onboardingError}
        </div>
      )}

      <form onSubmit={handleOnboardStore} className="space-y-4 text-xs">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Store Name *</label>
          <input
            type="text"
            required
            value={storeName}
            onChange={e => setStoreName(e.target.value)}
            placeholder="e.g. Dhaka Heritage Mart"
            className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
          />
          {previewSlug && (
            <p className="text-[11px] text-emerald-700 font-semibold mt-1">
              Unique Slug Preview: <span className="font-mono">sodaipur.com/stores/{previewSlug}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">WhatsApp Number *</label>
            <input
              type="text"
              required
              value={storeWhatsapp}
              onChange={e => setStoreWhatsapp(e.target.value)}
              placeholder="+8801700000000"
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
            <input
              type="text"
              required
              value={storePhone}
              onChange={e => setStorePhone(e.target.value)}
              placeholder="+8801800000000"
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
            />
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Store Physical / Pickup Address *</label>
          <textarea
            required
            rows={2}
            value={storeAddress}
            onChange={e => setStoreAddress(e.target.value)}
            placeholder="Shop 14, Level 3, Eastern Plaza, Hatirpool, Dhaka"
            className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Store Logo / লোগো * <span className="text-emerald-700 font-semibold">(সাইজ: ৫০০ × ৫০০ পিক্সেল)</span>
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={e => setStoreLogoFile(e.target.files?.[0] || null)}
              className="w-full text-[11px] text-slate-500"
            />
            <p className="text-[10px] text-slate-400 mt-0.5">অটোমেটিক্যালি হাই-কোয়ালিটি হালকা কেবি (KB) ফরম্যাটে সেভ হবে</p>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Store Banner / ব্যানার * <span className="text-emerald-700 font-semibold">(সাইজ: ১২০০ × ৩৫০ পিক্সেল)</span>
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={e => setStoreBannerFile(e.target.files?.[0] || null)}
              className="w-full text-[11px] text-slate-500"
            />
            <p className="text-[10px] text-slate-400 mt-0.5">অটোমেটিক্যালি হাই-কোয়ালিটি হালকা কেবি (KB) ফরম্যাটে সেভ হবে</p>
          </div>
        </div>

        {/* Standalone Storefront Website Opt-In Permission & Theme Selection */}
        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={onboardEnableWebsite}
              onChange={e => setOnboardEnableWebsite(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-emerald-700"
            />
            <div>
              <span className="font-extrabold text-slate-900 block">
                হ্যাঁ, আমার স্টোরের জন্য আলাদা ওয়েবসাইট (<span className="font-mono text-emerald-800">{onboardSubdomain || 'yourstore'}.sodaipur.com</span>) চালু করুন
              </span>
              <span className="text-[11px] text-slate-600 block mt-0.5">
                ক্রেতারা আপনার নিজস্ব ওয়েবসাইট ভিজিট করে শুধুমাত্র আপনার পণ্য ও ব্র্যান্ডিং দেখতে এবং অর্ডার করতে পারবে। সব অর্ডার এই ড্যাশবোর্ডেই আসবে।
              </span>
            </div>
          </label>

          {onboardEnableWebsite && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Website Subdomain Address</label>
                <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden">
                  <input
                    type="text"
                    value={onboardSubdomain}
                    onChange={e => {
                      setOnboardSubdomainEdited(true);
                      setOnboardSubdomain(sanitizeSubdomain(e.target.value));
                    }}
                    placeholder="yourstore"
                    className="flex-1 min-w-0 px-2.5 py-2 text-xs font-mono focus:outline-none"
                  />
                  <span className="px-2.5 py-2 bg-slate-100 text-slate-600 font-mono text-[11px] border-l border-slate-200 shrink-0">
                    .sodaipur.com
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Website Category Style</label>
                <select
                  value={onboardThemeStyle}
                  onChange={e => setOnboardThemeStyle(e.target.value as StorefrontThemeStyle)}
                  className="w-full p-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-emerald-600"
                >
                  {STOREFRONT_THEME_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name} ({opt.nameBn})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 pt-2">
          {isModal && (
            <button
              type="button"
              onClick={() => { setShowNewStoreModal(false); setOnboardingError(null); }}
              className="flex-1 py-3 border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={onboardingLoading}
            className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
          >
            {onboardingLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Optimizing Media & Provisioning Store...</span>
              </>
            ) : (
              <>
                <StoreIcon className="w-4 h-4" />
                <span>{userStores.length > 0 ? 'Create & Connect Store' : 'Complete Store Registration'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );

  // If user has no store at all yet, show Customer Account Hub with Onboarding Flow
  if (userStores.length === 0) {
    return (
      <div className="pb-16 space-y-6">
        {/* Account Switcher Hub showing Customer Account (1 of 11) */}
        <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-6 shadow-md border border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <StoreIcon className="w-5 h-5 text-emerald-400" />
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight">Accounts Management / অ্যাকাউন্ট ব্যবস্থাপনা</h2>
                <span className="px-2.5 py-0.5 bg-emerald-950 text-emerald-400 border border-emerald-800/60 rounded-full text-[10px] font-bold">
                  1/11 Accounts Active (1 Customer + 0 Stores)
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                আপনার ১টি কাস্টমার আইডি সবসময় থাকবে এবং এর পাশাপাশি সর্বোচ্চ ১০টি সেলার স্টোর খুলতে ও পরিচালনা করতে পারবেন (মোট ১১টি অ্যাকাউন্ট)।
              </p>
            </div>
          </div>

          {/* Account Card #1: Customer Account */}
          <div className="max-w-md p-3.5 rounded-2xl border bg-emerald-900/30 border-emerald-500 shadow-sm ring-1 ring-emerald-500 flex items-center gap-3">
            <img
              src={userProfile?.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500'}
              alt={userProfile?.name || 'Customer'}
              className="w-12 h-12 rounded-2xl object-cover bg-slate-800 border-2 border-emerald-400 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="font-extrabold text-sm text-white truncate">{userProfile?.name || 'Customer Account'}</p>
                <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black rounded-md uppercase">
                  Customer
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate mt-0.5">{userProfile?.email}</p>
              <div className="mt-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold rounded-md uppercase tracking-wider">
                  <Check className="w-2.5 h-2.5" />
                  Connected / সক্রিয়
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Onboarding Form for First Store */}
        {renderStoreRegistrationForm(false)}
      </div>
    );
  }

  // Dashboard for verified Store Owner (supports 1 Customer Account + up to 10 stores = 11 accounts total)
  return (
    <div className="pb-16 space-y-6">
      {/* Facebook-Style Compact Multi-Account Switcher Bar */}
      <div className="bg-slate-900 text-white rounded-2xl p-3 sm:p-3.5 shadow-md border border-slate-800">
        {/* Top Row: Active Profile Info + Switch Button + Open Store Button */}
        <div className="flex items-center justify-between gap-3">
          {/* Active Profile Info */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative shrink-0">
              <img
                src={persona?.type === 'customer'
                  ? (userProfile?.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500')
                  : (myStore?.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160')}
                alt={persona?.type === 'customer' ? (userProfile?.name || 'Customer') : (myStore?.storeName || 'Store')}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover bg-slate-800 border-2 border-emerald-500 shadow-xs"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-slate-900 rounded-full" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs sm:text-sm font-extrabold text-white truncate max-w-[130px] sm:max-w-[220px]">
                  {persona?.type === 'customer' ? (userProfile?.name || 'Customer') : myStore?.storeName}
                </span>
                {persona?.type === 'store' && <VerifiedBadge size="xs" />}
                <span className={`px-1.5 py-0.2 text-[8px] sm:text-[9px] font-black rounded uppercase tracking-wider ${
                  persona?.type === 'customer'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}>
                  {persona?.type === 'customer' ? 'Customer' : 'Store'}
                </span>
                <span className="hidden sm:inline-flex items-center gap-0.5 text-[9px] text-emerald-400 font-bold">
                  • <Check className="w-2.5 h-2.5" /> সক্রিয়
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                {persona?.type === 'customer' ? userProfile?.email : `/stores/${myStore?.storeSlug}`}
              </p>
            </div>
          </div>

          {/* Right Action Controls: Switch Profile Modal Button & + Open Store Button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Facebook-style Switch Account Button */}
            <button
              type="button"
              onClick={() => setShowSwitcherModal(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 hover:text-white border border-slate-700 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              title="Switch Account"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">সুইচ করুন</span>
              <span className="px-1.5 py-0.2 bg-emerald-950 text-emerald-300 text-[10px] font-extrabold rounded-full border border-emerald-800/60">
                {userStores.length + 1}/11
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {/* + Open Store Button */}
            {userStores.length < 10 ? (
              <button
                type="button"
                onClick={() => setShowNewStoreModal(!showNewStoreModal)}
                className="px-2.5 sm:px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">নতুন স্টোর</span>
                <span className="sm:hidden">স্টোর</span>
              </button>
            ) : (
              <span className="hidden sm:inline-block text-[10px] font-bold text-amber-400 bg-amber-950/60 px-2 py-1 rounded-lg border border-amber-800/40">
                10/10 Max
              </span>
            )}
          </div>
        </div>

        {/* Bottom Row: Facebook/Instagram Style Horizontal Quick-Switch Avatar Strip */}
        <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth">
          {/* Customer Quick Chip */}
          {(() => {
            const isCustomerActive = persona?.type === 'customer';
            return (
              <button
                type="button"
                onClick={() => {
                  if (!isCustomerActive) switchAccount('customer');
                }}
                className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isCustomerActive
                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500 ring-1 ring-emerald-500 shadow-xs'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="relative">
                  <img
                    src={userProfile?.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500'}
                    alt="Customer"
                    className="w-5 h-5 rounded-lg object-cover"
                  />
                  {isCustomerActive && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full" />
                  )}
                </div>
                <span className="truncate max-w-[110px]">{userProfile?.name?.split(' ')[0] || 'Customer'}</span>
                <span className="text-[9px] px-1 py-0.2 bg-amber-500/20 text-amber-300 rounded uppercase font-black">
                  User
                </span>
                {isCustomerActive && <Check className="w-3 h-3 text-emerald-400 ml-0.5" />}
              </button>
            );
          })()}

          {/* Stores Quick Chips (up to 10) */}
          {userStores.map(store => {
            const isStoreActive = persona?.type === 'store' && persona?.storeId === store.storeId;
            return (
              <button
                key={`chip-${store.storeId}`}
                type="button"
                onClick={() => {
                  if (!isStoreActive) switchAccount(store.storeId, store.storeName, store.logoUrl);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isStoreActive
                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500 ring-1 ring-emerald-500 shadow-xs'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="relative">
                  <img
                    src={store.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
                    alt={store.storeName}
                    className="w-5 h-5 rounded-lg object-cover"
                  />
                  {isStoreActive && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full" />
                  )}
                </div>
                <span className="truncate max-w-[120px]">{store.storeName}</span>
                <VerifiedBadge size="xs" />
                {isStoreActive && <Check className="w-3 h-3 text-emerald-400 ml-0.5" />}
              </button>
            );
          })}

          {/* Quick "+ New Store" Pill */}
          {userStores.length < 10 && (
            <button
              type="button"
              onClick={() => setShowNewStoreModal(!showNewStoreModal)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl border border-dashed border-slate-700 hover:border-emerald-500/80 bg-slate-800/40 hover:bg-slate-800 text-slate-400 hover:text-emerald-400 text-xs font-semibold shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>স্টোর যোগ</span>
            </button>
          )}
        </div>
      </div>

      {/* Facebook-Style Account Switcher Modal / Bottom Sheet */}
      {showSwitcherModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="fixed inset-0"
            onClick={() => setShowSwitcherModal(false)}
          />
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden z-10 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-950 text-emerald-400 flex items-center justify-center border border-emerald-800/50">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-white">Switch Profile / অ্যাকাউন্ট পরিবর্তন</h3>
                  <p className="text-[11px] text-slate-400">
                    মোট ১১টি অ্যাকাউন্ট ({userStores.length + 1}টি সক্রিয়: ১টি কাস্টমার + {userStores.length}টি স্টোর)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSwitcherModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Accounts List (Facebook-style vertical list) */}
            <div className="p-3 sm:p-4 max-h-[60vh] overflow-y-auto space-y-2">
              {/* Account #1: Customer Profile */}
              {(() => {
                const isCustomerActive = persona?.type === 'customer';
                return (
                  <div
                    onClick={() => {
                      switchAccount('customer');
                      setShowSwitcherModal(false);
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isCustomerActive
                        ? 'bg-emerald-950/60 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={userProfile?.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500'}
                        alt="Customer"
                        className="w-11 h-11 rounded-xl object-cover bg-slate-800 border-2 border-emerald-400 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-xs text-white truncate">{userProfile?.name || 'Customer'}</p>
                          <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[8px] font-black rounded uppercase">
                            Customer
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{userProfile?.email}</p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCustomerActive ? (
                        <div className="w-6 h-6 rounded-full bg-emerald-500 text-slate-900 flex items-center justify-center font-bold">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full border-2 border-slate-600 hover:border-emerald-400" />
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Accounts #2..11: Store Profiles */}
              {userStores.map(store => {
                const isStoreActive = persona?.type === 'store' && persona?.storeId === store.storeId;
                return (
                  <div
                    key={`modal-store-${store.storeId}`}
                    onClick={() => {
                      switchAccount(store.storeId, store.storeName, store.logoUrl);
                      setShowSwitcherModal(false);
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isStoreActive
                        ? 'bg-emerald-950/60 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={store.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
                        alt={store.storeName}
                        className="w-11 h-11 rounded-xl object-cover bg-slate-800 border border-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-xs text-white truncate">{store.storeName}</p>
                          <VerifiedBadge size="sm" />
                          <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[8px] font-black rounded uppercase">
                            Store
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5">/stores/{store.storeSlug}</p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isStoreActive ? (
                        <div className="w-6 h-6 rounded-full bg-emerald-500 text-slate-900 flex items-center justify-center font-bold">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full border-2 border-slate-600 hover:border-emerald-400" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-3 sm:p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between gap-2">
              {userStores.length < 10 ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowSwitcherModal(false);
                    setShowNewStoreModal(true);
                  }}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Open Another Store ({userStores.length}/10)</span>
                </button>
              ) : (
                <p className="text-[11px] text-center w-full text-amber-400 font-bold">
                  সর্বোচ্চ ১০টি স্টোর তৈরি সম্পন্ন হয়েছে (10/10 Stores Limit Reached)
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Embedded New Store Registration Form (When "+ Open Another Store" is clicked) */}
      {showNewStoreModal && renderStoreRegistrationForm(true)}

      {/* If persona is Customer, show Customer Account Info Panel (NO product upload or store dashboard) */}
      {persona?.type === 'customer' ? (
        <div className="space-y-6">
          {/* Customer Overview Card */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-7 shadow-xs">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="relative group shrink-0">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-emerald-100 text-emerald-800 font-black text-2xl flex items-center justify-center overflow-hidden border-2 border-emerald-500 shadow-xs relative">
                    {isUpdatingCustomerAvatar ? (
                      <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
                    ) : userProfile?.avatarUrl ? (
                      <img
                        src={userProfile.avatarUrl}
                        alt={userProfile?.name || 'Customer'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      userProfile?.name?.charAt(0).toUpperCase() || 'U'
                    )}
                  </div>
                  <label
                    className="absolute -bottom-1.5 -right-1.5 p-1.5 bg-black/65 hover:bg-black/85 backdrop-blur-md text-white rounded-full border border-white/30 shadow-md cursor-pointer transition-transform hover:scale-105 active:scale-95 flex items-center justify-center"
                    title="Change Customer Profile Picture"
                  >
                    {isUpdatingCustomerAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUpdatingCustomerAvatar}
                      onChange={handleUpdateCustomerAvatar}
                      className="hidden"
                    />
                  </label>
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-black text-slate-900">{userProfile?.name || 'Customer Account'}</h2>
                    <span className="px-2.5 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-extrabold rounded-full uppercase">
                      Customer
                    </span>
                    <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold rounded-full uppercase flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      Connected / সক্রিয়
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    {userProfile?.email}
                    {userProfile?.phone && <> • {userProfile.phone}</>}
                  </p>
                  {/* Direct Change Customer Photo button */}
                  <label className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer transition-colors border border-slate-200 shadow-2xs">
                    <Camera className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{isUpdatingCustomerAvatar ? 'আপলোড হচ্ছে...' : 'ছবি পরিবর্তন করুন (৫০০ × ৫০০)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUpdatingCustomerAvatar}
                      onChange={handleUpdateCustomerAvatar}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Action buttons for Customer */}
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('/')}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>পণ্য কিনুন (Shop Products)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('/profile')}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>আমার অর্ডার (My Orders)</span>
                </button>
              </div>
            </div>

            {/* Informational Notice */}
            <div className="mt-5 p-4 rounded-2xl bg-amber-50/90 border border-amber-200/70 text-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-amber-100 rounded-xl text-amber-800 shrink-0 mt-0.5">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-amber-900 text-xs sm:text-sm">কাস্টমার অ্যাকাউন্ট মোড (Customer Mode)</h4>
                  <p className="text-amber-800/90 mt-1 leading-relaxed">
                    এটি আপনার ব্যক্তিগত কাস্টমার অ্যাকাউন্ট। কাস্টমার অ্যাকাউন্টে কোনো প্রোডাক্ট আপলোড করা যায় না এবং এটি কোনো মার্চেন্ট স্টোর হিসেবে সাইটে গণ্য হয় না। এখান থেকে আপনি সোদাইপুর প্ল্যাটফর্মের পণ্য ব্রাউজ, অর্ডার ও ট্র্যাকিং করতে পারবেন।
                  </p>
                  <p className="text-amber-900 font-semibold mt-2">
                    👉 প্রোডাক্ট আপলোড করতে বা আপনার স্টোর পরিচালনা করতে উপরের তালিকা থেকে আপনার যেকোনো সেলার স্টোরে <span className="font-bold text-emerald-800">"কানেক্ট করুন (Connect)"</span> ক্লিক করুন।
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Switch to User's Stores */}
            {userStores.length > 0 && (
              <div className="mt-6">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  আপনার সেলার স্টোরসমূহ ({userStores.length}টি স্টোর):
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {userStores.map(store => (
                    <div
                      key={`quick-${store.storeId}`}
                      className="p-3 rounded-2xl border border-slate-200 hover:border-emerald-500 bg-slate-50/60 hover:bg-emerald-50/40 transition-all flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={store.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
                          alt={store.storeName}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="font-bold text-xs text-slate-800 truncate">{store.storeName}</p>
                            <VerifiedBadge size="sm" />
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono truncate">/stores/{store.storeSlug}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchAccount(store.storeId, store.storeName, store.logoUrl)}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer shadow-2xs"
                      >
                        কানেক্ট করুন
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Top Banner & Header of Currently Active / Selected Store */}
          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
            {/* Store Banner */}
            <div className="relative w-full h-32 sm:h-44 md:h-52 bg-slate-900 overflow-hidden group">
              <img
                src={myStore.bannerUrl || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200'}
                alt={`${myStore.storeName} Banner`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
              
              {/* Minimal Round Camera Button for Banner */}
              <label
                className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 p-2 bg-black/60 hover:bg-black/85 backdrop-blur-md text-white rounded-full border border-white/20 shadow-md cursor-pointer transition-transform hover:scale-105 active:scale-95 flex items-center justify-center z-10"
                title="ব্যানার পরিবর্তন করুন"
              >
                {isUpdatingBanner ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  disabled={isUpdatingBanner}
                  onChange={handleUpdateStoreBanner}
                  className="hidden"
                />
              </label>
            </div>

            {/* Store Profile Info & Tabs Bar (Always in clean white background below banner) */}
            <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 sm:gap-4">
                {/* Logo with negative top margin so ONLY the logo overlaps the banner edge */}
                <div className="relative group shrink-0 -mt-9 sm:-mt-12 z-10">
                  <img
                    src={myStore.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
                    alt={myStore.storeName}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl object-cover border-4 border-white shadow-md bg-white ring-1 ring-slate-200/60"
                  />
                  {/* Glassmorphism Camera Button on Logo Corner matching Banner Button */}
                  <label
                    className="absolute -bottom-1 -right-1 p-1.5 sm:p-2 bg-black/65 hover:bg-black/85 backdrop-blur-md text-white rounded-full border border-white/30 shadow-md cursor-pointer transition-transform hover:scale-105 active:scale-95 flex items-center justify-center"
                    title="লোগো পরিবর্তন করুন"
                  >
                    {isUpdatingLogo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUpdatingLogo}
                      onChange={handleUpdateStoreLogo}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Store Name & Status - Clean and Uncluttered on White Background */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-base sm:text-lg font-black text-slate-900 leading-tight truncate">
                      <VerifiedStoreName name={myStore.storeName} badgeSize="md" />
                    </h1>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold rounded-full uppercase flex items-center gap-1 shrink-0">
                      <Check className="w-3 h-3" />
                      Store Connected
                    </span>
                    {isStoreWebsiteEnabled(myStore) && (
                      <button
                        type="button"
                        onClick={() => openStorefrontWebsite(myStore, onNavigate)}
                        className="px-2.5 py-0.5 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 text-[10px] font-bold rounded-full inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Globe className="w-3 h-3 text-emerald-700" />
                        <span className="font-mono">{getStoreSubdomain(myStore)}.sodaipur.com</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Tab Navigation Pill Bar */}
              <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1.5 rounded-2xl text-xs font-bold shrink-0">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  activeTab === 'overview' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('inventory')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  activeTab === 'inventory' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inventory ({myProducts.length})
              </button>
              <button
                onClick={() => setActiveTab('new_product')}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 ${
                  activeTab === 'new_product' ? 'bg-emerald-700 text-white shadow-xs' : 'text-emerald-700 hover:bg-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
              <button
                onClick={() => setActiveTab('orders')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  activeTab === 'orders' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Orders ({storeOrders.length})
              </button>
              <button
                onClick={() => setActiveTab('website')}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 cursor-pointer ${
                  activeTab === 'website' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Website</span>
              </button>
              <button
                onClick={() => {
                  if (onNavigate) {
                    onNavigate('/chat');
                  } else {
                    setActiveTab('chat');
                  }
                }}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 cursor-pointer ${
                  activeTab === 'chat' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Buyer Chat</span>
              </button>
            </div>
          </div>
        </div>

      {/* Tab: Overview Analytics */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Total Store Revenue</span>
              <p className="text-xl sm:text-2xl font-black text-emerald-800 mt-1">৳142,500</p>
              <span className="text-[11px] text-emerald-700 font-semibold">+18% this month</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Active Products</span>
              <p className="text-xl sm:text-2xl font-black text-slate-800 mt-1">{myProducts.length}</p>
              <span className="text-[11px] text-slate-400 font-medium">In stock and selling</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Customer Orders</span>
              <p className="text-xl sm:text-2xl font-black text-slate-800 mt-1">{storeOrders.length || 14}</p>
              <span className="text-[11px] text-emerald-700 font-semibold">Real-time synced</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Store Rating</span>
              <p className="text-xl sm:text-2xl font-black text-amber-500 mt-1">
                {myStore.rating || 4.9} ★
              </p>
              <span className="text-[11px] text-slate-400">Based on verified reviews</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <h3 className="font-bold text-sm text-slate-800 mb-3">Recent Sales Activity</h3>
            <p className="text-xs text-slate-500">
              Orders placed by customers for {myStore.storeName} will automatically show up under the Orders tab. You can update delivery states from Processing to Shipped and Delivered.
            </p>
          </div>
        </div>
      )}

      {/* Tab: Inventory & Product Management Table */}
      {activeTab === 'inventory' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          {prodUploadSuccess && (
            <div className="m-4 mb-0 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{prodUploadSuccess}</span>
              </div>
              <button type="button" onClick={() => setProdUploadSuccess(null)} className="text-emerald-700 hover:text-emerald-900">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">
              Product Inventory ({myProducts.length} items)
            </h3>
            <button
              onClick={() => {
                setProdUploadError(null);
                setProdUploadSuccess(null);
                setActiveTab('new_product');
              }}
              className="px-3 py-1.5 bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Item</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                <tr>
                  <th className="p-3.5">Product</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Price (BDT)</th>
                  <th className="p-3.5">Stock</th>
                  <th className="p-3.5">Featured</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No products found. Click "Add Product" to upload your first item.
                    </td>
                  </tr>
                ) : (
                  myProducts.map(prod => (
                    <tr key={prod.productId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5 flex items-center gap-3">
                        <img
                          src={prod.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100'}
                          alt={prod.title}
                          className="w-11 h-11 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0 max-w-xs">
                          <p 
                            onClick={() => onNavigateProduct(prod.productSlug)}
                            className="font-bold text-slate-800 hover:text-emerald-700 truncate cursor-pointer"
                          >
                            {prod.title}
                          </p>
                          <span className="text-[10px] text-slate-400 block font-mono">
                            {prod.productSlug}
                          </span>
                        </div>
                      </td>

                      <td className="p-3.5 text-slate-600 font-medium">
                        {prod.mainCategory}
                        {prod.childCategory && <span className="block text-[10px] text-slate-400">{prod.childCategory}</span>}
                      </td>

                      <td className="p-3.5 font-bold text-emerald-800">
                        ৳{prod.price.toLocaleString()}
                        {prod.originalPrice && (
                          <span className="block text-[10px] text-slate-400 line-through">
                            ৳{prod.originalPrice}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            defaultValue={prod.stock}
                            onBlur={e => handleQuickUpdate(prod.productId, { stock: Number(e.target.value) })}
                            className="w-16 p-1 rounded border border-slate-200 text-center font-bold text-slate-800"
                          />
                        </div>
                      </td>

                      <td className="p-3.5">
                        <button
                          onClick={() => handleQuickUpdate(prod.productId, { isFeatured: !prod.isFeatured })}
                          className={`p-1 rounded-md text-[10px] font-bold ${
                            prod.isFeatured ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {prod.isFeatured ? '★ Featured' : 'Normal'}
                        </button>
                      </td>

                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => handleDeleteProduct(prod.productId)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          title="Delete Product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Add New Product Form */}
      {activeTab === 'new_product' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-8 shadow-xs">
          <div className="mb-6 pb-4 border-b border-slate-100">
            <h2 className="text-lg font-black text-slate-900">Upload New Product</h2>
            <p className="text-xs text-slate-500">
              Provide product details, multi-tier categorization, and high-resolution photos.
            </p>
          </div>

          <form onSubmit={handleCreateProductSubmit} className="space-y-6 text-xs">
            {/* Deep Category Cascader */}
            <CategoryCascadeSelector
              categories={categories}
              value={categoryData}
              onChange={setCategoryData}
            />

            {/* Titles (EN & BN) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Product Title (English) *</label>
                <input
                  type="text"
                  required
                  value={prodTitleEn}
                  onChange={e => setProdTitleEn(e.target.value)}
                  placeholder="e.g. Premium Cotton Pique Polo Shirt"
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Product Title (Bangla / বাংলা)</label>
                <input
                  type="text"
                  value={prodTitleBn}
                  onChange={e => setProdTitleBn(e.target.value)}
                  placeholder="e.g. প্রিমিয়াম কটন পিকে পোলো শার্ট"
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>
            </div>

            {/* Pricing & Stock */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Sale Price (BDT) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={prodPrice}
                  onChange={e => setProdPrice(e.target.value ? Number(e.target.value) : '')}
                  placeholder="950"
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Original Price (Strike-through)</label>
                <input
                  type="number"
                  min="1"
                  value={prodOriginalPrice}
                  onChange={e => setProdOriginalPrice(e.target.value ? Number(e.target.value) : '')}
                  placeholder="1450"
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Stock Quantity *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={prodStock}
                  onChange={e => setProdStock(e.target.value ? Number(e.target.value) : '')}
                  placeholder="50"
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Detailed Description *</label>
              <textarea
                rows={4}
                required
                value={prodDescription}
                onChange={e => setProdDescription(e.target.value)}
                placeholder="Describe fabric material, size specifications, wash care, and packaging details..."
                className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
              />
            </div>

            {/* Video URL & Featured Flag */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Product Video URL (YouTube / Cloudinary)</label>
                <input
                  type="url"
                  value={prodVideoUrl}
                  onChange={e => setProdVideoUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>

              <div className="flex items-center pt-5">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={prodIsFeatured}
                    onChange={e => setProdIsFeatured(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 accent-emerald-600"
                  />
                  <span>Feature on Homepage and Store Showcase</span>
                </label>
              </div>
            </div>

            {/* Cloudinary Multi-Image Upload Widget */}
            <div className="p-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-300 space-y-3">
              <div className="text-center">
                <ImageIcon className="w-8 h-8 text-slate-400 mx-auto mb-1" />
                <span className="font-bold text-slate-700 block">Cloudinary Multi-Image Media Widget</span>
                <p className="text-[11px] text-slate-500">Upload multiple images (saves as array images: [...])</p>
                <label className="mt-2 inline-block px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold cursor-pointer transition-colors">
                  Select Product Images
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleProductImageSelect}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Previews */}
              {prodImagePreviews.length > 0 && (
                <div className="flex gap-2 flex-wrap pt-2 justify-center">
                  {prodImagePreviews.map((src, i) => (
                    <div key={i} className="relative w-18 h-18 rounded-xl overflow-hidden border border-slate-200">
                      <img src={src} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {prodUploadError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{prodUploadError}</span>
              </div>
            )}

            {/* Submit */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className="px-5 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={prodUploading}
                className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                {prodUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Uploading Images & Publishing...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>Publish Listing</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab: Orders Management Table */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-bold text-sm text-slate-800">Customer Orders ({storeOrders.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3.5">Order ID</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Items</th>
                  <th className="p-3.5">Total</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {storeOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No orders received yet. Once buyers order items from your store, they will appear here.
                    </td>
                  </tr>
                ) : (
                  storeOrders.map(order => (
                    <tr key={order.orderId} className="hover:bg-slate-50">
                      <td className="p-3.5 font-mono font-bold text-slate-800">{order.orderId}</td>
                      <td className="p-3.5">
                        <span className="font-bold text-slate-800 block">{order.customerName}</span>
                        <span className="text-[10px] text-slate-400">{order.customerPhone}</span>
                      </td>
                      <td className="p-3.5 text-slate-600">{order.items.length} item(s)</td>
                      <td className="p-3.5 font-bold text-emerald-800">৳{order.total.toLocaleString()}</td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          order.orderStatus === 'delivered' ? 'bg-emerald-100 text-emerald-800' :
                          order.orderStatus === 'shipped' ? 'bg-blue-100 text-blue-800' :
                          order.orderStatus === 'processing' ? 'bg-amber-100 text-amber-800' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {order.orderStatus}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <select
                          value={order.orderStatus}
                          onChange={e => updateOrderStatus(order.orderId, e.target.value as any)}
                          className="p-1 rounded border border-slate-300 text-[11px] font-bold"
                        >
                          <option value="pending">Pending</option>
                          <option value="processing">Processing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Standalone Storefront Website & Subdomain Settings */}
      {activeTab === 'website' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-8 shadow-xs space-y-6">
          {/* Header & Live Preview Banner */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
                <Globe className="w-5 h-5 text-emerald-700" />
                <span>Store Website & Subdomain Settings</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                আপনার নিজস্ব ব্র্যান্ডেড ওয়েবসাইট (<span className="font-mono font-semibold text-slate-700">{webSubdomain || getStoreSubdomain(myStore)}.sodaipur.com</span>) কাস্টমাইজ করুন। সব প্রোডাক্ট ও অর্ডার অটোমেটিক এই ড্যাশবোর্ডের সাথে সিঙ্ক থাকবে।
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const url = `https://${webSubdomain || getStoreSubdomain(myStore)}.sodaipur.com`;
                  navigator.clipboard?.writeText(url).catch(() => {});
                  setCopiedStoreUrl(true);
                  setTimeout(() => setCopiedStoreUrl(false), 1800);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedStoreUrl ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedStoreUrl ? 'Link Copied!' : 'Copy Live Link'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  openStorefrontWebsite(
                    { subdomain: webSubdomain || myStore.subdomain, storeSlug: myStore.storeSlug },
                    onNavigate
                  )
                }
                disabled={!webEnabled}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview Website</span>
              </button>
            </div>
          </div>

          {websiteSaveMsg && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                websiteSaveMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {websiteSaveMsg.type === 'ok' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{websiteSaveMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveWebsiteSettings} className="space-y-6 text-xs">
            {/* 1. Activation Permission Toggle & Subdomain Handle */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                <div>
                  <span className="font-extrabold text-slate-900 text-sm block">
                    Standalone Website Status
                  </span>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    চালু থাকলে ক্রেতারা সরাসরি <span className="font-mono">{webSubdomain || getStoreSubdomain(myStore)}.sodaipur.com</span> ভিজিট করে কিনতে পারবে
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setWebEnabled(!webEnabled)}
                  className={`px-3.5 py-2 rounded-xl font-black text-xs transition-colors shrink-0 cursor-pointer ${
                    webEnabled
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {webEnabled ? 'ACTIVE ✓' : 'OFFLINE'}
                </button>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <label className="font-extrabold text-slate-900 block">Custom Subdomain Address</label>
                <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden">
                  <span className="px-2.5 py-2 bg-slate-100 text-slate-400 font-mono text-[11px] border-r border-slate-200 shrink-0">
                    https://
                  </span>
                  <input
                    type="text"
                    required
                    value={webSubdomain}
                    onChange={e => setWebSubdomain(sanitizeSubdomain(e.target.value))}
                    placeholder="yourstore"
                    className="flex-1 min-w-0 px-2.5 py-2 font-mono font-bold text-slate-900 focus:outline-none"
                  />
                  <span className="px-2.5 py-2 bg-slate-100 text-slate-600 font-mono text-[11px] border-l border-slate-200 shrink-0">
                    .sodaipur.com
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Category-Matched Website Theme Presets */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-emerald-700" />
                <label className="font-extrabold text-slate-900 text-sm">
                  Choose Storefront Design Style (থিম সিলেক্ট করুন)
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {STOREFRONT_THEME_OPTIONS.map(opt => {
                  const selected = webThemeStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setWebThemeStyle(opt.id);
                        setWebPrimaryColor(opt.defaultColor);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            style={{ backgroundColor: opt.defaultColor }}
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                          />
                          {selected && <Check className="w-3.5 h-3.5 text-emerald-700 stroke-[3]" />}
                        </div>
                        <p className="font-extrabold text-slate-900 text-xs">{opt.name}</p>
                        <p className="text-[10px] font-semibold text-emerald-700">{opt.inspiration}</p>
                      </div>
                      <p className="text-[10px] text-slate-500 leading-snug">{opt.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Brand Accent Color & Custom Favicon */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 space-y-2.5">
                <label className="font-extrabold text-slate-900 block">Brand Accent Color</label>
                <div className="flex flex-wrap items-center gap-2">
                  {STOREFRONT_COLOR_PRESETS.map(preset => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setWebPrimaryColor(preset.hex)}
                      title={preset.label}
                      style={{ backgroundColor: preset.hex }}
                      className={`w-8 h-8 rounded-xl border-2 transition-transform cursor-pointer flex items-center justify-center ${
                        webPrimaryColor.toLowerCase() === preset.hex.toLowerCase()
                          ? 'border-slate-900 scale-110 shadow-md'
                          : 'border-white shadow-xs hover:scale-105'
                      }`}
                    >
                      {webPrimaryColor.toLowerCase() === preset.hex.toLowerCase() && (
                        <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={webFaviconUrl || myStore.logoUrl || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=160'}
                    alt="Favicon"
                    className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="font-extrabold text-slate-900 block">Website Browser Favicon</span>
                    <span className="text-[11px] text-slate-500 block truncate">
                      ব্রাউজার ট্যাবে আপনার নিজস্ব আইকন দেখাবে
                    </span>
                  </div>
                </div>
                <label className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white font-bold cursor-pointer shrink-0 inline-flex items-center gap-1.5">
                  {isUploadingFavicon ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{isUploadingFavicon ? 'Uploading...' : 'Change Icon'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingFavicon}
                    onChange={handleUploadFavicon}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* 4. Tagline, Top Announcement & Store Policies */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Store Tagline / Slogan</label>
                <input
                  type="text"
                  value={webTagline}
                  onChange={e => setWebTagline(e.target.value)}
                  placeholder="e.g. Authentic Crafted Goods Delivered Nationwide"
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Top Announcement Bar (Optional)</label>
                <input
                  type="text"
                  value={webAnnouncement}
                  onChange={e => setWebAnnouncement(e.target.value)}
                  placeholder="e.g. Free Delivery inside Dhaka on orders above ৳1,500!"
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">About Store</label>
                <textarea
                  rows={2}
                  value={webAbout}
                  onChange={e => setWebAbout(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Shipping & Delivery Policy</label>
                <textarea
                  rows={2}
                  value={webShippingPolicy}
                  onChange={e => setWebShippingPolicy(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Return & Exchange Policy</label>
                <textarea
                  rows={2}
                  value={webReturnPolicy}
                  onChange={e => setWebReturnPolicy(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Privacy Policy</label>
                <textarea
                  rows={2}
                  value={webPrivacyPolicy}
                  onChange={e => setWebPrivacyPolicy(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-3">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={webShowPolicyBar}
                  onChange={e => setWebShowPolicyBar(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-700"
                />
                <span>Show Trust & Delivery Highlights Bar on Storefront Home</span>
              </label>

              <button
                type="submit"
                disabled={isSavingWebsite}
                className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
              >
                {isSavingWebsite ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Website...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>Save Website Settings</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab: Real-Time Seller Chat Inbox */}
      {activeTab === 'chat' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">Direct Buyer Messages</h3>
            <span className="text-xs text-slate-500">Live onSnapshot Firestore stream</span>
          </div>
          <RealtimeChat stores={stores} />
        </div>
      )}
        </>
      )}
    </div>
  );
};
