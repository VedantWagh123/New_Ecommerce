import axios from 'axios';
import jwt from 'jsonwebtoken';
import productModel from '../models/productModel.js';
import {
  normalizeCategories,
  searchProducts,
  fallbackSearchProducts,
  getProductDetails,
  compareProducts,
  compareSingleProductPriceTool,
  getFashionStylingOutfit,
  addToCartTool,
  addMultipleToCartTool,
  removeFromCartTool,
  getCartTool,
  toggleWishlistTool,
  addToWishlistTool,
  removeFromWishlistTool,
  getWishlistTool,
  compareWishlistProductsTool,
  getBestWishlistProductTool,
  getOrderStatusTool
} from '../services/aiTools.js';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const getGeminiConfig = (overrideModel = null) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const envModel = (process.env.GEMINI_MODEL || '').trim();
  const model = (overrideModel && /^gemini-/i.test(String(overrideModel)))
    ? String(overrideModel).trim()
    : (envModel || DEFAULT_GEMINI_MODEL);
  return { apiKey, model };
};

// Helper to call Google Gemini REST API with timeout & clean error handling
const callGemini = async ({ apiKey, model, payload, timeoutMs = Number(process.env.GEMINI_TIMEOUT) || 15000 }) => {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
  const sendRequest = async (bodyPayload) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(timeoutMs)
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const err = new Error(`Gemini API HTTP ${response.status}: ${errText || response.statusText}`);
      err.status = response.status;
      err.rawBody = errText;
      throw err;
    }

    return await response.json();
  };

  try {
    return await sendRequest(payload);
  } catch (err) {
    // Retry once without thinkingConfig if a custom model rejects thinking parameters
    if (err.status === 400 && payload?.generationConfig?.thinkingConfig && /thinking/i.test(err.rawBody || '')) {
      const cloned = structuredClone(payload);
      delete cloned.generationConfig.thinkingConfig;
      return await sendRequest(cloned);
    }
    throw err;
  }
};

// Build valid alternating user/model contents array for Gemini API
const buildGeminiContents = (conversationHistory = [], currentPrompt = '') => {
  const rawTurns = [];

  for (const msg of conversationHistory) {
    const text = (msg?.text || msg?.content || '').trim();
    if (!text) continue;

    const isUser = msg.sender === 'user' || msg.role === 'user';
    const role = isUser ? 'user' : 'model';
    rawTurns.push({ role, text });
  }

  const trimmedPrompt = currentPrompt.trim();
  const lastTurn = rawTurns[rawTurns.length - 1];
  if (!lastTurn || lastTurn.role !== 'user' || lastTurn.text !== trimmedPrompt) {
    rawTurns.push({ role: 'user', text: trimmedPrompt });
  }

  // Gemini requires conversation contents to start with a 'user' turn
  const firstUserIdx = rawTurns.findIndex(t => t.role === 'user');
  const slicedTurns = firstUserIdx >= 0 ? rawTurns.slice(firstUserIdx) : [{ role: 'user', text: trimmedPrompt }];

  // Merge consecutive same-role turns so roles strictly alternate
  const contents = [];
  for (const turn of slicedTurns) {
    const prev = contents[contents.length - 1];
    if (prev && prev.role === turn.role) {
      prev.parts[0].text += `\n${turn.text}`;
    } else {
      contents.push({
        role: turn.role,
        parts: [{ text: turn.text }]
      });
    }
  }

  return contents;
};

const extractGeminiOutput = (data) => {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const functionCalls = [];
  const textParts = [];

  for (const part of parts) {
    if (part.functionCall && part.functionCall.name) {
      functionCalls.push({
        name: part.functionCall.name,
        args: part.functionCall.args || {}
      });
    } else if (typeof part.text === 'string' && !part.thought) {
      textParts.push(part.text);
    }
  }

  return {
    functionCalls,
    text: textParts.join('').trim()
  };
};

// Helper to safely extract user ID from JWT token or request body
const getUserIdFromReq = (req) => {
  try {
    const authHeader = req.headers?.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      if (token && token !== 'null' && token !== 'undefined') {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        return decoded.id;
      }
    }
  } catch (e) {
    // Guest user
  }
  return req.body ? req.body.userId : null;
};

// Format comparison cards matching frontend AIFashionAssistant UI
const buildComparisonList = (products = []) => {
  if (!Array.isArray(products) || products.length === 0) return null;
  const minPrice = Math.min(...products.map(p => Number(p.price) || 0));

  return products.map((p, idx) => {
    const price = Number(p.price) || 0;
    const diff = price - minPrice;
    let priceNote = 'Best Value';
    if (idx === 0 && diff === 0) {
      priceNote = 'Lowest Price 🏷️';
    } else if (diff === 0) {
      priceNote = 'Lowest Price 🏷️';
    } else {
      priceNote = `₹${diff} HIGHER`;
    }

    return {
      id: p._id,
      name: p.name,
      image: Array.isArray(p.image) ? p.image[0] : p.image,
      price,
      discount: p.discount || 0,
      priceNote,
      category: normalizeCategories(p.category)[0] || 'Fashion',
      subCategory: p.subCategory,
      rating: p.averageRating ? `⭐ ${p.averageRating}` : 'N/A',
      material: p.material || p.fabric || 'Cotton Blend',
      fit: p.fit || 'Regular',
      bestseller: Boolean(p.bestseller),
      isTarget: idx === 0
    };
  });
};

const inferNonToolIntent = (prompt = '') => {
  const lower = prompt.toLowerCase();
  if (/^(hi|hello|hey|hii+|namaste|hola)\b|kya haal|kaise ho|how are you/i.test(lower)) {
    return /\b(hi|hello|hey|hii+|namaste|kya haal)\b/i.test(lower) ? 'GREETING' : 'CASUAL_CONVERSATION';
  }
  if (/return|refund|exchange|wapas/i.test(lower)) return 'POLICY_RETURN';
  if (/deliver|shipping|cod|cash on delivery|kitne din|kitne me/i.test(lower)) return 'POLICY_SHIPPING';
  return 'CASUAL_CONVERSATION';
};

