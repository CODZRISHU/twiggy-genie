import { z } from "zod";
import {
  ALLERGENS,
  CITIES,
  CONFIRMATION_STATUSES,
  DIETS,
  ORDER_STATUSES,
  VEG_TYPES,
} from "./constants.js";

export const DietSchema = z.enum(DIETS);
export const VegTypeSchema = z.enum(VEG_TYPES);
export const AllergenSchema = z.string().trim().toLowerCase().min(1).max(40);
export const KnownAllergenSchema = z.enum(ALLERGENS);
export const OrderStatusSchema = z.enum(ORDER_STATUSES);
export const ConfirmationStatusSchema = z.enum(CONFIRMATION_STATUSES);

// --------------------------------------------------
// Auth & User Profile Schemas
// --------------------------------------------------
export const SignupSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  city: z.string().trim().min(2).max(60).default("Bengaluru"),
  deliveryAddress: z.string().trim().max(300).optional(),
  diet: DietSchema.default("veg"),
  allergens: z.array(AllergenSchema).max(20).default([]),
  budget: z.number().finite().positive().max(50000).default(500),
});

export const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
});

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  deliveryAddress: z.string().trim().min(3).max(300).optional().nullable(),
  lat: z.number().finite().min(-90).max(90).optional().nullable(),
  lng: z.number().finite().min(-180).max(180).optional().nullable(),
  diet: DietSchema.optional(),
  allergens: z.array(AllergenSchema).max(20).optional(),
  budget: z.number().finite().positive().max(50000).optional(),
});

/** Mandatory competition evaluation endpoint: POST /api/eval/token */
export const EvalTokenRequestSchema = z.object({
  diet: DietSchema,
  allergens: z.array(AllergenSchema).max(20).default([]),
  city: z.string().trim().min(2).max(60).default("Pune"),
  budget: z.number().finite().positive().max(50000).default(500),
});

export const EvalTokenResponseSchema = z.object({
  token: z.string().min(10),
});

export const UserProfileDTOSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  city: z.string(),
  deliveryAddress: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  diet: DietSchema,
  allergens: z.array(z.string()),
  budget: z.number(),
  isEvalUser: z.boolean(),
  createdAt: z.string(),
});
export type UserProfileDTO = z.infer<typeof UserProfileDTOSchema>;

// --------------------------------------------------
// Restaurant & Menu Schemas
// --------------------------------------------------
export const RestaurantSearchQuerySchema = z.object({
  query: z.string().trim().max(120).optional(),
  city: z.string().trim().max(60).optional(),
  cuisine: z.string().trim().max(60).optional(),
  minRating: z.coerce.number().finite().min(0).max(5).optional(),
  maxPriceBand: z.coerce.number().int().min(1).max(4).optional(),
  maxPrice: z.coerce.number().finite().positive().max(10000).optional(),
  maxEtaMinutes: z.coerce.number().finite().positive().max(180).optional(),
  diet: DietSchema.optional(),
  excludeAllergens: z.union([z.string(), z.array(z.string())]).optional(),
  openOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => v === true || v === "true")
    .optional(),
  limit: z.coerce.number().int().min(1).max(150).default(20),
});

export const EtaInfoSchema = z.object({
  prepMinutes: z.number(),
  travelMinutes: z.number(),
  totalMinutes: z.number(),
  distanceKm: z.number().nullable(),
  etaSource: z.enum(["exact_coordinates", "city_center_fallback", "default_fallback"]),
  note: z.string(),
});
export type EtaInfo = z.infer<typeof EtaInfoSchema>;

export const RestaurantDTOSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  safeDescription: z.string(),
  hasSuspiciousContent: z.boolean(),
  riskFlags: z.array(z.string()),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  rating: z.number(),
  openHours: z.string(),
  isOpen: z.boolean(),
  priceBand: z.number().int().min(1).max(4),
  eta: EtaInfoSchema.optional(),
  compatibleDishCount: z.number().int().optional(),
  avgDishPrice: z.number().optional(),
  minDishPrice: z.number().optional(),
});
export type RestaurantDTO = z.infer<typeof RestaurantDTOSchema>;

export const MenuQuerySchema = z.object({
  query: z.string().trim().max(120).optional(),
  vegType: VegTypeSchema.optional(),
  jainOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => v === true || v === "true")
    .optional(),
  minSpice: z.coerce.number().int().min(0).max(5).optional(),
  maxSpice: z.coerce.number().int().min(0).max(5).optional(),
  maxPrice: z.coerce.number().finite().positive().max(10000).optional(),
  safeOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => v === true || v === "true")
    .optional()
    .default(false),
  excludeAllergens: z.union([z.string(), z.array(z.string())]).optional(),
});

export const DishDTOSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  vegType: VegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  allergenInfoKnown: z.boolean(),
  price: z.number(),
  prepMinutes: z.number().int(),
  rating: z.number(),
  isSafeForUser: z.boolean().optional(),
  safetyViolations: z.array(z.string()).optional(),
});
export type DishDTO = z.infer<typeof DishDTOSchema>;

// --------------------------------------------------
// Cart Schemas
// --------------------------------------------------
export const AddToCartSchema = z.object({
  dishId: z.string().trim().min(1).max(40),
  quantity: z.number().int().min(1).max(50).default(1),
  replaceCart: z.boolean().optional().default(false),
});

