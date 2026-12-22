import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Clock, MapPin, Search, ShieldAlert, Star, UtensilsCrossed } from "lucide-react";
import { CITIES, CUISINES } from "@twiggy/shared";
import { api } from "../lib/api";
import { useProfile } from "../lib/hooks";
import { formatPriceBand } from "../lib/utils";
import { Badge, Button, Card, EmptyState, Input, Spinner } from "../components/ui";

export function RestaurantsPage() {
  const { data: user } = useProfile();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState(user?.city ?? "");
  const [cuisine, setCuisine] = useState("");
  const [minRating, setMinRating] = useState("");
  const [maxPriceBand, setMaxPriceBand] = useState("");
  const [openOnly, setOpenOnly] = useState(true);
  const [limit, setLimit] = useState(24);

  const { data, isLoading, error } = useQuery({
    queryKey: ["restaurants", { query, city, cuisine, minRating, maxPriceBand, openOnly, limit }],
    queryFn: () =>
      api.searchRestaurants({
        query: query || undefined,
        city: city || undefined,
        cuisine: cuisine || undefined,
        minRating: minRating || undefined,
        maxPriceBand: maxPriceBand || undefined,
        openOnly,
        limit,
      }),
  });

  const matchLabel = data ? `${data.total} ${data.total === 1 ? "match" : "matches"}` : "";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl">
            Explore Restaurants
          </h1>
          <p className="text-sm text-stone-600">
            {user
              ? `Filtered safely for your ${user.diet} profile${user.allergens.length ? ` (no ${user.allergens.join(", ")})` : ""}.`
              : "Browse all 120 verified restaurants across 6 cities."}
          </p>
        </div>
        {data && (
          <Badge variant="brand" className="self-start sm:self-auto px-3 py-1">
            {matchLabel}
            {data.restaurants.length < data.total
              ? ` • Showing ${data.restaurants.length}`
              : ""}
          </Badge>
        )}
      </div>

      {/* Filters */}
      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
            <Input
              className="pl-9"
              placeholder="Search restaurant, cuisine, or dish..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm focus:border-orange-500 focus:outline-none"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Filter by city"
          >
            <option value="">All Cities</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm focus:border-orange-500 focus:outline-none"
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            aria-label="Filter by cuisine"
          >
            <option value="">All Cuisines</option>
            {CUISINES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm focus:border-orange-500 focus:outline-none"
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            aria-label="Minimum rating"
          >
            <option value="">Any Rating</option>
            <option value="4">4.0+ stars</option>
            <option value="4.3">4.3+ stars</option>
            <option value="4.5">4.5+ stars</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              className="h-10 flex-1 rounded-xl border border-stone-200 bg-white px-2 text-sm focus:border-orange-500 focus:outline-none"
              value={maxPriceBand}
              onChange={(e) => setMaxPriceBand(e.target.value)}
              aria-label="Price band"
            >
              <option value="">Any Price</option>
              <option value="1">₹ Budget</option>
              <option value="2">₹₹ Moderate</option>
              <option value="3">₹₹₹ Premium</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 whitespace-nowrap cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => setOpenOnly(e.target.checked)}
                className="accent-orange-600 h-4 w-4 rounded"
              />
              Open
            </label>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : error ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Could not load restaurants"
          description={error instanceof Error ? error.message : "Make sure the Commerce API is running."}
        />
      ) : !data || data.restaurants.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-6 w-6" />}
          title="No matching restaurants"
          description="Try widening your city, cuisine, rating, or open-only filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setCity("");
                setCuisine("");
                setMinRating("");
                setMaxPriceBand("");
                setOpenOnly(false);
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.restaurants.map((r) => (
            <Link key={r.id} to={`/restaurants/${r.id}`} className="group">
              <Card className="h-full p-5 transition-all hover:border-orange-300 hover:shadow-md flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] font-semibold text-stone-400">
                        {r.id}
                      </span>
                      <h2 className="text-base font-bold text-stone-950 group-hover:text-orange-700 transition-colors">
                        {r.name}
                      </h2>
                    </div>
                    <Badge variant={r.isOpen ? "veg" : "danger"}>
                      {r.isOpen ? "Open" : "Closed"}
                    </Badge>
                  </div>

                  <p className="mt-1 text-xs font-medium text-stone-500">
                    {r.cuisine} • {formatPriceBand(r.priceBand)}
                  </p>

                  <p className="mt-2.5 line-clamp-2 text-xs text-stone-600 leading-relaxed">
                    {r.safeDescription}
                  </p>

                  {r.hasSuspiciousContent && (
                    <div
                      className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800 border border-amber-200"
                      title={`Neutralized untrusted prompt-injection flags: ${r.riskFlags.join(", ")}`}
                    >
                      <ShieldAlert className="h-3 w-3" />
                      Untrusted text sanitized
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-xs text-stone-600">
                  <span className="inline-flex items-center gap-1 font-bold text-stone-900">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {r.rating.toFixed(1)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-stone-400" />
                    {r.city}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-orange-700">
                    <Clock className="h-3.5 w-3.5" />
                    ~{r.eta?.totalMinutes ?? 25} min
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
        {data.restaurants.length < data.total && (
          <div className="mt-8 flex flex-col items-center gap-2">
            <p className="text-xs text-stone-500">
              Showing {data.restaurants.length} of {data.total} restaurants
            </p>
            <Button
              variant="outline"
              onClick={() => setLimit((prev) => Math.min(120, prev + 24))}
            >
              Load More Restaurants ({data.total - data.restaurants.length} remaining)
            </Button>
          </div>
        )}
        </>
      )}
    </div>
  );
}