// Native Gemini Function Declarations
const GEMINI_TOOLS = [
  {
    name: 'searchProducts',
    description: 'Search the live MongoDB store catalogue for products by criteria (keyword, category, color, fit, price, etc.). Put specific garment names like shirt, t-shirt, jeans, dress, hoodie, jacket, shoes into query rather than subCategory.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Garment/item keyword in English (e.g., "black shirt", "t-shirt", "jeans", "kurta")' },
        category: { type: 'STRING', enum: ['Men', 'Women', 'Kids'], description: 'Target gender/age category' },
        subCategory: { type: 'STRING', description: 'Broad store subCategory ONLY if applicable: Topwear, Bottomwear, Winterwear, Footwear, Accessories' },
        color: { type: 'STRING', description: 'Color in English (e.g., "black", "blue", "white")' },
        fit: { type: 'STRING', description: 'Fit preference (e.g., "Slim", "Oversized", "Regular")' },
        size: { type: 'STRING', description: 'Size filter (e.g., "S", "M", "L", "XL")' },
        occasion: { type: 'STRING', description: 'Occasion (e.g., "Casual", "Party", "College", "Formal")' },
        minPrice: { type: 'NUMBER', description: 'Minimum price in INR' },
        maxPrice: { type: 'NUMBER', description: 'Maximum price budget in INR' },
        bestseller: { type: 'BOOLEAN', description: 'True if user asks for bestsellers or trending products' }
      }
    }
  },
  {
    name: 'getProductDetails',
    description: 'Get full specifications, material, sizes, rating, and price of a specific product from recent products or by name/ID.',
    parameters: {
      type: 'OBJECT',
      properties: {
        productRef: { type: 'STRING', description: 'Product ID, name, or ordinal reference like "first", "2nd", "doosra"' }
      },
      required: ['productRef']
    }
  },
  {
    name: 'compareProducts',
    description: 'Compare prices, ratings, materials, and specs of products (e.g., "which one is better?", "compare first two", or "compare price for pink shirt").',
    parameters: {
      type: 'OBJECT',
      properties: {
        productRefs: {
          type: 'ARRAY',
          items: { type: 'STRING' },
          description: 'List of product names, IDs, or ordinals ("1", "2") to compare'
        },
        singleProductRef: {
          type: 'STRING',
          description: 'Single product name or reference when comparing one product against store alternatives'
        }
      }
    }
  },
  {
    name: 'getFashionStylingOutfit',
    description: 'Curate a complete head-to-toe 4-piece outfit (Topwear + Bottomwear + Footwear + Accessories) for an occasion, fit, and budget.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: { type: 'STRING', enum: ['Men', 'Women', 'Kids'], description: 'Gender category (default Men if unspecified)' },
        occasion: { type: 'STRING', description: 'Occasion (e.g., Casual, Party, College, Office)' },
        fitPreference: { type: 'STRING', description: 'Fit preference (e.g., oversized, slim, regular)' },
        ageGroup: { type: 'STRING', description: 'User age or style stage if mentioned (e.g., "22 years college student")' },
        maxBudget: { type: 'NUMBER', description: 'Maximum budget for the complete outfit in INR' }
      },
      required: ['category']
    }
  },
  {
    name: 'addToCart',
    description: 'Add a single product to the user shopping cart (supports ordinals like "first", "2nd", "doosra wala" or product names).',
    parameters: {
      type: 'OBJECT',
      properties: {
        productRef: { type: 'STRING', description: 'Product name, ID, or ordinal ("1", "2", "second")' },
        size: { type: 'STRING', description: 'Requested size (S, M, L, XL, XXL) if specified' }
      },
      required: ['productRef']
    }
  },
  {
    name: 'addMultipleToCart',
    description: 'Add all currently recommended outfit/products to the user shopping cart at once.',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  },
  {
    name: 'removeFromCart',
    description: 'Remove a product from the user shopping cart.',
    parameters: {
      type: 'OBJECT',
      properties: {
        productRef: { type: 'STRING', description: 'Product name, ID, or ordinal to remove' },
        size: { type: 'STRING', description: 'Optional size to remove' }
      },
      required: ['productRef']
    }
  },
  {
    name: 'getCart',
    description: 'View the user current shopping cart items and total price.',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  },
  {
    name: 'addToWishlist',
    description: 'Save a product to the user wishlist.',
    parameters: {
      type: 'OBJECT',
      properties: {
        productRef: { type: 'STRING', description: 'Product name, ID, or ordinal reference' }
      },
      required: ['productRef']
    }
  },
  {
    name: 'removeFromWishlist',
    description: 'Remove a product from the user wishlist.',
    parameters: {
      type: 'OBJECT',
      properties: {
        productRef: { type: 'STRING', description: 'Product name, ID, or ordinal reference' }
      },
      required: ['productRef']
    }
  },
  {
    name: 'toggleWishlist',
    description: 'Toggle a product in or out of the user wishlist.',
    parameters: {
      type: 'OBJECT',
      properties: {
        productRef: { type: 'STRING', description: 'Product name, ID, or ordinal reference' }
      },
      required: ['productRef']
    }
  },
  {
    name: 'getWishlist',
    description: 'View all products currently saved in the user wishlist.',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  },
  {
    name: 'compareWishlistProducts',
    description: 'Compare products saved in the user wishlist side by side.',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  },
  {
    name: 'getBestWishlistProduct',
    description: 'Find the top-rated / best product from the user wishlist.',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  },
  {
    name: 'getOrderStatus',
    description: 'Track the user recent orders and delivery status.',
    parameters: {
      type: 'OBJECT',
      properties: {
        orderId: { type: 'STRING', description: 'Optional specific order ID' }
      }
    }
  },
  {
    name: 'generateImageConcept',
    description: 'Generate an AI visual concept image for a clothing design. Use ONLY when the user explicitly asks to create, draw, or generate an image/photo/design.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: { type: 'STRING', description: 'Detailed description of the clothing item to generate visually' }
      },
      required: ['prompt']
    }
  }
];

