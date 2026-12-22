export interface CuisineVisual {
  gradient: string;
  accent: string;
  emoji: string;
}

const MAP: Record<string, CuisineVisual> = {
  "South Indian": {
    gradient: "from-emerald-600/90 via-teal-600/85 to-emerald-800/90",
    accent: "text-emerald-700",
    emoji: "🥘",
  },
  "North Indian": {
    gradient: "from-orange-500/95 via-amber-600/90 to-red-700/90",
    accent: "text-orange-700",
    emoji: "🍛",
  },
  Biryani: {
    gradient: "from-amber-600/95 via-orange-600/90 to-stone-900/90",
    accent: "text-amber-800",
    emoji: "🍚",
  },
  Chinese: {
    gradient: "from-rose-600/90 via-red-600/85 to-orange-700/90",
    accent: "text-rose-700",
    emoji: "🥢",
  },
  "Street Food": {
    gradient: "from-yellow-500/95 via-orange-500/90 to-rose-600/90",
    accent: "text-orange-700",
    emoji: "🌮",
  },
  Healthy: {
    gradient: "from-lime-600/90 via-emerald-600/85 to-teal-700/90",
    accent: "text-emerald-700",
    emoji: "🥗",
  },
  Desserts: {
    gradient: "from-pink-500/90 via-rose-500/85 to-amber-500/90",
    accent: "text-pink-700",
    emoji: "🍨",
  },
  Seafood: {
    gradient: "from-sky-600/90 via-cyan-600/85 to-blue-800/90",
    accent: "text-sky-700",
    emoji: "🦐",
  },
};

export function getCuisineVisual(cuisine: string): CuisineVisual {
  return (
    MAP[cuisine] ?? {
      gradient: "from-orange-500/90 via-amber-600/85 to-stone-800/90",
      accent: "text-orange-700",
      emoji: "🍽️",
    }
  );
}
