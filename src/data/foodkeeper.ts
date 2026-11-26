import {
  ActivityLogEntry,
  FoodCategory,
  HouseholdProfile,
  InventoryItem,
  StorageLocation,
} from '../types';

export const FOOD_CATEGORIES: FoodCategory[] = [
  'Leafy Greens & Herbs',
  'Vegetables',
  'Fruit & Berries',
  'Meat & Poultry',
  'Seafood',
  'Dairy & Eggs',
  'Bakery & Bread',
  'Deli & Prepared',
  'Pantry & Dry Goods',
  'Beverages',
];

export const STORAGE_LABELS: Record<StorageLocation, string> = {
  fridge: 'Fridge',
  freezer: 'Freezer',
  pantry: 'Pantry',
};

/**
 * Conservative shelf-life table (in days) modeled after the USDA FoodKeeper dataset.
 * 0 indicates the storage location is not recommended for raw/perishable items.
 */
export const FOODKEEPER_SHELF_LIFE: Record<
  FoodCategory,
  Record<StorageLocation, number>
> = {
  'Leafy Greens & Herbs': { fridge: 5, freezer: 180, pantry: 1 },
  Vegetables: { fridge: 7, freezer: 240, pantry: 5 },
  'Fruit & Berries': { fridge: 5, freezer: 240, pantry: 3 },
  'Meat & Poultry': { fridge: 2, freezer: 120, pantry: 1 },
  Seafood: { fridge: 2, freezer: 90, pantry: 1 },
  'Dairy & Eggs': { fridge: 10, freezer: 60, pantry: 1 },
  'Bakery & Bread': { fridge: 7, freezer: 90, pantry: 4 },
  'Deli & Prepared': { fridge: 4, freezer: 60, pantry: 1 },
  'Pantry & Dry Goods': { fridge: 180, freezer: 365, pantry: 180 },
  Beverages: { fridge: 10, freezer: 90, pantry: 90 },
};