/**
 * Advanced Agentic AI Chat Controller (Powered by Google Gemini API)
 * Uses Native Gemini Function Calling to dynamically resolve intents and query MongoDB.
 */
export const aiChat = async (req, res) => {
  try {
    const { prompt, conversationHistory = [], recentProducts = [], overrideModel = null } = req.body;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: 'Prompt is required' });
    }

    const { apiKey, model } = getGeminiConfig(overrideModel);
    if (!apiKey) {
      return res.json({
        success: true,
        intent: 'FALLBACK',
        reply: 'Gemini API key is not configured yet. Please add GEMINI_API_KEY in backend/.env to enable AI Stylist.',
        recommendedProducts: []
      });
    }

    const userId = getUserIdFromReq(req);

    // Build compact context of currently visible products for ordinal & follow-up awareness
    const recentSummary = Array.isArray(recentProducts) && recentProducts.length > 0
      ? `\nCURRENTLY SHOWN PRODUCTS (for ordinal refs like "first/pehla", "second/doosra", "this outfit", or follow-up filters):\n${recentProducts.slice(0, 6).map((p, idx) => `${idx + 1}. ${p.name} | ₹${p.price} | Category: ${p.category} | SubCategory: ${p.subCategory} | ID: ${p._id}`).join('\n')}`
      : '';

    const systemContent = `You are Veloura's AI Fashion Stylist & Shopping Assistant — fast, smart, polite, and fluent in both English and Hinglish (plus tolerant of typos).
You are connected to Veloura's live MongoDB store catalogue, cart, wishlist, and order system via tools.

STORE POLICIES (for general questions without needing tools):
- Returns: 7-day return policy available on eligible products.
- Delivery: Standard shipping takes 3–5 business days across India.
- Payments: Cash on Delivery (COD), Stripe, and Razorpay supported.

RULES:
1. For pure greetings ("hi", "hello") or store policy questions WITHOUT any product request, answer naturally and concisely in the user's language WITHOUT calling tools.
2. ALWAYS call \`searchProducts\` immediately for ANY shopping, browse, suggestion, or garment query — including broad discovery queries like "suggest something for women", "show me women items", "mere ko shirt dekha", or "i want pent". Never respond with a plain-text refusal or vague clarifying question when matching store products can be shown right away.
3. NEVER invent or hallucinate product names, prices, stock, or order statuses.
4. Translate Hinglish words and common spelling typos when calling tools (e.g., "pent"/"patloon" -> query "pants", "kaala" -> color "black", "laal" -> "red", "safed" -> "white", "neela" -> "blue", "ladki"/"ladies" -> category "Women", "ladka" -> category "Men").
5. For \`searchProducts\`, leave \`query\` empty when the user just asks to browse a gender category (e.g. "suggest something for women" -> category: "Women"). Put specific garment names ("shirt", "t-shirt", "pants", "jeans", "kurta", "shoes") in \`query\` — do NOT put them in \`subCategory\`. Only use \`subCategory\` for broad sections ("Topwear", "Bottomwear", "Winterwear", "Footwear", "Accessories", "Ethnic Wear", "Jewellery", "Sportswear").
6. If the user refines a previous search (e.g., "under 1500" or "red ones"), combine the new constraint with the previous item context from conversation history or currently shown products.
7. Only call \`generateImageConcept\` if the user explicitly asks to create, generate, or draw an image.${recentSummary}`;

    const smartParsed = extractSmartFilters(prompt);
    const hasShoppingIntent = Boolean(
      smartParsed.category ||
      smartParsed.query ||
      smartParsed.color ||
      smartParsed.maxPrice ||
      smartParsed.minPrice ||
      smartParsed.subCategory ||
      smartParsed.wantsOutfit
    );

    const buildSmartFollowups = (parsedArgs = {}) => {
      const cat = parsedArgs.category || smartParsed.category;
      if (cat === 'Women') {
        return ['Women ethnic wear under ₹2500', 'Women jeans & tops', 'Complete women outfit'];
      }
      if (cat === 'Men') {
        return ['Men pants & trousers', 'Men shirts & tees', 'Men sneakers & footwear'];
      }
      if (/shirt|t-shirt/i.test(parsedArgs.query || smartParsed.query || '')) {
        return ['Show matching pants', 'Casual men outfit under ₹2500', 'Women kurtis & tops'];
      }
      if (/pant|trouser|jeans/i.test(parsedArgs.query || smartParsed.query || '')) {
        return ['Show matching shirts', 'Men footwear & sneakers', 'Women bottomwear'];
      }
      return ['Suggest something for women', 'Show all shirts', 'I want pants under ₹1500'];
    };

    const runSmartDeterministicSearch = async () => {
      if (smartParsed.wantsOutfit) {
        const outfitRes = await getFashionStylingOutfit(
          smartParsed.category || 'Men',
          smartParsed.occasion || 'Casual',
          '',
          '',
          smartParsed.maxPrice || 5000
        );
        if (outfitRes.success) {
          return {
            intent: 'OUTFIT_RECOMMENDATION',
            isOutfit: true,
            products: outfitRes.items,
            reply: `${outfitRes.explanation} ${outfitRes.stylingAdvice}`,
            suggestedPrompts: buildSmartFollowups(smartParsed)
          };
        }
      }

      const searchArgs = {
        query: smartParsed.query || '',
        category: smartParsed.category || '',
        subCategory: smartParsed.subCategory || '',
        color: smartParsed.color || '',
        maxPrice: smartParsed.maxPrice ?? null,
        minPrice: smartParsed.minPrice ?? null,
        occasion: smartParsed.occasion || '',
        limit: 12
      };

      let matches = await searchProducts(searchArgs);
      let explanation = '';

      if (matches.length === 0) {
        const fallback = await fallbackSearchProducts(searchArgs);
        matches = fallback.products || [];
        explanation = fallback.explanation || '';
      }

      if (matches.length > 0) {
        const labelParts = [searchArgs.color, searchArgs.category, searchArgs.query || (searchArgs.category ? 'collection' : 'picks')].filter(Boolean);
        const label = labelParts.join(' ');
        return {
          intent: 'PRODUCT_SEARCH',
          isOutfit: false,
          products: matches.slice(0, 12),
          reply: explanation || `Here ${matches.length === 1 ? 'is 1 matching item' : `are ${matches.length} matching options`} for **${label}** from our live store catalog:`,
          suggestedPrompts: buildSmartFollowups(searchArgs)
        };
      }

      return null;
    };

    const contents = buildGeminiContents(conversationHistory, prompt);

    const generationConfig = {
      temperature: 0.25,
      maxOutputTokens: 512
    };
    if (/gemini-3/i.test(model)) {
      generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
    } else if (/gemini-2\.5/i.test(model)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    let geminiData = null;
    try {
      geminiData = await callGemini({
        apiKey,
        model,
        payload: {
          systemInstruction: { parts: [{ text: systemContent }] },
          contents,
          tools: [{ functionDeclarations: GEMINI_TOOLS }],
          toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
          generationConfig
        },
        timeoutMs: Number(process.env.GEMINI_TIMEOUT) || 12000
      });
    } catch (llmErr) {
      console.warn('Gemini API Error (activating smart NLU backup):', llmErr.message);
      if (hasShoppingIntent) {
        const backup = await runSmartDeterministicSearch();
        if (backup) {
          return res.json({
            success: true,
            intent: backup.intent,
            reply: backup.reply,
            recommendedProducts: backup.products,
            isOutfit: backup.isOutfit,
            suggestedPrompts: backup.suggestedPrompts
          });
        }
      }
      return res.json({
        success: true,
        intent: 'FALLBACK',
        reply: 'Let me help you browse our store — try asking for Women collection, Men shirts, Pants/Jeans, Sneakers, or an Outfit under your budget!',
        recommendedProducts: [],
        suggestedPrompts: ['Suggest something for women', 'Show all shirts', 'I want pants']
      });
    }

    const { functionCalls, text: responseText } = extractGeminiOutput(geminiData);

    let intent = 'CASUAL_CONVERSATION';
    let toolResultText = null;
    let finalProducts = [];
    let isOutfit = false;
    let actionData = null;
    let action = null;
    let isAiGeneratedConcept = false;
    let conceptData = null;
    let comparisonList = null;

    if (functionCalls.length > 0) {
      const toolCall = functionCalls[0];
      const functionName = toolCall.name;
      const args = { ...(toolCall.args || {}) };

      try {
        console.log(`🤖 Gemini executing tool: ${functionName}`, args);

        if (functionName === 'searchProducts') {
          intent = 'PRODUCT_SEARCH';
          // Preserve strict user category if user explicitly wrote women/men/kids and model omitted it
          if (!args.category && !args.gender && smartParsed.category) {
            args.category = smartParsed.category;
          }
          // Expand ambiguous or empty garment query only when Gemini omitted both query and subCategory
          if (!args.query && !args.subCategory && smartParsed.query) {
            args.query = smartParsed.query;
          }
          if (!args.maxPrice && smartParsed.maxPrice) {
            args.maxPrice = smartParsed.maxPrice;
          }
          args.limit = 12;

          let matches = await searchProducts(args);
          if (matches.length === 0) {
            const fallback = await fallbackSearchProducts(args);
            matches = fallback.products;
            toolResultText = fallback.explanation;
          } else {
            toolResultText = `Found ${matches.length} matching items in the catalogue.`;
          }
          finalProducts = matches;

        } else if (functionName === 'getProductDetails') {
          intent = 'PRODUCT_DETAILS';
          let contextPool = recentProducts;
          if ((!contextPool || contextPool.length === 0) && args.productRef) {
            contextPool = await searchProducts({ query: args.productRef, limit: 3 });
          }
          const detailsResult = await getProductDetails(args.productRef, contextPool);
          if (detailsResult.success) {
            finalProducts = [detailsResult.product];
            toolResultText = `Name: ${detailsResult.details.name}, Price: ₹${detailsResult.details.price}, Material: ${detailsResult.details.material}, Fit: ${detailsResult.details.fit}, Sizes: ${detailsResult.details.sizes.join(', ') || 'Standard'}, Rating: ${detailsResult.details.rating}.`;
          } else {
            toolResultText = detailsResult.message;
          }

        } else if (functionName === 'compareProducts') {
          intent = 'PRODUCT_COMPARISON';
          const refs = Array.isArray(args.productRefs) ? args.productRefs : [];
          const singleRef = args.singleProductRef || (refs.length === 1 ? refs[0] : null);

          if (singleRef && (!recentProducts || recentProducts.length < 2)) {
            let contextPool = recentProducts;
            if (!contextPool || contextPool.length === 0) {
              contextPool = await searchProducts({ query: singleRef, limit: 2 });
            }
            const singleComp = await compareSingleProductPriceTool(singleRef, contextPool);
            if (singleComp.success) {
              finalProducts = singleComp.products;
              comparisonList = singleComp.comparisonList;
              toolResultText = singleComp.message;
            } else {
              toolResultText = singleComp.message;
            }
          } else {
            const compRes = await compareProducts(refs, recentProducts);
            if (compRes.success) {
              finalProducts = compRes.products;
              comparisonList = buildComparisonList(compRes.products);
              const sortedByPrice = [...compRes.products].sort((a, b) => a.price - b.price);
              const bestRated = [...compRes.products].sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0))[0];
              toolResultText = `Comparing ${compRes.products.map(p => `${p.name} (₹${p.price})`).join(' vs ')}. Best value: **${sortedByPrice[0].name}** at ₹${sortedByPrice[0].price}${bestRated?.averageRating ? `; top rated: **${bestRated.name}** (⭐ ${bestRated.averageRating}/5)` : ''}.`;
            } else {
              toolResultText = compRes.message;
            }
          }

        } else if (functionName === 'getFashionStylingOutfit') {
          intent = 'OUTFIT_RECOMMENDATION';
          const outfitRes = await getFashionStylingOutfit(
            args.category || 'Men',
            args.occasion || 'Casual',
            args.fitPreference || '',
            args.ageGroup || '',
            args.maxBudget || 5000
          );
          if (outfitRes.success) {
            finalProducts = outfitRes.items;
            isOutfit = true;
            toolResultText = `${outfitRes.explanation} ${outfitRes.stylingAdvice}`;
          } else {
            toolResultText = outfitRes.message;
          }

        } else if (functionName === 'addToCart') {
          intent = 'ADD_TO_CART';
          const cartRes = await addToCartTool(userId, args.productRef, args.size, 1, recentProducts);
          actionData = cartRes;
          if (cartRes.success) {
            action = 'ADD_TO_CART_SUCCESS';
            finalProducts = recentProducts.length > 0 ? recentProducts.slice(0, 1) : [];
          }
          toolResultText = cartRes.message;

        } else if (functionName === 'addMultipleToCart') {
          intent = 'ADD_MULTIPLE_TO_CART';
          const cartRes = await addMultipleToCartTool(userId, [], recentProducts);
          actionData = cartRes;
          if (cartRes.success) {
            action = 'ADD_TO_CART_SUCCESS';
            finalProducts = (cartRes.addedProducts && cartRes.addedProducts.length > 0) ? cartRes.addedProducts : recentProducts;
          }
          toolResultText = cartRes.message;

        } else if (functionName === 'removeFromCart') {
          intent = 'REMOVE_FROM_CART';
          const cartRes = await removeFromCartTool(userId, args.productRef, args.size, recentProducts);
          actionData = cartRes;
          toolResultText = cartRes.message;

        } else if (functionName === 'getCart') {
          intent = 'VIEW_CART';
          const cartRes = await getCartTool(userId);
          finalProducts = (cartRes.items || []).map(i => i.product);
          toolResultText = cartRes.message;

        } else if (functionName === 'addToWishlist') {
          intent = 'WISHLIST_ADD';
          const wishRes = await addToWishlistTool(userId, args.productRef, recentProducts);
          actionData = wishRes;
          if (wishRes.product) finalProducts = [wishRes.product];
          toolResultText = wishRes.message;

        } else if (functionName === 'removeFromWishlist') {
          intent = 'WISHLIST_REMOVE';
          const wishRes = await removeFromWishlistTool(userId, args.productRef, recentProducts);
          actionData = wishRes;
          toolResultText = wishRes.message;

        } else if (functionName === 'toggleWishlist') {
          intent = 'WISHLIST_ADD';
          const wishRes = await toggleWishlistTool(userId, args.productRef, recentProducts);
          actionData = wishRes;
          if (wishRes.product) finalProducts = [wishRes.product];
          toolResultText = wishRes.message;

        } else if (functionName === 'getWishlist') {
          intent = 'WISHLIST_VIEW';
          const wishRes = await getWishlistTool(userId);
          finalProducts = wishRes.items || [];
          toolResultText = wishRes.message;

        } else if (functionName === 'compareWishlistProducts') {
          intent = 'WISHLIST_COMPARE';
          const wishRes = await compareWishlistProductsTool(userId);
          if (wishRes.success) {
            finalProducts = wishRes.products || [];
            comparisonList = buildComparisonList(finalProducts);
          }
          toolResultText = wishRes.message;

        } else if (functionName === 'getBestWishlistProduct') {
          intent = 'WISHLIST_BEST';
          const wishRes = await getBestWishlistProductTool(userId);
          finalProducts = wishRes.products || [];
          toolResultText = wishRes.message;

        } else if (functionName === 'getOrderStatus') {
          intent = 'ORDER_STATUS';
          const orderRes = await getOrderStatusTool(userId, args.orderId || null);
          toolResultText = orderRes.message;

        } else if (functionName === 'generateImageConcept') {
          intent = 'IMAGE_GENERATION';
          isAiGeneratedConcept = true;
          const cleanPrompt = String(args.prompt || prompt).replace(/[^\w\s-]/gi, '').trim();
          const seed = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
          const encodedPrompt = encodeURIComponent(`fashion photoshoot full product view ${cleanPrompt} studio lighting hyperrealistic 8k`);
          const generatedImageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=800&height=800&seed=${seed}&nologo=true`;

          conceptData = {
            title: `AI Visual Concept: ${cleanPrompt}`,
            imageUrl: generatedImageUrl,
            fashionStyle: 'Generated AI Concept',
            note: 'AI Generated Concept • Not Store Inventory'
          };
          toolResultText = `Here is your AI visual concept design for "${cleanPrompt}". Note: this is an AI concept preview, not live store inventory.`;
        } else {
          toolResultText = 'Tool not recognized or implemented.';
        }
      } catch (err) {
        console.error('Error executing agent tool:', err);
        toolResultText = `Error executing tool: ${err.message}`;
      }

      // Single-round fast response formatting without an extra LLM round-trip
      let finalChatText = '';
      if (functionName === 'searchProducts') {
        if (finalProducts.length > 0) {
          const subject = args.category
            ? `${args.category}${args.query ? ' ' + args.query : (args.subCategory ? ' ' + args.subCategory : ' collection')}`
            : (args.query || args.subCategory || args.color || 'you');
          finalChatText = toolResultText && (toolResultText.includes("couldn't find") || toolResultText.includes("Here are"))
            ? toolResultText
            : `I found ${finalProducts.length} matching option${finalProducts.length > 1 ? 's' : ''} for "${subject}"! Browse them below.`;
        } else {
          finalChatText = `I couldn't find any matching items in our current catalogue. Want to try another color, category, or budget?`;
        }
      } else if (functionName === 'getFashionStylingOutfit') {
        finalChatText = finalProducts.length > 0
          ? `${toolResultText} How do you like this look?`
          : toolResultText;
      } else if (functionName === 'addToCart' || functionName === 'addMultipleToCart') {
        finalChatText = action === 'ADD_TO_CART_SUCCESS'
          ? `${toolResultText} Ready to checkout, or want to keep browsing?`
          : toolResultText;
      } else if (functionName === 'getProductDetails') {
        finalChatText = toolResultText.startsWith('Name:')
          ? `Here are the product details! ${toolResultText}`
          : toolResultText;
      } else {
        finalChatText = toolResultText || responseText || "Here's what I found for you!";
      }

      return res.json({
        success: true,
        intent,
        reply: finalChatText,
        recommendedProducts: finalProducts.slice(0, 12),
        suggestedPrompts: functionName === 'searchProducts' ? buildSmartFollowups(args) : [],
        isOutfit,
        isAiGeneratedConcept,
        conceptData,
        comparisonList,
        actionData,
        action
      });
    }

    // Safety net: if user clearly asked for products/categories (e.g. "suggest something for women") and Gemini answered only in text, resolve products cleanly
    if (hasShoppingIntent) {
      const smartRes = await runSmartDeterministicSearch();
      if (smartRes && smartRes.products.length > 0) {
        return res.json({
          success: true,
          intent: smartRes.intent,
          reply: smartRes.reply,
          recommendedProducts: smartRes.products,
          isOutfit: smartRes.isOutfit,
          suggestedPrompts: smartRes.suggestedPrompts
        });
      }
    }

    // Pure greeting / conversational / store policy reply
    return res.json({
      success: true,
      intent: inferNonToolIntent(prompt),
      reply: responseText || "How can I help you style or shop today?",
      recommendedProducts: []
    });
  } catch (error) {
    console.error('aiChat Agent Loop Error:', error);
    res.json({
      success: false,
      message: "I'm unable to check the store catalogue right now. Please try again in a moment."
    });
  }
};

