import 'dotenv/config';
import express, { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable receipt scanning and AI recipe matching.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_CATEGORIES = [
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
] as const;

const VALID_STORAGES = ['fridge', 'freezer', 'pantry'] as const;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/receipt/scan', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, receiptText } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        receiptText?: string;
      };

      if (!imageBase64 && !receiptText?.trim()) {
        res.status(400).json({
          error: 'Provide either a receipt photo or pasted receipt text to scan.',
        });
        return;
      }

      const ai = getAiClient();

      const promptText = `You are a grocery receipt parser and USDA FoodKeeper shelf-life estimator.
Extract every edible food or beverage line item from this grocery receipt.
Ignore non-food items (bags, tax, subtotal, totals, loyalty discounts, paper towels, soap).
For abbreviated store item names (e.g. "ORG SPNCH" or "BNLS CHKN BRST"), expand them into clean, human-readable product names (e.g. "Organic Baby Spinach", "Boneless Chicken Breast").
Assign each item:
- category: one of ${VALID_CATEGORIES.join(', ')}
- storage: recommended storage location ("fridge", "freezer", or "pantry")
- shelfLifeDays: conservative USDA FoodKeeper shelf life in days for that category and storage location (e.g., fresh chicken in fridge = 2, leafy greens in fridge = 5, milk/yogurt in fridge = 10, sourdough bread in pantry = 4, frozen items = 90+, pantry dry goods = 180)
- quantity: numeric string (e.g., "1", "2", "1.5")
- unit: unit string (e.g., "bag", "lb", "ct", "loaf", "tub", "gal")
- estimatedPrice: numeric price from receipt (or reasonable grocery estimate in USD if unclear).`;

      const contents = imageBase64
        ? {
            parts: [
              {
                inlineData: {
                  mimeType: mimeType || 'image/jpeg',
                  data: imageBase64,
                },
              },
              { text: promptText },
            ],
          }
        : `${promptText}\n\nReceipt text:\n${receiptText}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction:
            'Return strictly valid JSON matching the provided schema. Be accurate on prices and conservative on perishable shelf-life days.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              storeName: {
                type: Type.STRING,
                description: 'Store name printed on the receipt, or Unknown Store.',
              },
              purchaseDate: {
                type: Type.STRING,
                description: 'Purchase date printed on receipt if visible.',
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rawText: {
                      type: Type.STRING,
                      description: 'Original abbreviated line text from the receipt.',
                    },
                    matchedName: {
                      type: Type.STRING,
                      description: 'Clean normalized food item name.',
                    },
                    category: {
                      type: Type.STRING,
                      description: `One of: ${VALID_CATEGORIES.join(', ')}`,
                    },
                    quantity: {
                      type: Type.STRING,
                      description: 'Quantity as a short string, e.g. "1" or "1.5".',
                    },
                    unit: {
                      type: Type.STRING,
                      description: 'Unit such as "ct", "lb", "oz", "loaf", "bag", "tub".',
                    },
                    estimatedPrice: {
                      type: Type.NUMBER,
                      description: 'Item price in USD.',
                    },
                    storage: {
                      type: Type.STRING,
                      description: 'Recommended storage: fridge, freezer, or pantry.',
                    },
                    shelfLifeDays: {
                      type: Type.INTEGER,
                      description: 'Conservative shelf-life in days.',
                    },
                  },
                  required: [
                    'rawText',
                    'matchedName',
                    'category',
                    'quantity',
                    'unit',
                    'estimatedPrice',
                    'storage',
                    'shelfLifeDays',
                  ],
                },
              },
            },
            required: ['storeName', 'items'],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        storeName?: string;
        purchaseDate?: string;
        items?: Array<Record<string, unknown>>;
      };

      const normalizedItems = (parsed.items ?? []).map((item, idx) => {
        const category = VALID_CATEGORIES.includes(
          item.category as (typeof VALID_CATEGORIES)[number]
        )
          ? (item.category as (typeof VALID_CATEGORIES)[number])
          : 'Pantry & Dry Goods';

        const storage = VALID_STORAGES.includes(
          item.storage as (typeof VALID_STORAGES)[number]
        )
          ? (item.storage as (typeof VALID_STORAGES)[number])
          : 'fridge';

        return {
          tempId: `scan-${Date.now()}-${idx}`,
          rawText: String(item.rawText || item.matchedName || 'Unknown item'),
          matchedName: String(item.matchedName || item.rawText || 'Grocery Item'),
          category,
          quantity: String(item.quantity || '1'),
          unit: String(item.unit || 'ct'),
          estimatedPrice: Math.max(0.5, Number(item.estimatedPrice) || 3.99),
          storage,
          shelfLifeDays: Math.max(1, Math.round(Number(item.shelfLifeDays) || 5)),
          selected: true,
        };
      });

      res.json({
        storeName: parsed.storeName || 'Grocery Store',
        purchaseDate: parsed.purchaseDate || null,
        items: normalizedItems,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to scan receipt.';
      console.error('Receipt scan error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/recipes/suggest', async (req: Request, res: Response) => {
    try {
      const {
        expiringItems,
        allItems,
        householdSize,
        dietaryPreferences,
        mealFocus,
      } = req.body as {
        expiringItems: Array<{
          name: string;
          daysLeft: number;
          quantity: string;
          unit: string;
          category: string;
        }>;
        allItems: Array<{ name: string; category: string }>;
        householdSize?: number;
        dietaryPreferences?: string[];
        mealFocus?: string;
      };

      if (!expiringItems || expiringItems.length === 0) {
        res.status(400).json({
          error: 'Add at least one expiring or active item to generate rescue recipes.',
        });
        return;
      }

      const ai = getAiClient();

      const prompt = `Create 4 practical weeknight recipes ranked from highest to lowest by how many of the user's EXPIRING ingredients they use up.

