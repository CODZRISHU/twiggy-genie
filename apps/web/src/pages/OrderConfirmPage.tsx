import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { api } from "../lib/api";
import { useCart, useProfile } from "../lib/hooks";
import { useUiStore } from "../store/ui";
import { formatCurrency } from "../lib/utils";
import { Badge, Button, buttonVariants, Card, EmptyState } from "../components/ui";
import { DietBadge } from "../components/DietBadge";

export function OrderConfirmPage() {
  const { data: user } = useProfile();
  const { data: cart } = useCart(Boolean(user));
  const pendingPreview = useUiStore((s) => s.pendingPreview);
  const setPendingPreview = useUiStore((s) => s.setPendingPreview);
  const showToast = useUiStore((s) => s.showToast);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [highValueChecked, setHighValueChecked] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (!pendingPreview) return;
    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(pendingPreview.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [pendingPreview]);

  const generateFreshPreview = async () => {
    setRefreshing(true);
    try {
      const { preview } = await api.previewOrder();
      setPendingPreview(preview);
      setHighValueChecked(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not generate preview", "error");
    } finally {
      setRefreshing(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!pendingPreview) return;
    setPlacing(true);
    try {
      const { order } = await api.placeOrder({
        confirmationId: pendingPreview.confirmationId,
        confirmHighValue: pendingPreview.safetyStatus.requiresHighValueConsent
          ? highValueChecked
          : false,
      });
      setPendingPreview(null);
      qc.invalidateQueries({ queryKey: ["cart"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      showToast(`Order ${order.orderNumber} placed!`, "success");
      navigate(`/orders/${order.orderNumber}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Order placement failed", "error");
    } finally {
      setPlacing(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="Sign in required"
          description="Sign in to review and confirm your food order."
          action={<Link to="/auth" className={buttonVariants()}>Sign In</Link>}
        />
      </div>
    );
  }

  if (!pendingPreview) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No active order preview"
          description={
            cart && cart.items.length > 0
              ? "Generate a secure confirmation ID to review your cart and place your order."
              : "Add items to your cart first, then come back to confirm your order."
          }
          action={
            cart && cart.items.length > 0 ? (
              <Button loading={refreshing} onClick={generateFreshPreview}>
                Generate Order Preview
              </Button>
            ) : (
              <Link to="/restaurants" className={buttonVariants()}>Explore Restaurants</Link>
            )
          }
        />
      </div>
    );
  }

  const expired = secondsLeft <= 0;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const blockedHighValue =
    pendingPreview.safetyStatus.requiresHighValueConsent && !highValueChecked;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-950">Confirm Your Order</h1>
          <p className="text-xs text-stone-500">
            Cryptographically bound to your cart snapshot & account.
          </p>
        </div>
        <Badge variant={expired ? "danger" : "jain"} className="px-3 py-1 font-mono">
          <Clock className="h-3.5 w-3.5" />
          {expired ? "EXPIRED" : `Expires in ${mins}:${secs.toString().padStart(2, "0")}`}
        </Badge>
      </div>

      {/* Safety Checklist */}
      <Card className="p-4 bg-emerald-50/70 border-emerald-200">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-emerald-900">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Diet verified ({user.diet})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Allergens clear
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Restaurant open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-emerald-600" />
            Single-use token
          </span>
        </div>
      </Card>

      {/* Summary Card */}
      <Card className="p-6 space-y-5">
        <div className="flex items-start justify-between border-b border-stone-100 pb-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Restaurant
            </span>
            <h2 className="text-lg font-extrabold text-stone-950">
              {pendingPreview.restaurant.name}
            </h2>
            <p className="text-xs text-stone-500">
              {pendingPreview.restaurant.cuisine} • {pendingPreview.restaurant.city}
            </p>
          </div>
          <div className="text-right text-xs">
            <div className="font-bold text-orange-700">~{pendingPreview.eta.totalMinutes} mins ETA</div>
            <div className="text-stone-400">{pendingPreview.eta.etaSource.replace(/_/g, " ")}</div>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-xs text-stone-700">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
          <div>
            <span className="font-bold text-stone-900">Delivering to:</span>{" "}
            {pendingPreview.deliveryAddress}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-stone-100 pt-4">
          {pendingPreview.items.map((item) => (
            <div key={item.dishId} className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <DietBadge vegType={item.vegType} jainFriendly={item.jainFriendly} />
                <span className="font-semibold text-stone-900 truncate">
                  {item.quantity}x {item.name}
                </span>
              </div>
              <span className="font-bold text-stone-800 shrink-0">
                {formatCurrency(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 border-t border-stone-100 pt-4 text-xs text-stone-600">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatCurrency(pendingPreview.pricing.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery Fee</span>
            <span>
              {pendingPreview.pricing.deliveryFee === 0
                ? "FREE"
                : formatCurrency(pendingPreview.pricing.deliveryFee)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>GST (5%)</span>
            <span>{formatCurrency(pendingPreview.pricing.tax)}</span>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-2.5 text-base font-extrabold text-stone-950">
            <span>Final Amount</span>
            <span>{formatCurrency(pendingPreview.pricing.total)}</span>
          </div>
        </div>

        {pendingPreview.safetyStatus.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
            {pendingPreview.safetyStatus.warnings.map((w, i) => (
              <p key={i} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{w}</span>
              </p>
            ))}
          </div>
        )}

        {pendingPreview.safetyStatus.requiresHighValueConsent && (
          <label className="flex items-start gap-3 rounded-xl border-2 border-red-200 bg-red-50/70 p-3.5 text-xs text-red-950 cursor-pointer">
            <input
              type="checkbox"
              checked={highValueChecked}
              onChange={(e) => setHighValueChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-red-600"
            />
            <span>
              <strong>Explicit High-Value Consent:</strong> I understand this order totals{" "}
              <strong>{formatCurrency(pendingPreview.pricing.total)}</strong> (above{" "}
              {formatCurrency(pendingPreview.safetyStatus.highValueThreshold)}) and confirm I want to place it.
            </span>
          </label>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          {expired ? (
            <Button className="flex-1" size="lg" loading={refreshing} onClick={generateFreshPreview}>
              Refresh Expired Preview
            </Button>
          ) : (
            <Button
              className="flex-1"
              size="lg"
              variant="success"
              loading={placing}
              disabled={blockedHighValue}
              onClick={handlePlaceOrder}
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm & Place Order ({formatCurrency(pendingPreview.pricing.total)})
            </Button>
          )}
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setPendingPreview(null);
              navigate("/chat");
            }}
          >
            Cancel
          </Button>
        </div>

        <p className="text-center font-mono text-[10px] text-stone-400">
          Confirmation Token: {pendingPreview.confirmationId}
        </p>
      </Card>
    </div>
  );
}