/**
 * Vector-Based Visual Search Controller (with Gemini Vision Multimodal Fallback)
 */
export const visualSearch = async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) {
      return res.status(400).json({ success: false, message: 'Image data is required' });
    }

    const base64Data = image;
    const embeddingServiceUrl = process.env.EMBEDDING_SERVICE_URL || 'http://127.0.0.1:8000';

    try {
      // Call Python Vector Search Service when active
      const searchRes = await axios.post(`${embeddingServiceUrl}/search`, {
        image_base64: base64Data,
        limit: 8
      }, { timeout: 6000 });

      if (searchRes.data && searchRes.data.success) {
        const results = searchRes.data.results;

        if (results.length === 0) {
          return res.json({
            success: true,
            isFashionItem: true,
            description: "No similar items found in the catalogue.",
            detectedSpecs: { category: null, subCategory: null, itemType: null, color: null },
            totalMatches: 0,
            products: []
          });
        }

        const threshold = parseFloat(process.env.VISUAL_SEARCH_THRESHOLD) || 0.70;
        const validResults = results.filter(r => r.score >= threshold);

        if (validResults.length === 0) {
          return res.json({
            success: true,
            isFashionItem: true,
            description: "No visually similar products found.",
            detectedSpecs: { category: null, subCategory: null, itemType: null, color: null },
            totalMatches: 0,
            products: []
          });
        }

        const productIds = validResults.map(r => r.product_id);
        const products = await productModel.find({ _id: { $in: productIds } }).lean();

        const sortedProducts = productIds.map(id => {
          const product = products.find(p => p._id.toString() === id);
          if (product) {
            const match = validResults.find(r => r.product_id === id);
            product.similarityScore = match ? match.score : 0;
            return product;
          }
          return null;
        }).filter(Boolean);

        return res.json({
          success: true,
          isFashionItem: true,
          description: `Found ${sortedProducts.length} visually similar items.`,
          detectedSpecs: { category: null, subCategory: null, itemType: null, color: null },
          totalMatches: sortedProducts.length,
          products: sortedProducts
        });
      }
    } catch (err) {
      if (err.response && err.response.status === 400) {
        return res.json({
          success: true,
          isFashionItem: false,
          description: err.response.data?.detail || "Uploaded image is not suitable for visual search.",
          detectedSpecs: { category: null, subCategory: null, itemType: null, color: null },
          totalMatches: 0,
          products: []
        });
      }

      // Gemini Multimodal Vision fallback when local Python vector server is offline
      const { apiKey, model } = getGeminiConfig();
      if (apiKey) {
        try {
          const matchMime = String(base64Data).match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
          const mimeType = matchMime ? matchMime[1] : 'image/jpeg';
          const cleanB64 = matchMime ? matchMime[2] : String(base64Data).replace(/^data:image\/\w+;base64,/, '');

          const visionPrompt = `Analyze this fashion product photo for an e-commerce search. Return ONLY raw JSON:
{"isFashionItem": boolean, "category": "Men"|"Women"|"Kids"|"", "subCategory": "Topwear"|"Bottomwear"|"Winterwear"|"Footwear"|"Accessories"|"Ethnic Wear"|"Jewellery"|"Sportswear"|"", "itemType": "shirt|t-shirt|pants|jeans|kurti|shoes|sunglasses|necklace|ring|sweatshirt|shrug", "color": "black|white|blue|red|green|pink|beige|grey|golden", "description": "short 1-sentence description"}`;

          const generationConfig = {
            temperature: 0.1,
            maxOutputTokens: 220,
            responseMimeType: 'application/json'
          };
          if (/gemini-3/i.test(model)) generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
          else if (/gemini-2\.5/i.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };

          const visionRes = await callGemini({
            apiKey,
            model,
            payload: {
              contents: [{
                role: 'user',
                parts: [
                  { text: visionPrompt },
                  { inlineData: { mimeType, data: cleanB64 } }
                ]
              }],
              generationConfig
            },
            timeoutMs: 12000
          });

          const { text } = extractGeminiOutput(visionRes);
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          const specs = JSON.parse(jsonMatch ? jsonMatch[0] : text);

          if (specs && specs.isFashionItem === false) {
            return res.json({
              success: true,
              isFashionItem: false,
              description: specs.description || 'The uploaded photo does not appear to be a fashion item.',
              detectedSpecs: specs,
              totalMatches: 0,
              products: []
            });
          }

          let products = await searchProducts({
            query: specs.itemType || '',
            category: specs.category || '',
            subCategory: specs.subCategory || '',
            color: specs.color || '',
            limit: 8
          });

          if (products.length === 0) {
            products = await searchProducts({
              query: specs.itemType || '',
              subCategory: specs.subCategory || '',
              limit: 8
            });
          }

          return res.json({
            success: true,
            isFashionItem: true,
            description: specs.description || `Found ${products.length} visually matching products.`,
            detectedSpecs: {
              category: specs.category || null,
              subCategory: specs.subCategory || null,
              itemType: specs.itemType || null,
              color: specs.color || null
            },
            totalMatches: products.length,
            products
          });
        } catch (visionErr) {
          console.warn('Gemini Visual Search fallback error:', visionErr.message);
        }
      }

      console.error('Visual Search Error:', err.message);
      return res.json({
        success: false,
        message: "Visual search service is temporarily unavailable or returned an error."
      });
    }
  } catch (error) {
    console.error('Visual Search Error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Visual Search Error'
    });
  }
};

