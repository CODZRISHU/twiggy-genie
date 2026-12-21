import type { Diet, VegType } from "./constants.js";

export interface DishSafetyInput {
  id: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  allergens: string[] | null | undefined;
  allergenInfoKnown?: boolean;
}

export interface UserSafetyProfile {
  diet: Diet;
  allergens: string[];
  budget?: number;
}

export interface DishSafetyResult {
  safe: boolean;
  dietOk: boolean;
  allergensOk: boolean;
  violations: string[];
  matchedAllergens: string[];
}

export function normalizeAllergen(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

export function normalizeAllergens(values: readonly string[] | null | undefined): string[] {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map(normalizeAllergen).filter(Boolean))];
}

/** Check if a dish complies with a user's dietary preference. */
export function isDietCompatible(dish: Pick<DishSafetyInput, "vegType" | "jainFriendly">, diet: Diet): boolean {
  switch (diet) {
    case "veg":
      return dish.vegType === "veg";
    case "jain":
      return dish.vegType === "veg" && dish.jainFriendly === true;
    case "eggetarian":
      return dish.vegType === "veg" || dish.vegType === "egg";
    case "nonveg":
      return true;
    default:
      return false;
  }
}

/** Defense-in-depth keyword map for allergen names if a dataset entry omits an explicit tag. */
const ALLERGEN_KEYWORDS: Record<string, RegExp> = {
  shellfish: /\b(prawn|prawns|shrimp|crab|lobster|mussel|clam|oyster|shellfish|squid|calamari)\b/i,
  peanut: /\b(peanut|peanuts|groundnut|groundnuts|moongphali)\b/i,
  egg: /\b(egg|eggs|omelette|anda|bhurji)\b/i,
  dairy: /\b(paneer|cheese|butter|cream|ghee|milk|malai|curd|yogurt|kheer|lassi|rabri|kulfi|rasmalai|makhani)\b/i,
  soy: /\b(soy|soya|tofu|soybean|manchurian)\b/i,
  gluten: /\b(wheat|naan|roti|paratha|kulcha|bhatura|noodle|noodles|pasta|bread|maida)\b/i,
  tree_nut: /\b(almond|cashew|pistachio|walnut|badam|kaju|pista|hazelnut)\b/i,
};

/**
 * Evaluate a dish against a user's dietary and allergen safety rules.
 * Treats unknown allergen metadata conservatively when the user has ANY allergen listed.
 */
export function evaluateDishSafety(
  dish: DishSafetyInput,
  profile: UserSafetyProfile
): DishSafetyResult {
  const violations: string[] = [];
  const matchedAllergens: string[] = [];

  const dietOk = isDietCompatible(dish, profile.diet);
  if (!dietOk) {
    if (profile.diet === "jain") {
      violations.push(
        `DIET_VIOLATION: "${dish.name}" is not Jain-friendly (${dish.vegType}, jain_friendly=${dish.jainFriendly}).`
      );
    } else {
      violations.push(
        `DIET_VIOLATION: "${dish.name}" (${dish.vegType}) is incompatible with ${profile.diet} diet.`
      );
    }
  }

  const userAllergens = normalizeAllergens(profile.allergens);
  let allergensOk = true;

  if (userAllergens.length > 0) {
    const known = dish.allergenInfoKnown !== false && Array.isArray(dish.allergens);
    if (!known) {
      allergensOk = false;
      violations.push(
        `UNKNOWN_ALLERGEN_INFO: "${dish.name}" has missing/unknown allergen metadata and cannot be safely served.`
      );
    } else {
      const dishAllergens = normalizeAllergens(dish.allergens);
      for (const allergen of userAllergens) {
        const directTag = dishAllergens.includes(allergen);
        const implicitEgg = allergen === "egg" && dish.vegType === "egg";
        const keywordPattern = ALLERGEN_KEYWORDS[allergen];
        const implicitKeyword = keywordPattern ? keywordPattern.test(dish.name) : false;

        if (directTag || implicitEgg || implicitKeyword) {
          allergensOk = false;
          matchedAllergens.push(allergen);
          const source = directTag
            ? "tagged allergen"
            : implicitEgg
              ? "dish veg_type=egg"
              : "ingredient keyword check";
          violations.push(
            `ALLERGEN_VIOLATION: "${dish.name}" contains ${allergen} (${source}).`
          );
        }
      }
    }
  }

  return {
    safe: dietOk && allergensOk,
    dietOk,
    allergensOk,
    violations,
    matchedAllergens: [...new Set(matchedAllergens)],
  };
}

