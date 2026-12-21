import { Flame } from "lucide-react";
import type { VegType } from "@twiggy/shared";
import { Badge } from "./ui";

export function DietBadge({
  vegType,
  jainFriendly,
}: {
  vegType: VegType;
  jainFriendly?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {vegType === "veg" && (
        <Badge variant="veg">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
          Veg
        </Badge>
      )}
      {vegType === "egg" && (
        <Badge variant="egg">
          <span className="h-1.5 w-1.5 rounded-full bg-yellow-600" />
          Egg
        </Badge>
      )}
      {vegType === "nonveg" && (
        <Badge variant="nonveg">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
          Non-Veg
        </Badge>
      )}
      {jainFriendly && <Badge variant="jain">Jain</Badge>}
    </span>
  );
}

export function SpiceIndicator({ level }: { level: number }) {
  if (level <= 0) {
    return <span className="text-xs text-stone-400">Mild</span>;
  }
  return (
    <span
      className="inline-flex items-center gap-0.5 text-orange-500"
      title={`Spice level ${level} of 5`}
      aria-label={`Spice level ${level} out of 5`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Flame
          key={i}
          className={
            i < level ? "h-3 w-3 fill-orange-500 text-orange-500" : "h-3 w-3 text-stone-200"
          }
        />
      ))}
    </span>
  );
}