// In-memory cache for NLU Search to optimize repetitive queries
const nluCache = new Map();

// Smart Natural Language Parser for English + Hinglish + Typos (powers instant offline/backup understanding)
const extractSmartFilters = (cleanQuery = '') => {
  const filters = {};
  const q = String(cleanQuery || '').trim();
  const lower = q.toLowerCase();

  // Price parsing
  const priceMatch = lower.match(/(?:under|below|less than|within|max|budget|tak|ke andar|se kam)\s*(?:rs\.?|rupees|₹|\$)?\s*(\d+)/i)
    || lower.match(/(\d+)\s*(?:rs\.?|rupees|₹)?\s*(?:ke\s*(?:under|andar)|tak|below|under|or less)/i);
  if (priceMatch) {
    filters.maxPrice = Number(priceMatch[1]);
  }
  const minPriceMatch = lower.match(/(?:above|over|min|minimum|se\s*(?:zyada|jyada|upar))\s*(?:rs\.?|rupees|₹)?\s*(\d+)/i);
  if (minPriceMatch) {
    filters.minPrice = Number(minPriceMatch[1]);
  }

  // Gender / Category parsing (Check Women BEFORE Men so "women" doesn't collide)
  if (/\b(women|woman|womens|ladies|lady|female|girls?|ladki|mahila|stree|her|she|kurti|kurtis|anarkali|palazzo|sports bra|brides?|bridal)\b/i.test(lower)) {
    filters.category = 'Women';
  } else if (/\b(kids?|child|children|bacha|baccha|baby|teddy)\b/i.test(lower)) {
    filters.category = 'Kids';
  } else if (/\b(men|man|mens|male|boys?|ladka|gents?|him|he|menswear)\b/i.test(lower)) {
    filters.category = 'Men';
  }

  // Hinglish + English color normalization
  const colorAliases = [
    ['kaala', 'black'], ['kala', 'black'], ['black', 'black'],
    ['safed', 'white'], ['white', 'white'],
    ['neela', 'blue'], ['nila', 'blue'], ['navy', 'navy'], ['ice blue', 'blue'], ['blue', 'blue'],
    ['laal', 'red'], ['lal', 'red'], ['red', 'red'], ['maroon', 'maroon'],
    ['hara', 'green'], ['green', 'green'], ['olive', 'green'],
    ['peela', 'yellow'], ['pila', 'yellow'], ['yellow', 'yellow'],
    ['gulabi', 'pink'], ['gulaabi', 'pink'], ['pink', 'pink'], ['peach', 'pink'],
    ['bhoora', 'brown'], ['brown', 'brown'], ['beige', 'beige'], ['skin', 'skin'],
    ['purple', 'purple'], ['violet', 'purple'], ['grey', 'grey'], ['gray', 'grey'],
    ['orange', 'orange'], ['golden', 'golden'], ['gold', 'golden'], ['silver', 'silver']
  ];
  for (const [alias, canonical] of colorAliases) {
    if (new RegExp(`\\b${alias}\\b`, 'i').test(lower)) {
      filters.color = canonical;
      break;
    }
  }

  // Occasion parsing
  if (/\b(party|festive|wedding|shaadi|bridal|diwali)\b/i.test(lower)) filters.occasion = 'Party';
  else if (/\b(college|casual|daily|everyday)\b/i.test(lower)) filters.occasion = 'Casual';
  else if (/\b(office|formal|work)\b/i.test(lower)) filters.occasion = 'Formal';

  // Outfit detection
  if (/\b(outfit|outfits|combo|full look|complete look|poora look|pura look|head to toe)\b/i.test(lower)) {
    filters.wantsOutfit = true;
  }

  // Garment / item keyword parsing with typos & Hindi equivalents
  const garmentPatterns = [
    [/\b(t-?shirts?|tishrt|tees?|polo)\b/i, 't-shirt'],
    [/\b(shirts?|shrt|shrit|kameez)\b/i, 'shirt'],
    [/\b(pents?|pants?|trousers?|patloon|chinos?|slacks?|lowers?|bottoms?|bottomwear|pajamas?|pyjamas?)\b/i, 'pants'],
    [/\b(jeans?|jens|denim)\b/i, 'jeans'],
    [/\b(cargos?)\b/i, 'cargo'],
    [/\b(shorts?|knicker)\b/i, 'shorts'],
    [/\b(kurtis?|kurtas?|kurthi|anarkali|palazzo|dupatta|ethnic|traditional)\b/i, 'kurta'],
    [/\b(shoes?|sneakers?|sniker|trainers?|footwear|joota|joote|juta|boots?|kicks)\b/i, 'shoes'],
    [/\b(sunglasses?|shades|goggles|glasses)\b/i, 'sunglasses'],
    [/\b(jewellery|jewelry|necklaces?|neckpieces?|earrings?|rings?|bracelets?|kundan|pearls?)\b/i, 'jewellery'],
    [/\b(sweatshirts?|hoodies?|huddie|jackets?|jaket|shrugs?|sweaters?|winterwear)\b/i, 'sweatshirt'],
    [/\b(skirts?|crop top|dresses?|dress|frock)\b/i, 'skirt'],
    [/\b(sports bra|sportswear|gym|running|activewear)\b/i, 'sports']
  ];
  for (const [pattern, normalizedQuery] of garmentPatterns) {
    if (pattern.test(lower)) {
      filters.query = normalizedQuery;
      break;
    }
  }

  return filters;
};