export const RECOMMENDED_STORAGE: Record<FoodCategory, StorageLocation> = {
  'Leafy Greens & Herbs': 'fridge',
  Vegetables: 'fridge',
  'Fruit & Berries': 'fridge',
  'Meat & Poultry': 'fridge',
  Seafood: 'fridge',
  'Dairy & Eggs': 'fridge',
  'Bakery & Bread': 'pantry',
  'Deli & Prepared': 'fridge',
  'Pantry & Dry Goods': 'pantry',
  Beverages: 'fridge',
};

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToISODate(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function getDaysUntilExpiry(expiresAt: string, now = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = expiresAt.split('-').map(Number);
  const exp = new Date(y, m - 1, d);
  return Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDefaultShelfLifeDays(
  category: FoodCategory,
  storage: StorageLocation
): number {
  return FOODKEEPER_SHELF_LIFE[category]?.[storage] ?? 5;
}

export function guessFoodMetadata(itemName: string): {
  category: FoodCategory;
  storage: StorageLocation;
  shelfLifeDays: number;
  estimatedPrice: number;
} {
  const lower = itemName.toLowerCase();

  const rules: Array<{
    keywords: string[];
    category: FoodCategory;
    storage: StorageLocation;
    price: number;
  }> = [
    {
      keywords: ['spinach', 'kale', 'arugula', 'lettuce', 'cilantro', 'parsley', 'basil', 'mint', 'greens', 'herb'],
      category: 'Leafy Greens & Herbs',
      storage: 'fridge',
      price: 3.49,
    },
    {
      keywords: ['chicken', 'turkey', 'beef', 'pork', 'steak', 'sausage', 'bacon', 'thigh', 'breast', 'ground'],
      category: 'Meat & Poultry',
      storage: 'fridge',
      price: 8.99,
    },
    {
      keywords: ['salmon', 'shrimp', 'cod', 'tilapia', 'tuna', 'fish', 'crab', 'scallop'],
      category: 'Seafood',
      storage: 'fridge',
      price: 10.99,
    },
    {
      keywords: ['milk', 'yogurt', 'cheese', 'cheddar', 'mozzarella', 'butter', 'cream', 'egg', 'eggs', 'kefir'],
      category: 'Dairy & Eggs',
      storage: 'fridge',
      price: 4.79,
    },
    {
      keywords: ['avocado', 'berry', 'berries', 'strawberry', 'blueberry', 'banana', 'apple', 'lemon', 'lime', 'orange', 'grape'],
      category: 'Fruit & Berries',
      storage: 'fridge',
      price: 4.29,
    },
    {
      keywords: ['carrot', 'broccoli', 'pepper', 'tomato', 'onion', 'garlic', 'zucchini', 'mushroom', 'cucumber', 'celery', 'potato'],
      category: 'Vegetables',
      storage: 'fridge',
      price: 2.99,
    },
    {
      keywords: ['bread', 'sourdough', 'bagel', 'tortilla', 'bun', 'roll', 'croissant', 'pita', 'loaf'],
      category: 'Bakery & Bread',
      storage: 'pantry',
      price: 4.99,
    },
    {
      keywords: ['hummus', 'salsa', 'tofu', 'deli', 'rotisserie', 'soup', 'pasta salad', 'guacamole'],
      category: 'Deli & Prepared',
      storage: 'fridge',
      price: 4.49,
    },
    {
      keywords: ['juice', 'oat milk', 'almond milk', 'kombucha', 'broth', 'stock', 'coffee'],
      category: 'Beverages',
      storage: 'fridge',
      price: 4.29,
    },
  ];

  for (const rule of rules) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return {
        category: rule.category,
        storage: rule.storage,
        shelfLifeDays: getDefaultShelfLifeDays(rule.category, rule.storage),
        estimatedPrice: rule.price,
      };
    }
  }

  return {
    category: 'Pantry & Dry Goods',
    storage: 'pantry',
    shelfLifeDays: getDefaultShelfLifeDays('Pantry & Dry Goods', 'pantry'),
    estimatedPrice: 3.99,
  };
}

export function createStarterInventory(): InventoryItem[] {
  const today = toISODate(new Date());
  return [
    {
      id: 'item-spinach',
      name: 'Organic Baby Spinach',
      category: 'Leafy Greens & Herbs',
      storage: 'fridge',
      quantity: '5',
      unit: 'oz clamshell',
      estimatedPrice: 3.99,
      addedAt: addDaysToISODate(today, -5),
      expiresAt: today,
      source: 'starter',
    },
    {
      id: 'item-chicken',
      name: 'Boneless Chicken Thighs',
      category: 'Meat & Poultry',
      storage: 'fridge',
      quantity: '1.5',
      unit: 'lb',
      estimatedPrice: 9.5,
      addedAt: addDaysToISODate(today, -2),
      expiresAt: addDaysToISODate(today, 1),
      source: 'starter',
    },
    {
      id: 'item-cilantro',
      name: 'Fresh Cilantro Bunch',
      category: 'Leafy Greens & Herbs',
      storage: 'fridge',
      quantity: '1',
      unit: 'bunch',
      estimatedPrice: 1.29,
      addedAt: addDaysToISODate(today, -4),
      expiresAt: addDaysToISODate(today, 1),
      source: 'starter',
    },
    {
      id: 'item-avocados',
      name: 'Ripe Hass Avocados',
      category: 'Fruit & Berries',
      storage: 'fridge',
      quantity: '2',
      unit: 'ct',
      estimatedPrice: 3.2,
      addedAt: addDaysToISODate(today, -3),
      expiresAt: addDaysToISODate(today, 2),
      source: 'starter',
    },
    {
      id: 'item-tomatoes',
      name: 'Cherry Tomatoes',
      category: 'Vegetables',
      storage: 'fridge',
      quantity: '1',
      unit: 'pint',
      estimatedPrice: 3.49,
      addedAt: addDaysToISODate(today, -3),
      expiresAt: addDaysToISODate(today, 4),
      source: 'starter',
    },
    {
      id: 'item-sourdough',
      name: 'Country Sourdough Loaf',
      category: 'Bakery & Bread',
      storage: 'pantry',
      quantity: '1',
      unit: 'loaf',
      estimatedPrice: 5.25,
      addedAt: addDaysToISODate(today, -2),
      expiresAt: addDaysToISODate(today, 3),
      source: 'starter',
    },
    {
      id: 'item-yogurt',
      name: 'Plain Greek Yogurt',
      category: 'Dairy & Eggs',
      storage: 'fridge',
      quantity: '32',
      unit: 'oz tub',
      estimatedPrice: 5.49,
      addedAt: addDaysToISODate(today, -3),
      expiresAt: addDaysToISODate(today, 7),
      source: 'starter',
    },
    {
      id: 'item-eggs',
      name: 'Pasture-Raised Eggs',
      category: 'Dairy & Eggs',
      storage: 'fridge',
      quantity: '12',
      unit: 'ct',
      estimatedPrice: 5.99,
      addedAt: addDaysToISODate(today, -4),
      expiresAt: addDaysToISODate(today, 14),
      source: 'starter',
    },
    {
      id: 'item-salmon',
      name: 'Wild Salmon Fillets',
      category: 'Seafood',
      storage: 'freezer',
      quantity: '2',
      unit: 'fillets',
      estimatedPrice: 12.99,
      addedAt: addDaysToISODate(today, -12),
      expiresAt: addDaysToISODate(today, 78),
      source: 'starter',
    },
  ];
}

