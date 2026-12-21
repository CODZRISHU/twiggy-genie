import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useCart, useClearCart, useRemoveCartItem, useUpdateCartItem, useProfile } from "../lib/hooks";
import { useUiStore } from "../store/ui";
import { api } from "../lib/api";
import { formatCurrency } from "../lib/utils";
import { Button } from "./ui";
import { useState } from "react";

export function CartDrawer() {
  const open = useUiStore((s) => s.cartDrawerOpen);
  const setOpen = useUiStore((s) => s.setCartDrawerOpen);
  const setPendingPreview = useUiStore((s) => s.setPendingPreview);
  const showToast = useUiStore((s) => s.showToast);
  const navigate = useNavigate();

  const { data: user } = useProfile();
  const { data: cart, isLoading } = useCart(Boolean(user) && open);
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const clearCart = useClearCart();
  const [previewing, setPreviewing] = useState(false);

  if (!open) return null;

  const handleCheckout = async () => {
    setPreviewing(true);
    try {
      const { preview } = await api.previewOrder();
      setPendingPreview(preview);
      setOpen(false);
      navigate("/confirm");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not preview order", "error");
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div
        className="fixed inset-0 bg-stone-950/35 backdrop-blur-[2px] transition-opacity"
        onClick={() => setOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FFFBF7] shadow-2xl">
        <header className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">Your Cart</h2>
              {cart?.restaurant && (
                <p className="text-xs text-stone-500">{cart.restaurant.name}</p>
              )}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close cart">
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {!user ? (
            <div className="py-12 text-center">
              <p className="text-sm text-stone-600">Sign in to build your cart and order safely.</p>
              <Button
                className="mt-4"
                onClick={() => {
                  setOpen(false);
                  navigate("/auth");
                }}
              >
                Sign In / Sign Up
              </Button>
            </div>
          ) : isLoading ? (
            <p className="py-8 text-center text-sm text-stone-500">Loading cart…</p>
          ) : !cart || cart.items.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <p className="font-semibold text-stone-800">Your cart is empty</p>
              <p className="mt-1 text-xs text-stone-500">
                Explore restaurants or ask Twiggy Genie to find safe dishes.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => {
                  setOpen(false);
                  navigate("/chat");
                }}
              >
                Ask Twiggy Genie
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.pricing.amountForFreeDelivery > 0 ? (
                <div className="rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-800">
                  Add <strong>{formatCurrency(cart.pricing.amountForFreeDelivery)}</strong> more for <strong>FREE delivery</strong>!
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  Unlocked FREE delivery!
                </div>
              )}

              {!cart.withinUserBudget && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Total exceeds your default budget of <strong>{formatCurrency(cart.userBudget)}</strong>.
                  </span>
                </div>
              )}

              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-stone-900">{item.name}</p>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {formatCurrency(item.unitPrice)} each
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                      <button
                        className="flex h-6 w-6 items-center justify-center rounded text-stone-600 hover:bg-white cursor-pointer"
                        onClick={() =>
                          item.quantity === 1
                            ? removeItem.mutate(item.id)
                            : updateItem.mutate({ itemId: item.id, quantity: item.quantity - 1 })
                        }
                        aria-label={`Decrease ${item.name}`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                      <button
                        className="flex h-6 w-6 items-center justify-center rounded text-stone-600 hover:bg-white cursor-pointer"
                        onClick={() =>
                          updateItem.mutate({ itemId: item.id, quantity: item.quantity + 1 })
                        }
                        aria-label={`Increase ${item.name}`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-stone-900">
                        {formatCurrency(item.lineTotal)}
                      </span>
                      <button
                        className="text-stone-400 hover:text-red-600 cursor-pointer"
                        onClick={() => removeItem.mutate(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <button
                className="text-xs font-medium text-stone-500 hover:text-red-600 cursor-pointer"
                onClick={() => clearCart.mutate()}
              >
                Clear cart
              </button>
            </div>
          )}
        </div>

        {user && cart && cart.items.length > 0 && (
          <footer className="border-t border-stone-200 bg-white px-5 py-4 space-y-3">
            <div className="space-y-1 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(cart.pricing.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span>{cart.pricing.deliveryFee === 0 ? "FREE" : formatCurrency(cart.pricing.deliveryFee)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span>{formatCurrency(cart.pricing.tax)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-100 pt-2 text-sm font-bold text-stone-950">
                <span>Total</span>
                <span>{formatCurrency(cart.pricing.total)}</span>
              </div>
            </div>
            <Button className="w-full" size="lg" loading={previewing} onClick={handleCheckout}>
              Review & Confirm Order
            </Button>
          </footer>
        )}
      </aside>
    </div>
  );
}
