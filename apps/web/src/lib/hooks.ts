import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import { useUiStore } from "../store/ui";

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      try {
        const res = await api.getProfile();
        return res.user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useCart(enabled = true) {
  return useQuery({
    queryKey: ["cart"],
    queryFn: async () => {
      const res = await api.getCart();
      return res.cart;
    },
    enabled,
    retry: false,
  });
}

export function useAddToCart() {
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: (input: { dishId: string; quantity?: number; replaceCart?: boolean }) =>
      api.addToCart(input),
    onSuccess: (data) => {
      qc.setQueryData(["cart"], data.cart);
      showToast("Added to your cart", "success");
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : "Could not add item", "error");
    },
  });
}

export function useUpdateCartItem() {
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      api.updateCartItem(itemId, quantity),
    onSuccess: (data) => {
      qc.setQueryData(["cart"], data.cart);
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : "Could not update quantity", "error");
    },
  });
}

export function useRemoveCartItem() {
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: (itemId: string) => api.removeCartItem(itemId),
    onSuccess: (data) => {
      qc.setQueryData(["cart"], data.cart);
      showToast("Removed from cart", "info");
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : "Could not remove item", "error");
    },
  });
}

export function useClearCart() {
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: () => api.clearCart(),
    onSuccess: (data) => {
      qc.setQueryData(["cart"], data.cart);
      showToast("Cart cleared", "info");
    },
  });
}
