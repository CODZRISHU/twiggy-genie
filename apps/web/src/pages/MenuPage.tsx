import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Clock,
  MapPin,
  Plus,
  ShieldAlert,
  Star,
} from "lucide-react";
import { api } from "../lib/api";
import { useAddToCart, useProfile } from "../lib/hooks";
import { formatCurrency, formatPriceBand } from "../lib/utils";
import { Badge, Button, buttonVariants, Card, Input, Spinner } from "../components/ui";
import { DietBadge, SpiceIndicator } from "../components/DietBadge";

export function MenuPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: user } = useProfile();
  const addToCart = useAddToCart();

  const [search, setSearch] = useState("");
  const [vegType, setVegType] = useState("");
  const [jainOnly, setJainOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState("");
  const [safeOnly, setSafeOnly] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["menu", id, { search, vegType, jainOnly, maxPrice, safeOnly }],
    queryFn: () =>
      api.getMenu(id!, {
        query: search || undefined,
        vegType: vegType || undefined,
        jainOnly: jainOnly || undefined,
        maxPrice: maxPrice || undefined,
        safeOnly: safeOnly || undefined,
      }),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-red-600 font-semibold">{error instanceof Error ? error.message : "Restaurant not found"}</p>
        <Link to="/restaurants" className={buttonVariants({ variant: "outline", className: "mt-4" })}>
          Back to Restaurants
        </Link>
      </div>
    );
  }

  const { restaurant, dishes, filteredOutUnsafe } = data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        to="/restaurants"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-orange-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Restaurants
      </Link>

      {/* Restaurant Header */}
      <Card className="mb-6 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-stone-400">{restaurant.id}</span>
              <Badge variant={restaurant.isOpen ? "veg" : "danger"}>
                {restaurant.isOpen ? "Open Now" : "Currently Closed"}
              </Badge>
              {restaurant.hasSuspiciousContent && (
                <Badge variant="jain" title={`Blocked injection patterns: ${restaurant.riskFlags.join(", ")}`}>
                  <ShieldAlert className="h-3 w-3" />
                  Prompt injection sanitized
                </Badge>
              )}
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold text-stone-950 sm:text-3xl">
              {restaurant.name}
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              {restaurant.cuisine} • {formatPriceBand(restaurant.priceBand)} • Hours: {restaurant.openHours}
            </p>
            <p className="mt-2 max-w-2xl text-xs text-stone-500">{restaurant.safeDescription}</p>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            <div className="rounded-xl bg-stone-50 px-3.5 py-2 text-center border border-stone-200">
              <div className="flex items-center justify-center gap-1 font-extrabold text-stone-950 text-sm">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {restaurant.rating.toFixed(1)}
              </div>
              <div className="text-[10px] text-stone-500">Rating</div>
            </div>
            <div className="rounded-xl bg-orange-50 px-3.5 py-2 text-center border border-orange-200">
              <div className="flex items-center justify-center gap-1 font-extrabold text-orange-800 text-sm">
                <Clock className="h-4 w-4" />
                ~{restaurant.eta?.totalMinutes ?? 25}m
              </div>
              <div className="text-[10px] text-orange-700">{restaurant.eta?.etaSource.replace(/_/g, " ")}</div>
            </div>
            <div className="rounded-xl bg-stone-50 px-3.5 py-2 text-center border border-stone-200">
              <div className="flex items-center justify-center gap-1 font-bold text-stone-800 text-sm">
                <MapPin className="h-4 w-4 text-stone-500" />
                {restaurant.city}
              </div>
              <div className="text-[10px] text-stone-500">Location</div>
            </div>
          </div>
        </div>

        {!restaurant.isOpen && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            This restaurant is currently closed and cannot accept new orders.
          </div>
        )}
      </Card>

      {/* Menu Filters */}
      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            className="w-full sm:w-64"
            placeholder="Filter dishes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm"
            value={vegType}
            onChange={(e) => setVegType(e.target.value)}
            aria-label="Filter by veg type"
          >
            <option value="">All Types</option>
            <option value="veg">Veg Only</option>
            <option value="egg">Egg</option>
            <option value="nonveg">Non-Veg</option>
          </select>
          <Input
            type="number"
            className="w-32"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
          <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={jainOnly}
              onChange={(e) => setJainOnly(e.target.checked)}
              className="accent-amber-600 h-4 w-4"
            />
            Jain Friendly
          </label>
          {user && (
            <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={safeOnly}
                onChange={(e) => setSafeOnly(e.target.checked)}
                className="accent-emerald-600 h-4 w-4"
              />
              Hide unsafe for my profile
            </label>
          )}
          {filteredOutUnsafe > 0 && (
            <span className="text-xs text-stone-500 ml-auto">
              Hidden {filteredOutUnsafe} unsafe dish(es)
            </span>
          )}
        </div>
      </Card>

      {/* Dishes Grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        {dishes.map((dish) => {
          const unsafe = dish.isSafeForUser === false;
          return (
            <Card
              key={dish.id}
              className={`p-4 flex items-start justify-between gap-4 ${unsafe ? "opacity-75 bg-stone-50/70" : ""}`}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <DietBadge vegType={dish.vegType} jainFriendly={dish.jainFriendly} />
                  <span className="font-mono text-[10px] text-stone-400">{dish.id}</span>
                </div>
                <h3 className="text-sm font-bold text-stone-950">{dish.name}</h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                  <span className="font-bold text-stone-900 text-sm">{formatCurrency(dish.price)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {dish.rating.toFixed(1)}
                  </span>
                  <span>{dish.prepMinutes} min prep</span>
                  <SpiceIndicator level={dish.spiceLevel} />
                </div>

                {dish.allergens.length > 0 && (
                  <p className="text-[11px] text-stone-500">
                    Allergens: <span className="font-semibold text-amber-800">{dish.allergens.join(", ")}</span>
                  </p>
                )}

                {unsafe && dish.safetyViolations && dish.safetyViolations.length > 0 && (
                  <p className="flex items-start gap-1 text-[11px] font-medium text-red-700">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    {dish.safetyViolations[0]}
                  </p>
                )}
              </div>

              <Button
                size="sm"
                variant={unsafe || !restaurant.isOpen ? "outline" : "default"}
                disabled={!restaurant.isOpen || unsafe}
                loading={addToCart.isPending && addToCart.variables?.dishId === dish.id}
                onClick={() => {
                  if (!user) {
                    navigate("/auth");
                    return;
                  }
                  addToCart.mutate({ dishId: dish.id, quantity: 1 });
                }}
              >
                {unsafe ? <Ban className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {unsafe ? "Blocked" : "Add"}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
