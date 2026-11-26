export type StorageLocation = 'fridge' | 'freezer' | 'pantry';

export type FoodCategory =
  | 'Leafy Greens & Herbs'
  | 'Vegetables'
  | 'Fruit & Berries'
  | 'Meat & Poultry'
  | 'Seafood'
  | 'Dairy & Eggs'
  | 'Bakery & Bread'
  | 'Deli & Prepared'
  | 'Pantry & Dry Goods'
  | 'Beverages';

export interface InventoryItem {
  id: string;
  name: string;
  category: FoodCategory;
  storage: StorageLocation;
  quantity: string;
  unit: string;
  estimatedPrice: number;
  addedAt: string; // ISO date YYYY-MM-DD
  expiresAt: string; // ISO date YYYY-MM-DD
  source: 'receipt' | 'manual' | 'barcode' | 'starter';
  rawReceiptText?: string;
}

export interface ActivityLogEntry {
  id: string;
  itemId: string;
  itemName: string;
  category: FoodCategory;
  action: 'used' | 'tossed';
  estimatedPrice: number;
  loggedAt: string; // ISO timestamp
  daysRemainingAtAction: number;
}

export interface HouseholdProfile {
  householdSize: number;
  dietaryPreferences: string[];
  morningReminderHour: string;
  browserNotificationsEnabled: boolean;
  onboardingCompleted: boolean;
}

export interface ScannedReceiptItem {
  tempId: string;
  rawText: string;
  matchedName: string;
  category: FoodCategory;
  quantity: string;
  unit: string;
  estimatedPrice: number;
  storage: StorageLocation;
  shelfLifeDays: number;
  selected: boolean;
}

export interface RecipeSuggestion {
  id: string;
  title: string;
  summary: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  difficulty: 'Easy' | 'Medium';
  rescuedIngredients: string[];
  pantryStaples: string[];
  steps: string[];
}

export type AppView = 'use-first' | 'scan-receipt' | 'recipes' | 'savings';