export function createStarterActivityLog(): ActivityLogEntry[] {
  const now = new Date();
  const daysAgo = (d: number) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    return dt.toISOString();
  };

  return [
    {
      id: 'log-1',
      itemId: 'old-1',
      itemName: 'Whole Milk (Half Gallon)',
      category: 'Dairy & Eggs',
      action: 'used',
      estimatedPrice: 3.89,
      loggedAt: daysAgo(1),
      daysRemainingAtAction: 1,
    },
    {
      id: 'log-2',
      itemId: 'old-2',
      itemName: 'Broccoli Florets',
      category: 'Vegetables',
      action: 'used',
      estimatedPrice: 3.49,
      loggedAt: daysAgo(2),
      daysRemainingAtAction: 0,
    },
    {
      id: 'log-3',
      itemId: 'old-3',
      itemName: 'Ground Turkey',
      category: 'Meat & Poultry',
      action: 'used',
      estimatedPrice: 7.5,
      loggedAt: daysAgo(3),
      daysRemainingAtAction: 1,
    },
    {
      id: 'log-4',
      itemId: 'old-4',
      itemName: 'Fresh Strawberries',
      category: 'Fruit & Berries',
      action: 'tossed',
      estimatedPrice: 4.29,
      loggedAt: daysAgo(4),
      daysRemainingAtAction: -1,
    },
    {
      id: 'log-5',
      itemId: 'old-5',
      itemName: 'Sharp Cheddar Block',
      category: 'Dairy & Eggs',
      action: 'used',
      estimatedPrice: 4.99,
      loggedAt: daysAgo(6),
      daysRemainingAtAction: 2,
    },
  ];
}

export const DEFAULT_HOUSEHOLD_PROFILE: HouseholdProfile = {
  householdSize: 2,
  dietaryPreferences: ['No Restrictions'],
  morningReminderHour: '08:00',
  browserNotificationsEnabled: false,
  onboardingCompleted: true,
};

export const DIETARY_OPTIONS = [
  'No Restrictions',
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Pescatarian',
  'High-Protein',
];

export const SAMPLE_BARCODES = [
  { code: '3017620422003', label: 'Hazelnut Spread (Pantry)' },
  { code: '0041196010121', label: 'Chicken Noodle Soup' },
  { code: '0038000138416', label: 'Breakfast Cereal' },
];
