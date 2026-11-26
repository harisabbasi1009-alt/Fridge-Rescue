import { useState } from 'react';
import {
  Camera,
  Check,
  FileText,
  Loader2,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  addDaysToISODate,
  FOOD_CATEGORIES,
  getDefaultShelfLifeDays,
  toISODate,
} from '../data/foodkeeper';
import {
  FoodCategory,
  InventoryItem,
  ScannedReceiptItem,
  StorageLocation,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface ReceiptScanViewProps {
  onConfirmItems: (newItems: InventoryItem[]) => void;
  onCancel: () => void;
}

const SAMPLE_RECEIPT_PATH =
  '/src/assets/images/sample_grocery_receipt_1795720081983.jpg';

const SAMPLE_RECEIPT_TEXT = `FRESH MARKET
ORGANIC SPINACH          3.99
BABY CARROTS             2.49
WHOLE MILK 1GAL          4.79
CHICKEN BREAST           9.50
SOURDOUGH LOAF           5.25
AVOCADOS 3CT             4.50
CHEDDAR CHEESE           4.99
CILANTRO BUNCH           1.29
GREEK YOGURT             5.49`;

export function ReceiptScanView({
  onConfirmItems,
  onCancel,
}: ReceiptScanViewProps) {
  const [inputMode, setInputMode] = useState<'photo' | 'text'>('photo');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [receiptText, setReceiptText] = useState(SAMPLE_RECEIPT_TEXT);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [detectedItems, setDetectedItems] = useState<ScannedReceiptItem[]>([]);

  const runReceiptScan = async (payload: {
    imageBase64?: string;
    mimeType?: string;
    receiptText?: string;
  }) => {
    setScanning(true);
    setError(null);

    try {
      const response = await fetch('/api/receipt/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Could not scan this receipt.');
        return;
      }

      setStoreName(data.storeName || 'Grocery Store');
      setDetectedItems(data.items || []);
    } catch {
      setError('Network error while scanning receipt. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setPreviewUrl(result);
      const base64 = result.split(',')[1];
      if (base64) {
        runReceiptScan({
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleScanSampleImage = async () => {
    setPreviewUrl(SAMPLE_RECEIPT_PATH);
    setScanning(true);
    setError(null);

    try {
      const imgRes = await fetch(SAMPLE_RECEIPT_PATH);
      const blob = await imgRes.blob();
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          resolve(dataUrl.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('Failed to read sample receipt'));
        reader.readAsDataURL(blob);
      });

      await runReceiptScan({
        imageBase64: base64,
        mimeType: blob.type || 'image/jpeg',
      });
    } catch {
      setScanning(false);
      setError('Could not load sample receipt image.');
    }
  };

  const handleUpdateDetected = (
    tempId: string,
    patch: Partial<ScannedReceiptItem>
  ) => {
    setDetectedItems((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const next = { ...item, ...patch };
        if (patch.category || patch.storage) {
          next.shelfLifeDays = getDefaultShelfLifeDays(
            next.category,
            next.storage
          );
        }
        return next;
      })
    );
  };

  const handleRemoveDetected = (tempId: string) => {
    setDetectedItems((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const handleConfirmAdd = () => {
    const today = toISODate(new Date());
    const selected = detectedItems.filter((d) => d.selected && d.matchedName.trim());
    if (selected.length === 0) return;

    const mapped: InventoryItem[] = selected.map((d, idx) => ({
      id: `receipt-${Date.now()}-${idx}`,
      name: d.matchedName.trim(),
      category: d.category,
      storage: d.storage,
      quantity: d.quantity || '1',
      unit: d.unit || 'ct',
      estimatedPrice: Number(d.estimatedPrice) || 3.99,
      addedAt: today,
      expiresAt: addDaysToISODate(today, Math.max(1, d.shelfLifeDays)),
      source: 'receipt',
      rawReceiptText: d.rawText,
    }));

    onConfirmItems(mapped);
  };

  const selectedCount = detectedItems.filter((i) => i.selected).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-display">
            Scan Grocery Receipt
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Snap or upload a receipt photo. Item matching expands store abbreviations and applies conservative USDA FoodKeeper shelf life in under 30 seconds.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap self-start"
        >
          Back to Use First
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Receipt Upload / Sample / Text Fallback */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setInputMode('photo')}
              className={`min-h-[40px] px-3 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                inputMode === 'photo'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              Receipt Photo
            </button>
            <button
              type="button"
              onClick={() => setInputMode('text')}
              className={`min-h-[40px] px-3 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                inputMode === 'text'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              Paste Receipt Text
            </button>
          </div>

          {inputMode === 'photo' ? (
            <div className="space-y-4">
              <label className="block border-2 border-dashed border-slate-300 hover:border-emerald-600 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
                <Upload className="w-7 h-7 text-emerald-700 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900">
                  Upload or take a receipt photo
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  JPG, PNG, or HEIC from your phone camera or files
                </p>
              </label>

              <button
                type="button"
                disabled={scanning}
                onClick={handleScanSampleImage}
                className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Receipt className="w-4 h-4" />
                Scan Sample Supermarket Receipt
              </button>

              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <ResilientImage
                  src={previewUrl || SAMPLE_RECEIPT_PATH}
                  alt="Grocery receipt preview ready for OCR scanning"
                  className="w-full max-h-[380px] object-contain mx-auto"
                  fallbackLabel="Receipt Preview"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="receipt-text-input"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Paste digital order or receipt text
                </label>
                <textarea
                  id="receipt-text-input"
                  rows={10}
                  value={receiptText}
                  onChange={(e) => setReceiptText(e.target.value)}
                  className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <button
                type="button"
                disabled={scanning || !receiptText.trim()}
                onClick={() => runReceiptScan({ receiptText })}
                className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {scanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Parsing Receipt...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Parse Items & Shelf Life
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right Column: 30-Second Review & Confirmation Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 font-display">
                {storeName
                  ? `Detected Items · ${storeName}`
                  : 'Review & Confirm Detected Items'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Edit abbreviated names, move storage locations, or uncheck non-perishables before saving.
              </p>
            </div>
            {detectedItems.length > 0 && (
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={handleConfirmAdd}
                className="min-h-[42px] px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add {selectedCount} Item{selectedCount === 1 ? '' : 's'}
              </button>
            )}
          </div>

          {error && (
            <div className="m-5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {scanning ? (
            <div className="p-6 space-y-4" aria-busy="true">
              <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-800">
                <Loader2 className="w-4 h-4 animate-spin" />
                Reading receipt lines and matching USDA FoodKeeper shelf life...
              </div>
              {[1, 2, 3, 4, 5].map((row) => (
                <div
                  key={row}
                  className="h-12 rounded-lg bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : detectedItems.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Receipt className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">
                No receipt scanned yet
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Upload a receipt photo or click "Scan Sample Supermarket Receipt" on the left to extract items and estimate expiry dates.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {detectedItems.map((item) => (
                <div
                  key={item.tempId}
                  className={`p-4 sm:px-6 flex flex-col gap-3 ${
                    item.selected ? 'bg-white' : 'bg-slate-50 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateDetected(item.tempId, {
                            selected: !item.selected,
                          })
                        }
                        aria-label={`Toggle ${item.matchedName}`}
                        className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          item.selected
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex-1 min-w-0 space-y-1">
                        <input
                          type="text"
                          value={item.matchedName}
                          onChange={(e) =>
                            handleUpdateDetected(item.tempId, {
                              matchedName: e.target.value,
                            })
                          }
                          aria-label="Item name"
                          className="w-full text-sm font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-emerald-600 focus:outline-none pb-0.5"
                        />
                        <p className="text-xs text-slate-500 font-mono truncate">
                          Receipt line: {item.rawText}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveDetected(item.tempId)}
                      aria-label={`Remove ${item.matchedName}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pl-9">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Category
                      </label>
                      <select
                        value={item.category}
                        onChange={(e) =>
                          handleUpdateDetected(item.tempId, {
                            category: e.target.value as FoodCategory,
                          })
                        }
                        className="w-full min-h-[36px] px-2 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      >
                        {FOOD_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Storage
                      </label>
                      <select
                        value={item.storage}
                        onChange={(e) =>
                          handleUpdateDetected(item.tempId, {
                            storage: e.target.value as StorageLocation,
                          })
                        }
                        className="w-full min-h-[36px] px-2 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      >
                        <option value="fridge">Fridge</option>
                        <option value="freezer">Freezer</option>
                        <option value="pantry">Pantry</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Shelf Life (Days)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="365"
                        value={item.shelfLifeDays}
                        onChange={(e) =>
                          handleUpdateDetected(item.tempId, {
                            shelfLifeDays: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full min-h-[36px] px-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Price ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.estimatedPrice}
                        onChange={(e) =>
                          handleUpdateDetected(item.tempId, {
                            estimatedPrice: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full min-h-[36px] px-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
