import { useEffect, useState } from 'react';
import {
  ChefHat,
  ListChecks,
  PiggyBank,
  Plus,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import { AddItemModal } from './components/AddItemModal';
import { HouseholdModal } from './components/HouseholdModal';
import { ReceiptScanView } from './components/ReceiptScanView';
import { RecipesView } from './components/RecipesView';
import { SavingsView } from './components/SavingsView';
import { UseFirstView } from './components/UseFirstView';
import {
  addDaysToISODate,
  createStarterActivityLog,
  createStarterInventory,
  DEFAULT_HOUSEHOLD_PROFILE,
  getDaysUntilExpiry,
  toISODate,
} from './data/foodkeeper';
import {
  ActivityLogEntry,
  AppView,
  HouseholdProfile,
  InventoryItem,
  RecipeSuggestion,
} from './types';

const STORAGE_KEYS = {
  inventory: 'fridge_rescue_inventory_v1',
  logs: 'fridge_rescue_logs_v1',
  profile: 'fridge_rescue_profile_v1',
};

function loadJson<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('use-first');
  const [items, setItems] = useState<InventoryItem[]>(() =>
    loadJson(STORAGE_KEYS.inventory, createStarterInventory)
  );
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>(() =>
    loadJson(STORAGE_KEYS.logs, createStarterActivityLog)
  );
  const [profile, setProfile] = useState<HouseholdProfile>(() =>
    loadJson(STORAGE_KEYS.profile, () => DEFAULT_HOUSEHOLD_PROFILE)
  );

  const [recipes, setRecipes] = useState<RecipeSuggestion[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isHouseholdModalOpen, setIsHouseholdModalOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undoLogId?: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(activityLog));
    } catch {
      // Ignore storage quota errors
    }
  }, [activityLog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleAddItem = (newItem: InventoryItem) => {
    setItems((prev) => [newItem, ...prev]);
    setToast({ message: `Added ${newItem.name} to ${newItem.storage}.` });
  };

  const handleConfirmScannedItems = (newItems: InventoryItem[]) => {
    setItems((prev) => [...newItems, ...prev]);
    setActiveView('use-first');
    setToast({
      message: `Added ${newItems.length} item${
        newItems.length === 1 ? '' : 's'
      } from your receipt.`,
    });
  };

  const handleUpdateItem = (itemId: string, patch: Partial<InventoryItem>) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item))
    );
  };

  const handleLogItemAction = (itemId: string, action: 'used' | 'tossed') => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;

    const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: ActivityLogEntry = {
      id: logId,
      itemId: target.id,
      itemName: target.name,
      category: target.category,
      action,
      estimatedPrice: target.estimatedPrice,
      loggedAt: new Date().toISOString(),
      daysRemainingAtAction: getDaysUntilExpiry(target.expiresAt),
    };

    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setActivityLog((prev) => [entry, ...prev]);
    setToast({
      message:
        action === 'used'
          ? `Marked ${target.name} as used (+$${target.estimatedPrice.toFixed(2)} saved).`
          : `Logged ${target.name} as tossed.`,
      undoLogId: logId,
    });
  };

  const handleMarkIngredientsUsed = (itemIds: string[]) => {
    const targets = items.filter((i) => itemIds.includes(i.id));
    if (targets.length === 0) return;

    const nowIso = new Date().toISOString();
    const newEntries: ActivityLogEntry[] = targets.map((target, idx) => ({
      id: `log-${Date.now()}-${idx}`,
      itemId: target.id,
      itemName: target.name,
      category: target.category,
      action: 'used',
      estimatedPrice: target.estimatedPrice,
      loggedAt: nowIso,
      daysRemainingAtAction: getDaysUntilExpiry(target.expiresAt),
    }));

    setItems((prev) => prev.filter((i) => !itemIds.includes(i.id)));
    setActivityLog((prev) => [...newEntries, ...prev]);
  };

  const handleUndoLog = (logId: string) => {
    const entry = activityLog.find((l) => l.id === logId);
    if (!entry) return;

    const today = toISODate(new Date());
    const restoredItem: InventoryItem = {
      id: `restored-${Date.now()}`,
      name: entry.itemName,
      category: entry.category,
      storage: 'fridge',
      quantity: '1',
      unit: 'ct',
      estimatedPrice: entry.estimatedPrice,
      addedAt: today,
      expiresAt: addDaysToISODate(today, Math.max(0, entry.daysRemainingAtAction)),
      source: 'manual',
    };

    setActivityLog((prev) => prev.filter((l) => l.id !== logId));
    setItems((prev) => [restoredItem, ...prev]);
    setToast({ message: `Restored ${entry.itemName} to your Use-It-First list.` });
  };

  const handleResetDemoData = () => {
    setItems(createStarterInventory());
    setActivityLog(createStarterActivityLog());
    setRecipes([]);
    setToast({ message: 'Restored sample household fridge inventory.' });
  };

  const handleClearAllData = () => {
    setItems([]);
    setActivityLog([]);
    setRecipes([]);
    setToast({ message: 'Cleared inventory and activity log.' });
  };

  const navItems: Array<{ id: AppView; label: string; mobileLabel: string }> = [
    { id: 'use-first', label: 'Use First', mobileLabel: 'Use First' },
    { id: 'scan-receipt', label: 'Scan Receipt', mobileLabel: 'Scan' },
    { id: 'recipes', label: 'Recipes', mobileLabel: 'Recipes' },
    { id: 'savings', label: 'Savings', mobileLabel: 'Savings' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveView('use-first')}
            className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 text-left"
          >
            Fridge Rescue
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {navItems.map((nav) => {
              const isActive = activeView === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveView(nav.id)}
                  className={`py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-emerald-700 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {activeView === 'use-first' && (
          <UseFirstView
            items={items}
            activityLog={activityLog}
            profile={profile}
            onLogItemAction={handleLogItemAction}
            onUpdateItem={handleUpdateItem}
            onNavigateRecipes={() => setActiveView('recipes')}
            onNavigateScan={() => setActiveView('scan-receipt')}
            onOpenAddModal={() => setIsAddModalOpen(true)}
            onOpenHouseholdModal={() => setIsHouseholdModalOpen(true)}
          />
        )}

        {activeView === 'scan-receipt' && (
          <ReceiptScanView
            onConfirmItems={handleConfirmScannedItems}
            onCancel={() => setActiveView('use-first')}
          />
        )}

        {activeView === 'recipes' && (
          <RecipesView
            items={items}
            profile={profile}
            recipes={recipes}
            onSetRecipes={setRecipes}
            onMarkIngredientsUsed={handleMarkIngredientsUsed}
            onOpenHouseholdModal={() => setIsHouseholdModalOpen(true)}
          />
        )}

        {activeView === 'savings' && (
          <SavingsView
            activityLog={activityLog}
            profile={profile}
            onUndoLog={handleUndoLog}
            onOpenHouseholdModal={() => setIsHouseholdModalOpen(true)}
            onResetDemoData={handleResetDemoData}
            onClearAllData={handleClearAllData}
          />
        )}
      </main>

      {/* Toast Notification with One-Tap Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-40 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center justify-between gap-4"
        >
          <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
          {toast.undoLogId && (
            <button
              type="button"
              onClick={() => {
                const id = toast.undoLogId;
                setToast(null);
                if (id) handleUndoLog(id);
              }}
              className="min-h-[34px] px-2.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap flex items-center gap-1 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo
            </button>
          )}
        </div>
      )}

      {/* Mobile Bottom Tab Bar (under 15% mobile viewport height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-4 h-14">
          <button
            type="button"
            onClick={() => setActiveView('use-first')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeView === 'use-first' ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            <ListChecks className="w-5 h-5" />
            <span>Use First</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('scan-receipt')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeView === 'scan-receipt' ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span>Scan</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('recipes')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeView === 'recipes' ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            <ChefHat className="w-5 h-5" />
            <span>Recipes</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('savings')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeView === 'savings' ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            <PiggyBank className="w-5 h-5" />
            <span>Savings</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <AddItemModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddItem={handleAddItem}
      />

      <HouseholdModal
        isOpen={isHouseholdModalOpen}
        profile={profile}
        onClose={() => setIsHouseholdModalOpen(false)}
        onSave={(updated) => {
          setProfile(updated);
          setRecipes([]);
          setToast({ message: 'Household preferences updated.' });
        }}
      />
    </div>
  );
}