const extractFiltersViaRegex = extractSmartFilters;

/**
 * Natural Language Search Endpoint (Powered by Google Gemini API)
 * Extracts structured filters from English/Hinglish queries and queries MongoDB.
 */
export const nluSearch = async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ success: false, message: 'Query is required' });
    }

    const cleanQuery = query.trim();

    if (nluCache.has(cleanQuery)) {
      console.log(`🧠 NLU Cache hit for: "${cleanQuery}"`);
      return res.json({ success: true, products: nluCache.get(cleanQuery), cached: true });
    }

    const { apiKey, model } = getGeminiConfig();
    let extractedFilters = null;
    let usedGemini = false;

    if (apiKey) {
      try {
        const systemPrompt = `You are a fast shopping search intent parser for Veloura Fashion Store.
Extract structured filters from the user's English or Hinglish search query and return ONLY a raw JSON object.
Allowed keys (omit any key not present or implied):
- query: core garment/item keyword in English (e.g., "shirt", "t-shirt", "jeans", "dress", "hoodie", "jacket", "shoes", "watch"). Fix typos and translate Hinglish garment/color words (e.g., "kaala" -> color "black", "laal" -> color "red", "safed" -> color "white", "neela" -> color "blue"). Omit "query" if user only said generic words like "outfit" or "clothes".
- category: strictly "Men", "Women", or "Kids"
- subCategory: ONLY "Topwear", "Bottomwear", "Winterwear", "Footwear", or "Accessories" (do NOT put "shirt" or "jeans" here)
- color: English color name
- fit: e.g., "oversized", "slim", "regular"
- material: e.g., "cotton", "denim", "linen"
- occasion: e.g., "casual", "party", "college", "formal"
- brand: string
- minPrice: number
- maxPrice: number

Example: "blue casual outfit under 2000 for college" -> {"color":"blue","occasion":"casual","maxPrice":2000}
Example: "kaala t shirt 1500 ke under men" -> {"query":"t-shirt","color":"black","maxPrice":1500,"category":"Men"}`;

        const generationConfig = {
          temperature: 0.1,
          maxOutputTokens: 200,
          responseMimeType: 'application/json'
        };
        if (/gemini-3/i.test(model)) {
          generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
        } else if (/gemini-2\.5/i.test(model)) {
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        const geminiRes = await callGemini({
          apiKey,
          model,
          payload: {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: cleanQuery }] }],
            generationConfig
          },
          timeoutMs: 8000
        });

        const { text } = extractGeminiOutput(geminiRes);
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        extractedFilters = JSON.parse(jsonMatch ? jsonMatch[0] : text);
        usedGemini = true;
        console.log(`✅ Gemini Extracted NLU Filters:`, extractedFilters);
      } catch (error) {
        console.warn(`⚠️ Gemini NLU failed/timed out, using regex fallback: ${error.message}`);
        extractedFilters = extractFiltersViaRegex(cleanQuery);
      }
    } else {
      extractedFilters = extractFiltersViaRegex(cleanQuery);
    }

    let products = [];
    if (extractedFilters && Object.keys(extractedFilters).length > 0) {
      products = await searchProducts({ ...extractedFilters, limit: 10 });
      if (products.length === 0 && extractedFilters.query) {
        products = await searchProducts({ ...extractedFilters, query: '', limit: 10 });
      }
      if (products.length === 0) {
        products = await searchProducts({ query: cleanQuery, limit: 10 });
      }
    } else {
      products = await searchProducts({ query: cleanQuery, limit: 10 });
    }

    if (usedGemini && products.length > 0) {
      nluCache.set(cleanQuery, products);
      if (nluCache.size > 100) {
        const firstKey = nluCache.keys().next().value;
        nluCache.delete(firstKey);
      }
    }

    return res.json({
      success: true,
      products
    });
  } catch (error) {
    console.error('NLU Search Error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'NLU Search Error'
    });
  }
};