export const UpdateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(50),
});

export const CartItemDTOSchema = z.object({
  id: z.string(),
  dishId: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  vegType: VegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int(),
  allergens: z.array(z.string()),
  unitPrice: z.number(),
  quantity: z.number().int(),
  lineTotal: z.number(),
  prepMinutes: z.number().int(),
  isSafeForUser: z.boolean(),
  safetyViolations: z.array(z.string()),
});
export type CartItemDTO = z.infer<typeof CartItemDTOSchema>;

export const CartPricingSchema = z.object({
  subtotal: z.number(),
  deliveryFee: z.number(),
  tax: z.number(),
  total: z.number(),
  freeDeliveryThreshold: z.number(),
  amountForFreeDelivery: z.number(),
});
export type CartPricing = z.infer<typeof CartPricingSchema>;

export const CartDTOSchema = z.object({
  id: z.string(),
  restaurant: RestaurantDTOSchema.nullable(),
  items: z.array(CartItemDTOSchema),
  itemCount: z.number().int(),
  pricing: CartPricingSchema,
  eta: EtaInfoSchema.nullable(),
  withinUserBudget: z.boolean(),
  userBudget: z.number(),
  requiresHighValueConsent: z.boolean(),
  highValueThreshold: z.number(),
  safetyIssues: z.array(z.string()),
});
export type CartDTO = z.infer<typeof CartDTOSchema>;

// --------------------------------------------------
// Order & Confirmation Schemas
// --------------------------------------------------
export const PreviewOrderRequestSchema = z.object({
  deliveryAddress: z.string().trim().min(3).max(300).optional(),
  confirmHighValue: z.boolean().optional(),
});

export const OrderPreviewDTOSchema = z.object({
  confirmationId: z.string(),
  expiresAt: z.string(),
  expiresInSeconds: z.number().int(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    cuisine: z.string(),
    isOpen: z.boolean(),
  }),
  items: z.array(
    z.object({
      dishId: z.string(),
      name: z.string(),
      vegType: VegTypeSchema,
      jainFriendly: z.boolean(),
      allergens: z.array(z.string()),
      quantity: z.number().int(),
      unitPrice: z.number(),
      lineTotal: z.number(),
    })
  ),
  pricing: CartPricingSchema,
  deliveryAddress: z.string(),
  eta: EtaInfoSchema,
  safetyStatus: z.object({
    dietOk: z.boolean(),
    allergensOk: z.boolean(),
    restaurantOpen: z.boolean(),
    withinUserBudget: z.boolean(),
    requiresHighValueConsent: z.boolean(),
    highValueThreshold: z.number(),
    warnings: z.array(z.string()),
  }),
  confirmationPrompt: z.string(),
});
export type OrderPreviewDTO = z.infer<typeof OrderPreviewDTOSchema>;

export const PlaceOrderRequestSchema = z.object({
  confirmationId: z.string().trim().min(8, "A valid confirmationId from preview_order is required").max(128),
  confirmHighValue: z.boolean().optional().default(false),
});

export const CancelOrderRequestSchema = z.object({
  reason: z.string().trim().max(240).optional(),
});

export const OrderEventDTOSchema = z.object({
  status: OrderStatusSchema,
  message: z.string(),
  timestamp: z.string(),
});

export const OrderDTOSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  userId: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  city: z.string(),
  status: OrderStatusSchema,
  deliveryAddress: z.string(),
  pricing: CartPricingSchema,
  etaMinutes: z.number(),
  etaSource: z.string(),
  items: z.array(
    z.object({
      dishId: z.string(),
      name: z.string(),
      vegType: VegTypeSchema,
      quantity: z.number().int(),
      unitPrice: z.number(),
      lineTotal: z.number(),
    })
  ),
  events: z.array(OrderEventDTOSchema),
  cancellationReason: z.string().nullable(),
  canCancel: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type OrderDTO = z.infer<typeof OrderDTOSchema>;

// --------------------------------------------------
// Chat / Agent Schemas
// --------------------------------------------------
export const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  sessionId: z.string().trim().max(100).optional(),
  pendingConfirmationId: z.string().trim().max(128).optional(),
  explicitHighValueConsent: z.boolean().optional(),
});

export const ToolTraceSchema = z.object({
  tool: z.string(),
  status: z.enum(["ok", "blocked", "error"]),
  summary: z.string(),
  durationMs: z.number(),
});
export type ToolTrace = z.infer<typeof ToolTraceSchema>;

export const ChatResponseSchema = z.object({
  sessionId: z.string(),
  reply: z.string(),
  agentMode: z.enum(["gemini", "openai", "deterministic"]),
  toolCalls: z.array(ToolTraceSchema),
  restaurants: z.array(RestaurantDTOSchema).optional(),
  dishes: z.array(DishDTOSchema).optional(),
  cart: CartDTOSchema.optional().nullable(),
  preview: OrderPreviewDTOSchema.optional().nullable(),
  order: OrderDTOSchema.optional().nullable(),
  needsClarification: z.boolean().optional(),
  needsConfirmation: z.boolean().optional(),
  needsHighValueConfirmation: z.boolean().optional(),
  blockedBySafety: z.boolean().optional(),
});
export type ChatResponse = z.infer<typeof ChatResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export { CITIES };
