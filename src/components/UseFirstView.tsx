import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  ChefHat,
  Clock,
  Receipt,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  addDaysToISODate,
  getDaysUntilExpiry,
  getDefaultShelfLifeDays,
  STORAGE_LABELS,
  toISODate,
} from '../data/foodkeeper';
import {
  ActivityLogEntry,
  HouseholdProfile,
  InventoryItem,
  StorageLocation,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface UseFirstViewProps {
  items: InventoryItem[];
  activityLog: ActivityLogEntry[];
  profile: HouseholdProfile;
  onLogItemAction: (itemId: string, action: 'used' | 'tossed') => void;
  onUpdateItem: (itemId: string, patch: Partial<InventoryItem>) => void;
  onNavigateRecipes: () => void;
  onNavigateScan: () => void;
  onOpenAddModal: () => void;
  onOpenHouseholdModal: () => void;
}

export function UseFirstView({
  items,
  activityLog,
  profile,
  onLogItemAction,
  onUpdateItem,
  onNavigateRecipes,
  onNavigateScan,
  onOpenAddModal,
  onOpenHouseholdModal,
}: UseFirstViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [storageFilter, setStorageFilter] = useState<'all' | StorageLocation>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'soon'>('all');
  const [digestBannerNotice, setDigestBannerNotice] = useState<string | null>(null);

  const sortedItems = useMemo(() => {
    return [...items].sort(
      (a, b) => getDaysUntilExpiry(a.expiresAt) - getDaysUntilExpiry(b.expiresAt)
    );
  }, [items]);

  const urgentItems = useMemo(
    () => sortedItems.filter((item) => getDaysUntilExpiry(item.expiresAt) <= 2),
    [sortedItems]
  );

  const filteredItems = useMemo(() => {
    return sortedItems.filter((item) => {
      if (storageFilter !== 'all' && item.storage !== storageFilter) return false;
      if (urgencyFilter === 'soon' && getDaysUntilExpiry(item.expiresAt) > 3) {
        return false;
      }
      if (
        searchQuery.trim() &&
        !item.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !item.category.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [sortedItems, storageFilter, urgencyFilter, searchQuery]);

  const metrics = useMemo(() => {
    const usedLogs = activityLog.filter((l) => l.action === 'used');
    const tossedLogs = activityLog.filter((l) => l.action === 'tossed');
    const totalSaved = usedLogs.reduce((acc, l) => acc + l.estimatedPrice, 0);
    const totalActions = usedLogs.length + tossedLogs.length;
    const rescueRate =
      totalActions > 0 ? Math.round((usedLogs.length / totalActions) * 100) : 100;

    return {
      expiringSoonCount: urgentItems.length,
      totalTracked: items.length,
      totalSaved,
      rescueRate,
    };
  }, [activityLog, items.length, urgentItems.length]);

  const handleStorageChange = (item: InventoryItem, nextStorage: StorageLocation) => {
    if (item.storage === nextStorage) return;
    const today = toISODate(new Date());
    const recommendedDays = getDefaultShelfLifeDays(item.category, nextStorage);
    const currentDays = getDaysUntilExpiry(item.expiresAt);

    let nextExpiresAt = item.expiresAt;
    if (nextStorage === 'freezer') {
      nextExpiresAt = addDaysToISODate(today, Math.max(recommendedDays, currentDays));
    } else if (item.storage === 'freezer') {
      nextExpiresAt = addDaysToISODate(today, recommendedDays);
    }

    onUpdateItem(item.id, {
      storage: nextStorage,
      expiresAt: nextExpiresAt,
    });
  };

  const handleShiftExpiry = (item: InventoryItem, deltaDays: number) => {
    onUpdateItem(item.id, {
      expiresAt: addDaysToISODate(item.expiresAt, deltaDays),
    });
  };

  const handlePreviewMorningNotification = async () => {
    const count = urgentItems.length;
    const headline =
      count > 0
        ? `${count} item${count === 1 ? '' : 's'} need using in the next 2 days`
        : 'All fridge items are fresh today';
    const body =
      count > 0
        ? `Start with ${urgentItems
            .slice(0, 3)
            .map((i) => i.name)
            .join(', ')}. Tap Recipes to cook with them.`
        : 'Scan a receipt anytime to track new groceries.';

    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(headline, { body });
        setDigestBannerNotice('Sent morning digest preview to your browser notifications.');
        return;
      }
      if (Notification.permission === 'default') {
        const res = await Notification.requestPermission();
        if (res === 'granted') {
          new Notification(headline, { body });
          setDigestBannerNotice('Notifications enabled and morning preview sent.');
          return;
        }
      }
    }
    setDigestBannerNotice(`Morning Digest Preview: "${headline} — ${body}"`);
  };

  return (
    <div className="space-y-8">
      {/* Daily Morning Digest Bar */}
      <section
        aria-label="Daily morning digest"
        className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5 text-amber-700" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {urgentItems.length > 0 ? (
                <>
                  <span className="font-mono tabular-nums">
                    {urgentItems.length}
                  </span>{' '}
                  {urgentItems.length === 1 ? 'item needs' : 'items need'} using in the next 2 days
                </>
              ) : (
                'Everything in your kitchen is currently fresh'
              )}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {urgentItems.length > 0
                ? `Priority: ${urgentItems
                    .slice(0, 3)
                    .map((i) => i.name)
                    .join(' · ')}`
                : 'Scan your next grocery receipt to start tracking shelf life automatically.'}
            </p>
            {digestBannerNotice && (
              <p className="text-xs text-emerald-800 font-medium mt-1">
                {digestBannerNotice}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenHouseholdModal}
            className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            Household ({profile.householdSize} · {profile.dietaryPreferences[0]})
          </button>
          <button
            type="button"
            onClick={handlePreviewMorningNotification}
            className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            Preview {profile.morningReminderHour} Alert
          </button>
          {urgentItems.length > 0 && (
            <button
              type="button"
              onClick={onNavigateRecipes}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5"
            >
              <ChefHat className="w-3.5 h-3.5" />
              Cook With These
            </button>
          )}
        </div>
      </section>

      {/* Hero Split + 4-Column KPI Strip */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-4">
              <p className="text-xs font-medium text-emerald-800 tracking-tight">
                Use-It-First Kitchen Queue · USDA FoodKeeper Baseline
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight text-balance max-w-2xl">
                Know what’s about to go bad, and know exactly what to cook with it.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Items are ranked automatically by days left before spoilage. Freeze proteins to extend shelf life, adjust dates anytime, or jump straight to recipes that rescue tonight’s expiring ingredients.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-6 mt-6 border-t border-slate-100">
              <button
                type="button"
                onClick={onNavigateScan}
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2"
              >
                <Receipt className="w-4 h-4" />
                Scan Grocery Receipt
              </button>
              <button
                type="button"
                onClick={onNavigateRecipes}
                className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2"
              >
                <ChefHat className="w-4 h-4" />
                Rescue Recipes ({urgentItems.length} Urgent)
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-200 min-h-[240px]">
            <ResilientImage
              src="/src/assets/images/fresh_kitchen_produce_1795720082531.jpg"
              alt="Fresh refrigerator ingredients including spinach, avocados, tomatoes, eggs, and herbs"
              className="w-full h-full lg:h-full object-cover"
              fallbackLabel="Fresh Kitchen Inventory"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent p-5 text-white">
              <p className="text-sm font-semibold">
                {urgentItems[0]
                  ? `Next up: ${urgentItems[0].name}`
                  : 'Ready for your next grocery run'}
              </p>
              <p className="text-xs text-slate-200 mt-0.5">
                {urgentItems[0]
                  ? `${
                      getDaysUntilExpiry(urgentItems[0].expiresAt) <= 0
                        ? 'Use today'
                        : `${getDaysUntilExpiry(urgentItems[0].expiresAt)}d remaining`
                    } · Worth $${urgentItems[0].estimatedPrice.toFixed(2)}`
                  : 'Snap a receipt in 30 seconds to auto-populate shelf life'}
              </p>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Expiring in ≤ 2 Days</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.expiringSoonCount}
            </p>
            <p className="text-xs text-slate-500 mt-1">Priority rescue queue</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Active Items Tracked</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.totalTracked}
            </p>
            <p className="text-xs text-slate-500 mt-1">Fridge · Freezer · Pantry</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Food Value Saved</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              ${metrics.totalSaved.toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Logged as used before spoilage</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Rescue Rate</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.rescueRate}%
            </p>
            <p className="text-xs text-slate-500 mt-1">Used vs. tossed items</p>
          </div>
        </div>
      </section>

      {/* Inventory Filter Bar + Sorted Use-It-First List */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold text-slate-900 font-display">
              Use-It-First List
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {filteredItems.length} of {items.length} items
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items or category..."
                aria-label="Search inventory"
                className="w-full sm:w-56 min-h-[40px] pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(['all', 'fridge', 'freezer', 'pantry'] as const).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setStorageFilter(loc)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    storageFilter === loc
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {loc === 'all' ? 'All Storage' : STORAGE_LABELS[loc]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setUrgencyFilter(urgencyFilter === 'all' ? 'soon' : 'all')
              }
              className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                urgencyFilter === 'soon'
                  ? 'border-amber-600 bg-amber-50 text-amber-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {urgencyFilter === 'soon' ? 'Showing ≤ 3 Days' : 'Filter: Use Soon'}
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <p className="text-base font-semibold text-slate-900">
              Your kitchen inventory is empty
            </p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Scan a grocery receipt photo to populate items with USDA FoodKeeper shelf-life estimates, or add a single item manually.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onNavigateScan}
                className="min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Scan Receipt
              </button>
              <button
                type="button"
                onClick={onOpenAddModal}
                className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                Add Item Manually
              </button>
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">
              No matching groceries for your current filters
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStorageFilter('all');
                setUrgencyFilter('all');
              }}
              className="min-h-[40px] px-4 py-2 text-xs font-medium text-emerald-800 hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredItems.map((item) => {
              const daysLeft = getDaysUntilExpiry(item.expiresAt);
              const isOverdueOrToday = daysLeft <= 0;
              const isUrgent = daysLeft > 0 && daysLeft <= 2;
              const isSoon = daysLeft > 2 && daysLeft <= 5;

              const statusText =
                daysLeft < 0
                  ? `${Math.abs(daysLeft)}d past estimate`
                  : daysLeft === 0
                  ? 'Use today'
                  : daysLeft === 1
                  ? '1 day left'
                  : `${daysLeft} days left`;

              const statusColorClass = isOverdueOrToday
                ? 'text-red-700'
                : isUrgent
                ? 'text-amber-700'
                : isSoon
                ? 'text-slate-700'
                : 'text-emerald-700';

              return (
                <div
                  key={item.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="text-base font-semibold text-slate-900 truncate">
                        {item.name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold font-mono tabular-nums ${statusColorClass}`}
                      >
                        {isOverdueOrToday || isUrgent ? (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {statusText}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.quantity} {item.unit}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        ${item.estimatedPrice.toFixed(2)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Use by {item.expiresAt}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Storage Move (Dynamically updates FoodKeeper shelf-life) */}
                    <label className="sr-only" htmlFor={`storage-${item.id}`}>
                      Storage location for {item.name}
                    </label>
                    <select
                      id={`storage-${item.id}`}
                      value={item.storage}
                      onChange={(e) =>
                        handleStorageChange(item, e.target.value as StorageLocation)
                      }
                      title="Move storage location (recalculates FoodKeeper expiry)"
                      className="min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option value="fridge">Fridge</option>
                      <option value="freezer">Freezer</option>
                      <option value="pantry">Pantry</option>
                    </select>

                    {/* Quick Expiry Date Adjuster */}
                    <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => handleShiftExpiry(item, -1)}
                        aria-label={`Shorten ${item.name} expiry by 1 day`}
                        className="min-h-[38px] px-2.5 text-xs font-mono text-slate-600 hover:bg-slate-100 border-r border-slate-200 transition-colors"
                      >
                        -1d
                      </button>
                      <span className="px-2 text-xs text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <button
                        type="button"
                        onClick={() => handleShiftExpiry(item, 1)}
                        aria-label={`Extend ${item.name} expiry by 1 day`}
                        className="min-h-[38px] px-2.5 text-xs font-mono text-slate-600 hover:bg-slate-100 border-l border-slate-200 transition-colors"
                      >
                        +1d
                      </button>
                    </div>

                    {/* One-Tap Logging Actions */}
                    <button
                      type="button"
                      onClick={() => onLogItemAction(item.id, 'used')}
                      className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Used
                    </button>
                    <button
                      type="button"
                      onClick={() => onLogItemAction(item.id, 'tossed')}
                      className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Tossed
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