PRIORITY EXPIRING INGREDIENTS (use as many of these as possible):
${expiringItems
  .map(
    (i) =>
      `- ${i.name} (${i.quantity} ${i.unit}, ${
        i.daysLeft <= 0 ? 'USE TODAY' : `${i.daysLeft} days left`
      })`
  )
  .join('\n')}

OTHER AVAILABLE INGREDIENTS IN KITCHEN:
${allItems.map((i) => `- ${i.name}`).join('\n') || 'None listed'}

HOUSEHOLD DETAILS:
- Servings needed: ${householdSize || 2}
- Dietary preferences: ${
        dietaryPreferences?.length ? dietaryPreferences.join(', ') : 'No Restrictions'
      }
${mealFocus ? `- Meal focus requested: ${mealFocus}` : ''}

Rules:
1. Rank recipe #1 as the single best dish that rescues the most urgent expiring items together.
2. In "rescuedIngredients", list the exact ingredient names from the user's inventory that the recipe uses (matching their names closely).
3. In "pantryStaples", list basic cooking staples needed (e.g., olive oil, salt, black pepper, garlic, soy sauce).
4. Keep instructions crisp, practical, and realistic for a busy home cook (under 40 minutes where possible).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a practical culinary planner focused on zero food waste. Return strictly valid JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: {
                  type: Type.STRING,
                  description: 'One concise sentence explaining what makes this a great rescue meal.',
                },
                prepMinutes: { type: Type.INTEGER },
                cookMinutes: { type: Type.INTEGER },
                servings: { type: Type.INTEGER },
                difficulty: {
                  type: Type.STRING,
                  description: 'Easy or Medium',
                },
                rescuedIngredients: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Exact inventory ingredient names used by this recipe.',
                },
                pantryStaples: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Common kitchen staples needed.',
                },
                steps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '3 to 6 clear step-by-step cooking instructions.',
                },
              },
              required: [
                'title',
                'summary',
                'prepMinutes',
                'cookMinutes',
                'servings',
                'difficulty',
                'rescuedIngredients',
                'pantryStaples',
                'steps',
              ],
            },
          },
        },
      });

      const rawJson = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawJson) as Array<Record<string, unknown>>;

      const recipes = parsed
        .map((r, idx) => ({
          id: `recipe-${Date.now()}-${idx}`,
          title: String(r.title || 'Weeknight Rescue Bowl'),
          summary: String(r.summary || ''),
          prepMinutes: Math.max(5, Number(r.prepMinutes) || 10),
          cookMinutes: Math.max(0, Number(r.cookMinutes) || 15),
          servings: Math.max(1, Number(r.servings) || householdSize || 2),
          difficulty: r.difficulty === 'Medium' ? 'Medium' : 'Easy',
          rescuedIngredients: Array.isArray(r.rescuedIngredients)
            ? r.rescuedIngredients.map(String)
            : [],
          pantryStaples: Array.isArray(r.pantryStaples)
            ? r.pantryStaples.map(String)
            : [],
          steps: Array.isArray(r.steps) ? r.steps.map(String) : [],
        }))
        .sort(
          (a, b) => b.rescuedIngredients.length - a.rescuedIngredients.length
        );

      res.json({ recipes });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate recipes.';
      console.error('Recipe suggest error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/barcode/:code', async (req: Request, res: Response) => {
    const code = String(req.params.code || '').replace(/[^0-9]/g, '');
    if (!code || code.length < 6) {
      res.status(400).json({ error: 'Enter a valid numeric barcode (6+ digits).' });
      return;
    }

    try {
      const upstream = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,
        {
          headers: { 'User-Agent': 'FridgeRescueMVP/1.0' },
          signal: AbortSignal.timeout(6000),
        }
      );

      if (!upstream.ok) {
        res.status(404).json({ error: `Barcode ${code} was not found.` });
        return;
      }

      const data = (await upstream.json()) as {
        status?: number;
        product?: {
          product_name?: string;
          brands?: string;
          quantity?: string;
          categories_tags?: string[];
        };
      };

      if (data.status !== 1 || !data.product?.product_name) {
        res.status(404).json({
          error: `No product match found for barcode ${code}. Try manual entry below.`,
        });
        return;
      }

      const name = data.product.brands
        ? `${data.product.brands.split(',')[0].trim()} ${data.product.product_name}`
        : data.product.product_name;

      const tags = (data.product.categories_tags || []).join(' ').toLowerCase();
      let category = 'Pantry & Dry Goods';
      let storage: 'fridge' | 'freezer' | 'pantry' = 'pantry';
      let shelfLifeDays = 180;

      if (tags.includes('dairy') || tags.includes('milk') || tags.includes('yogurt') || tags.includes('cheese')) {
        category = 'Dairy & Eggs';
        storage = 'fridge';
        shelfLifeDays = 10;
      } else if (tags.includes('meat') || tags.includes('poultry') || tags.includes('chicken')) {
        category = 'Meat & Poultry';
        storage = 'fridge';
        shelfLifeDays = 2;
      } else if (tags.includes('fish') || tags.includes('seafood')) {
        category = 'Seafood';
        storage = 'fridge';
        shelfLifeDays = 2;
      } else if (tags.includes('bread') || tags.includes('bakery')) {
        category = 'Bakery & Bread';
        storage = 'pantry';
        shelfLifeDays = 4;
      } else if (tags.includes('beverage') || tags.includes('juice') || tags.includes('drink')) {
        category = 'Beverages';
        storage = 'fridge';
        shelfLifeDays = 10;
      } else if (tags.includes('frozen')) {
        category = 'Deli & Prepared';
        storage = 'freezer';
        shelfLifeDays = 60;
      }

      res.json({
        code,
        name: name.trim(),
        quantity: data.product.quantity || '1',
        category,
        storage,
        shelfLifeDays,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Barcode lookup failed.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fridge Rescue server listening on http://localhost:${PORT}`);
  });
}

startServer();
