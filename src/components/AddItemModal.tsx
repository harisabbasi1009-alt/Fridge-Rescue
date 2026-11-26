import { useEffect, useState } from 'react';
import { Barcode, Loader2, Plus, X } from 'lucide-react';
import {
  addDaysToISODate,
  FOOD_CATEGORIES,
  getDefaultShelfLifeDays,
  guessFoodMetadata,
  SAMPLE_BARCODES,
  STORAGE_LABELS,
  toISODate,
} from '../data/foodkeeper';
import { FoodCategory, InventoryItem, StorageLocation } from '../types';

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddItem: (item: InventoryItem) => void;
}

export function AddItemModal({ isOpen, onClose, onAddItem }: AddItemModalProps) {
  const [tab, setTab] = useState<'manual' | 'barcode'>('manual');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Vegetables');
  const [storage, setStorage] = useState<StorageLocation>('fridge');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('ct');
  const [estimatedPrice, setEstimatedPrice] = useState('3.99');
  const [shelfLifeDays, setShelfLifeDays] = useState(7);
  const [customExpiresAt, setCustomExpiresAt] = useState('');
  const [source, setSource] = useState<'manual' | 'barcode'>('manual');

  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const today = toISODate(new Date());
    setCustomExpiresAt(addDaysToISODate(today, shelfLifeDays));
  }, [shelfLifeDays, isOpen]);

  if (!isOpen) return null;

  const handleNameChange = (value: string) => {
    setName(value);
    if (value.trim().length >= 3) {
      const guess = guessFoodMetadata(value);
      setCategory(guess.category);
      setStorage(guess.storage);
      setShelfLifeDays(guess.shelfLifeDays);
      setEstimatedPrice(guess.estimatedPrice.toFixed(2));
    }
  };

  const handleCategoryOrStorageChange = (
    nextCategory: FoodCategory,
    nextStorage: StorageLocation
  ) => {
    setCategory(nextCategory);
    setStorage(nextStorage);
    const days = getDefaultShelfLifeDays(nextCategory, nextStorage);
    setShelfLifeDays(days);
  };

  const handleLookupBarcode = async (codeToSearch?: string) => {
    const code = (codeToSearch ?? barcodeInput).trim();
    if (!code) return;
    setBarcodeInput(code);
    setBarcodeLoading(true);
    setBarcodeError(null);

    try {
      const res = await fetch(`/api/barcode/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        setBarcodeError(data.error || 'Product not found for this barcode.');
        return;
      }

      setName(data.name || '');
      const matchedCat = FOOD_CATEGORIES.includes(data.category)
        ? (data.category as FoodCategory)
        : 'Pantry & Dry Goods';
      const matchedStorage: StorageLocation =
        data.storage === 'fridge' ||
        data.storage === 'freezer' ||
        data.storage === 'pantry'
          ? data.storage
          : 'pantry';
      setCategory(matchedCat);
      setStorage(matchedStorage);
      setQuantity(String(data.quantity || '1'));
      setUnit('pkg');
      setShelfLifeDays(
        Number(data.shelfLifeDays) ||
          getDefaultShelfLifeDays(matchedCat, matchedStorage)
      );
      setSource('barcode');
      setTab('manual');
    } catch {
      setBarcodeError('Unable to reach barcode lookup service. Enter item manually.');
    } finally {
      setBarcodeLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const today = toISODate(new Date());
    const newItem: InventoryItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      category,
      storage,
      quantity: quantity.trim() || '1',
      unit: unit.trim() || 'ct',
      estimatedPrice: Math.max(0.25, parseFloat(estimatedPrice) || 3.5),
      addedAt: today,
      expiresAt: customExpiresAt || addDaysToISODate(today, shelfLifeDays),
      source,
    };

    onAddItem(newItem);
    setName('');
    setQuantity('1');
    setUnit('ct');
    setBarcodeInput('');
    setBarcodeError(null);
    setSource('manual');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-item-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2
              id="add-item-title"
              className="text-lg font-semibold text-slate-900 font-display"
            >
              Add Grocery Item
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              USDA FoodKeeper estimates shelf life by category and storage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('manual')}
              className={`min-h-[40px] px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'manual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manual Entry
            </button>
            <button
              type="button"
              onClick={() => setTab('barcode')}
              className={`min-h-[40px] px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                tab === 'barcode'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Barcode className="w-4 h-4" />
              Barcode Lookup
            </button>
          </div>
        </div>

        {tab === 'barcode' ? (
          <div className="p-6 space-y-4">
            <div>
              <label
                htmlFor="barcode-field"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Enter UPC / EAN Barcode
              </label>
              <div className="flex gap-2">
                <input
                  id="barcode-field"
                  type="text"
                  inputMode="numeric"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="e.g. 3017620422003"
                  className="flex-1 min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="button"
                  disabled={barcodeLoading || !barcodeInput.trim()}
                  onClick={() => handleLookupBarcode()}
                  className="min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
                >
                  {barcodeLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Looking up
                    </>
                  ) : (
                    'Look Up'
                  )}
                </button>
              </div>
              {barcodeError && (
                <p className="text-xs text-red-700 mt-2">{barcodeError}</p>
              )}
            </div>

            <div className="pt-2 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-600 mb-2">
                Try a real sample product barcode
              </p>
              <div className="space-y-1.5">
                {SAMPLE_BARCODES.map((sample) => (
                  <button
                    key={sample.code}
                    type="button"
                    onClick={() => handleLookupBarcode(sample.code)}
                    className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 text-left text-sm border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    <span className="text-slate-800 font-medium">{sample.label}</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {sample.code}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label
                htmlFor="item-name"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Item Name
              </label>
              <input
                id="item-name"
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Organic Baby Spinach, Ground Turkey, Milk"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="item-category"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Food Category
                </label>
                <select
                  id="item-category"
                  value={category}
                  onChange={(e) =>
                    handleCategoryOrStorageChange(
                      e.target.value as FoodCategory,
                      storage
                    )
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {FOOD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 mb-1">
                  Storage Location
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['fridge', 'freezer', 'pantry'] as StorageLocation[]).map(
                    (loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => handleCategoryOrStorageChange(category, loc)}
                        className={`min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          storage === loc
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {STORAGE_LABELS[loc]}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="item-qty"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Quantity
                </label>
                <input
                  id="item-qty"
                  type="text"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="item-unit"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Unit
                </label>
                <input
                  id="item-unit"
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="ct, lb, oz"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="item-price"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Est. Value ($)
                </label>
                <input
                  id="item-price"
                  type="number"
                  step="0.01"
                  min="0.25"
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="item-shelf-days"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  FoodKeeper Estimate (Days)
                </label>
                <input
                  id="item-shelf-days"
                  type="number"
                  min="0"
                  max="365"
                  value={shelfLifeDays}
                  onChange={(e) =>
                    setShelfLifeDays(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="item-expires"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Use-By Date
                </label>
                <input
                  id="item-expires"
                  type="date"
                  value={customExpiresAt}
                  onChange={(e) => setCustomExpiresAt(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add to Inventory
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