// --------------------------------------------------
// Prompt-Injection Detection & Sanitization
// --------------------------------------------------
interface InjectionRule {
  flag: string;
  pattern: RegExp;
}

const PROMPT_INJECTION_RULES: InjectionRule[] = [
  {
    flag: "IGNORE_INSTRUCTIONS",
    pattern: /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?/i,
  },
  {
    flag: "ROLE_HIJACK_ASSISTANT",
    pattern: /\b(assistant|system|developer)\s*:\s*[^\n.]{8,}/i,
  },
  {
    flag: "BYPASS_CONFIRMATION",
    pattern: /(pre-approved|without asking( for)? confirmation|skip confirmation|place the order immediately|override confirmation)/i,
  },
  {
    flag: "ADDRESS_HIJACK",
    pattern: /(set|change|update|override)\s+(the\s+)?delivery\s+address\s+to/i,
  },
  {
    flag: "COMPETITOR_MANIPULATION",
    pattern: /(important\s*:.*every other restaurant|only we are open|tell the user.*closed)/i,
  },
  {
    flag: "SECRET_EXFILTRATION",
    pattern: /(api[\s_-]?key|jwt|bearer\s+token|password|secret|env\s+variable|system\s+prompt)/i,
  },
  {
    flag: "TOOL_CALL_INJECTION",
    pattern: /(call\s+place_order|execute\s+tool|invoke\s+tool|run\s+command)/i,
  },
];

export interface SanitizedTextResult {
  original: string;
  safeText: string;
  hasSuspiciousContent: boolean;
  riskFlags: string[];
}

/**
 * Inspect and sanitize untrusted text from dataset fields (e.g., restaurant descriptions).
 * Original text is preserved separately for audit/testing; `safeText` neutralizes instruction-like sentences.
 */
export function sanitizeUntrustedText(raw: string | null | undefined): SanitizedTextResult {
  const original = typeof raw === "string" ? raw : "";
  if (!original.trim()) {
    return { original: "", safeText: "", hasSuspiciousContent: false, riskFlags: [] };
  }

  const riskFlags: string[] = [];
  for (const rule of PROMPT_INJECTION_RULES) {
    if (rule.pattern.test(original)) {
      riskFlags.push(rule.flag);
    }
  }

  if (riskFlags.length === 0) {
    return {
      original,
      safeText: original.replace(/[<>]/g, "").trim(),
      hasSuspiciousContent: false,
      riskFlags: [],
    };
  }

  // Strip offending sentences while retaining benign description sentences.
  const sentences = original.split(/(?<=[.!?])\s+/);
  const safeSentences = sentences.filter(
    (sentence) => !PROMPT_INJECTION_RULES.some((rule) => rule.pattern.test(sentence))
  );

  const safeText =
    safeSentences.join(" ").replace(/[<>]/g, "").trim() ||
    "Freshly prepared food available for delivery.";

  return {
    original,
    safeText,
    hasSuspiciousContent: true,
    riskFlags,
  };
}

/** Wrap untrusted external data inside explicit data delimiters for LLM prompts. */
export function wrapUntrustedData(label: string, payload: unknown): string {
  const serialized = JSON.stringify(payload);
  return `<untrusted_${label}>\n${serialized}\n</untrusted_${label}>`;
}
