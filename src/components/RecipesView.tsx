import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  RefreshCw,
  UtensilsCrossed,
} from 'lucide-react';
import { getDaysUntilExpiry } from '../data/foodkeeper';
import {
  HouseholdProfile,
  InventoryItem,
  RecipeSuggestion,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface RecipesViewProps {
  items: InventoryItem[];
  profile: HouseholdProfile;
  recipes: RecipeSuggestion[];
  onSetRecipes: (recipes: RecipeSuggestion[]) => void;
  onMarkIngredientsUsed: (itemIds: string[]) => void;
  onOpenHouseholdModal: () => void;
}

export function RecipesView({
  items,
  profile,
  recipes,
  onSetRecipes,
  onMarkIngredientsUsed,
  onOpenHouseholdModal,
}: RecipesViewProps) {
  const sortedItems = useMemo(
    () =>
      [...items].sort(
        (a, b) => getDaysUntilExpiry(a.expiresAt) - getDaysUntilExpiry(b.expiresAt)
      ),
    [items]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    sortedItems.slice(0, 6).map((i) => i.id)
  );
  const [mealFocus, setMealFocus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);
  const [cookingRecipe, setCookingRecipe] = useState<RecipeSuggestion | null>(
    null
  );
  const [checkedCookItemIds, setCheckedCookItemIds] = useState<string[]>([]);
  const [cookedBanner, setCookedBanner] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIds((prev) => {
      const valid = prev.filter((id) => items.some((i) => i.id === id));
      if (valid.length > 0) return valid;
      return sortedItems.slice(0, 6).map((i) => i.id);
    });
  }, [items, sortedItems]);

  const handleGenerateRecipes = async () => {
    const priorityPool = sortedItems.filter((i) => selectedIds.includes(i.id));
    const expiringPayload = (priorityPool.length > 0 ? priorityPool : sortedItems.slice(0, 6)).map(
      (i) => ({
        name: i.name,
        daysLeft: getDaysUntilExpiry(i.expiresAt),
        quantity: i.quantity,
        unit: i.unit,
        category: i.category,
      })
    );

    if (expiringPayload.length === 0) {
      setError('Add items to your kitchen inventory first to generate rescue recipes.');
      return;
    }

    setLoading(true);
    setError(null);
    setCookedBanner(null);

    try {
      const response = await fetch('/api/recipes/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expiringItems: expiringPayload,
          allItems: sortedItems.map((i) => ({ name: i.name, category: i.category })),
          householdSize: profile.householdSize,
          dietaryPreferences: profile.dietaryPreferences,
          mealFocus: mealFocus.trim() || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Could not generate recipes.');
        return;
      }

      const nextRecipes: RecipeSuggestion[] = data.recipes || [];
      onSetRecipes(nextRecipes);
      if (nextRecipes[0]) {
        setExpandedRecipeId(nextRecipes[0].id);
      }
    } catch {
      setError('Network error while contacting recipe service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (recipes.length === 0 && items.length > 0 && !loading && !error) {
      handleGenerateRecipes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleIngredientSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openCookConfirm = (recipe: RecipeSuggestion) => {
    const lowerRescued = recipe.rescuedIngredients.map((n) => n.toLowerCase());
    const matchedIds = sortedItems
      .filter((item) => {
        const itemLower = item.name.toLowerCase();
        return lowerRescued.some(
          (r) =>
            itemLower.includes(r) ||
            r.includes(itemLower) ||
            itemLower
              .split(' ')
              .some((word) => word.length > 3 && r.includes(word))
        );
      })
      .map((i) => i.id);

    setCookingRecipe(recipe);
    setCheckedCookItemIds(matchedIds);
  };

  const handleConfirmCooked = () => {
    if (!cookingRecipe) return;
    if (checkedCookItemIds.length > 0) {
      onMarkIngredientsUsed(checkedCookItemIds);
    }
    setCookedBanner(
      `Logged ${checkedCookItemIds.length} ingredient${
        checkedCookItemIds.length === 1 ? '' : 's'
      } as used from "${cookingRecipe.title}". Savings updated.`
    );
    setCookingRecipe(null);
    setCheckedCookItemIds([]);
  };

  return (
    <div className="space-y-8">
      {/* Top Split: Rescue Controls + Featured Meal Visual */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-2xl font-bold text-slate-900 font-display">
                Rescue Recipes
              </h1>
              <button
                type="button"
                onClick={onOpenHouseholdModal}
                className="text-xs font-medium text-emerald-800 hover:underline"
              >
                {profile.householdSize} servings · {profile.dietaryPreferences.join(', ')}
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Ranked by how many soon-to-expire ingredients they rescue together. Select which ingredients you want to prioritize tonight.
            </p>

            {sortedItems.length > 0 && (
              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">
                  Prioritize expiring items ({selectedIds.length} selected)
                </p>
                <div className="flex flex-wrap gap-2">
                  {sortedItems.slice(0, 8).map((item) => {
                    const days = getDaysUntilExpiry(item.expiresAt);
                    const selected = selectedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleIngredientSelection(item.id)}
                        className={`min-h-[36px] px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                          selected
                            ? 'bg-emerald-50 border-emerald-700 text-emerald-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span>{item.name}</span>
                        <span className="font-mono tabular-nums text-[11px] opacity-75">
                          {days <= 0 ? 'Today' : `${days}d`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-100">
            <input
              type="text"
              value={mealFocus}
              onChange={(e) => setMealFocus(e.target.value)}
              placeholder="Optional: e.g. 20-min skillet, breakfast, lunch bowl..."
              aria-label="Optional meal focus"
              className="flex-1 min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="button"
              disabled={loading || items.length === 0}
              onClick={handleGenerateRecipes}
              className="min-h-[42px] px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Matching Recipes...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Find Rescue Recipes
                </>
              )}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-200 min-h-[220px]">
          <ResilientImage
            src="/src/assets/images/rescue_skillet_meal_1795720083003.jpg"
            alt="Home-cooked weeknight rescue bowl with seared chicken, wilted greens, tomatoes, and avocado"
            className="w-full h-full lg:h-full object-cover"
            fallbackLabel="Weeknight Rescue Meal"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5 text-white">
            <p className="text-sm font-semibold">Cook what you already bought</p>
            <p className="text-xs text-slate-200 mt-0.5">
              One-tap ingredient logging updates your savings ledger right after dinner.
            </p>
          </div>
        </div>
      </section>

      {cookedBanner && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 font-medium flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          {cookedBanner}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Ranked Recipes List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-64 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 animate-pulse"
            >
              <div className="h-5 w-2/3 bg-slate-200 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
              <div className="h-24 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : recipes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <UtensilsCrossed className="w-9 h-9 text-slate-300 mx-auto" />
          <p className="text-base font-semibold text-slate-900">
            No rescue recipes generated yet
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Select expiring items above and click "Find Rescue Recipes" to get meals ranked by how much food they save.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {recipes.map((recipe, index) => {
            const isExpanded = expandedRecipeId === recipe.id;
            const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;

            return (
              <article
                key={recipe.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-emerald-800">
                        #{index + 1} Best Match · Rescues{' '}
                        <span className="font-mono tabular-nums">
                          {recipe.rescuedIngredients.length}
                        </span>{' '}
                        items
                      </span>
                      <span className="font-mono tabular-nums flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {totalMinutes} min · {recipe.servings} servings ·{' '}
                        {recipe.difficulty}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-slate-900 font-display">
                      {recipe.title}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {recipe.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 mb-1.5">
                        Using from your fridge
                      </p>
                      <ul className="space-y-1 text-xs text-slate-700">
                        {recipe.rescuedIngredients.map((ing) => (
                          <li key={ing} className="flex items-start gap-1.5">
                            <Check
                              className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{ing}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-900 mb-1.5">
                        Pantry staples
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {recipe.pantryStaples.join(', ') || 'Salt, pepper, oil'}
                      </p>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <p className="text-xs font-semibold text-slate-900">
                        Cooking Steps
                      </p>
                      <ol className="space-y-2 text-sm text-slate-700 list-decimal list-inside">
                        {recipe.steps.map((step, stepIdx) => (
                          <li key={stepIdx} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRecipeId(isExpanded ? null : recipe.id)
                    }
                    className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Hide Steps
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        View {recipe.steps.length} Steps
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => openCookConfirm(recipe)}
                    className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5"
                  >
                    <ChefHat className="w-4 h-4" />
                    Cooked This · Log Used
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* One-Tap Ingredient Confirmation Modal after Cooking */}
      {cookingRecipe && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cook-confirm-title"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl p-6 space-y-5">
            <div>
              <h3
                id="cook-confirm-title"
                className="text-lg font-semibold text-slate-900 font-display"
              >
                Mark Finished Ingredients as Used
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Uncheck anything you still have leftovers of from "{cookingRecipe.title}".
              </p>
            </div>

            {sortedItems.length === 0 ? (
              <p className="text-sm text-slate-600">
                No matching items remaining in inventory.
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {sortedItems.map((item) => {
                  const checked = checkedCookItemIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setCheckedCookItemIds((prev) =>
                          prev.includes(item.id)
                            ? prev.filter((id) => id !== item.id)
                            : [...prev, item.id]
                        )
                      }
                      className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
                    >
                      <span className="text-sm font-medium text-slate-800">
                        {item.name}
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          ${item.estimatedPrice.toFixed(2)}
                        </span>
                        <span
                          className={`w-5 h-5 rounded border flex items-center justify-center ${
                            checked
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCookingRecipe(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCooked}
                className="min-h-[40px] px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                Confirm ({checkedCookItemIds.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
