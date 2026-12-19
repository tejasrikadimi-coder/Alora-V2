import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import axiosInstance from "../api/axiosInstance.js";
import { useAuth } from "./AuthContext.jsx";

const CartContext = createContext(null);

const GUEST_CART_KEY = "alora_guest_cart";
export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 99;

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  try {
    if (!items || items.length === 0) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeServerCart(payload) {
  const rawItems = Array.isArray(payload?.items) ? payload.items : [];
  const items = rawItems.map((entry) => {
    const product = entry.product || {};
    const unitPrice = Number(entry.unitPrice ?? product.price ?? 0);
    const quantity = Number(entry.quantity) || 1;
    const availableStock =
      typeof entry.availableStock === "number"
        ? entry.availableStock
        : typeof product.stock === "number"
          ? product.stock
          : 99;

    return {
      id: entry.id || entry.productId,
      productId: entry.productId || product.id,
      name: product.name || entry.name || "Handcrafted piece",
      slug: product.slug || entry.slug || entry.productId,
      imageUrl: product.imageUrl || entry.imageUrl || null,
      unitPrice,
      price: unitPrice,
      quantity,
      lineTotal: Number((entry.lineTotal ?? unitPrice * quantity).toFixed(2)),
      availableStock,
      inStock: entry.inStock ?? (availableStock > 0 && product.isActive !== false),
      exceedsStock: entry.exceedsStock ?? quantity > availableStock,
      product,
    };
  });

  const subtotal = Number(
    (
      payload?.subtotal ??
      items.reduce((sum, item) => sum + item.lineTotal, 0)
    ).toFixed(2)
  );
  const totalItems =
    typeof payload?.totalItems === "number"
      ? payload.totalItems
      : items.reduce((sum, item) => sum + item.quantity, 0);

  return { items, subtotal, totalItems };
}

function computeGuestTotals(guestItems) {
  const items = guestItems.map((item) => {
    const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
    const quantity = Number(item.quantity) || 1;
    const availableStock =
      typeof item.availableStock === "number"
        ? item.availableStock
        : typeof item.stock === "number"
          ? item.stock
          : 99;

    return {
      ...item,
      productId: item.productId || item.id,
      unitPrice,
      price: unitPrice,
      quantity,
      lineTotal: Number((unitPrice * quantity).toFixed(2)),
      availableStock,
      inStock: availableStock > 0,
      exceedsStock: quantity > availableStock,
    };
  });

  const subtotal = Number(
    items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return { items, subtotal, totalItems };
}

export function CartProvider({ children }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [cartState, setCartState] = useState(() =>
    computeGuestTotals(readGuestCart())
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const syncedOnLoginRef = useRef(false);

  const applyServerPayload = useCallback((payload) => {
    setCartState(normalizeServerCart(payload));
  }, []);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCartState(computeGuestTotals(readGuestCart()));
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const response = await axiosInstance.get("/cart");
      applyServerPayload(response.data?.data ?? response.data);
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to load your cart.");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, applyServerPayload]);

  // Hydrate or sync guest cart on auth state transitions
  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      syncedOnLoginRef.current = false;
      setCartState(computeGuestTotals(readGuestCart()));
      return;
    }

    let cancelled = false;

    async function hydrateAuthenticatedCart() {
      const guestItems = readGuestCart();
      setIsLoading(true);
      setError("");

      try {
        if (guestItems.length > 0 && !syncedOnLoginRef.current) {
          syncedOnLoginRef.current = true;
          const payloadItems = guestItems.map((item) => ({
            productId: item.productId || item.id,
            quantity: Number(item.quantity) || 1,
          }));

          const response = await axiosInstance.post("/cart/sync", {
            items: payloadItems,
          });
          if (!cancelled) {
            writeGuestCart([]);
            applyServerPayload(response.data?.data ?? response.data);
          }
        } else {
          const response = await axiosInstance.get("/cart");
          if (!cancelled) {
            applyServerPayload(response.data?.data ?? response.data);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.error || "Unable to sync your cart.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    hydrateAuthenticatedCart();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authLoading, applyServerPayload]);

  const addItem = useCallback(
    async (item) => {
      const productId = item.productId || item.id;
      const quantityToAdd = Math.max(1, Number(item.quantity) || 1);
      setError("");

      if (isAuthenticated) {
        const response = await axiosInstance.post("/cart", {
          productId,
          quantity: quantityToAdd,
        });
        applyServerPayload(response.data?.data ?? response.data);
        return;
      }

      const current = readGuestCart();
      const stockLimit =
        typeof item.availableStock === "number"
          ? item.availableStock
          : typeof item.stock === "number"
            ? item.stock
            : 99;

      const existingIndex = current.findIndex(
        (entry) => (entry.productId || entry.id) === productId
      );

      if (existingIndex >= 0) {
        const nextQty = Math.min(
          (Number(current[existingIndex].quantity) || 1) + quantityToAdd,
          stockLimit
        );
        current[existingIndex] = {
          ...current[existingIndex],
          quantity: nextQty,
          availableStock: stockLimit,
        };
      } else {
        current.push({
          id: productId,
          productId,
          name: item.name || item.product?.name || "Handcrafted piece",
          slug: item.slug || item.product?.slug || productId,
          imageUrl: item.imageUrl || item.product?.imageUrl || null,
          price: Number(item.price ?? item.unitPrice ?? item.product?.price ?? 0),
          unitPrice: Number(item.price ?? item.unitPrice ?? item.product?.price ?? 0),
          quantity: Math.min(quantityToAdd, stockLimit),
          availableStock: stockLimit,
        });
      }

      writeGuestCart(current);
      setCartState(computeGuestTotals(current));
    },
    [isAuthenticated, applyServerPayload]
  );

  const updateQuantity = useCallback(
    async (productId, nextQuantity) => {
      const qty = Math.max(0, Math.floor(Number(nextQuantity) || 0));
      setError("");

      if (isAuthenticated) {
        const response = await axiosInstance.put(`/cart/${productId}`, {
          quantity: qty,
        });
        applyServerPayload(response.data?.data ?? response.data);
        return;
      }

      let current = readGuestCart();
      if (qty === 0) {
        current = current.filter(
          (entry) => (entry.productId || entry.id) !== productId
        );
      } else {
        current = current.map((entry) => {
          if ((entry.productId || entry.id) !== productId) return entry;
          const stockLimit =
            typeof entry.availableStock === "number" ? entry.availableStock : 99;
          return {
            ...entry,
            quantity: Math.min(qty, stockLimit),
          };
        });
      }

      writeGuestCart(current);
      setCartState(computeGuestTotals(current));
    },
    [isAuthenticated, applyServerPayload]
  );

  const removeItem = useCallback(
    async (productId) => {
      setError("");
      if (isAuthenticated) {
        const response = await axiosInstance.delete(`/cart/${productId}`);
        applyServerPayload(response.data?.data ?? response.data);
        return;
      }

      const next = readGuestCart().filter(
        (entry) => (entry.productId || entry.id) !== productId && entry.id !== productId
      );
      writeGuestCart(next);
      setCartState(computeGuestTotals(next));
    },
    [isAuthenticated, applyServerPayload]
  );

  const clearCart = useCallback(async () => {
    setError("");
    if (isAuthenticated) {
      await axiosInstance.delete("/cart");
    } else {
      writeGuestCart([]);
    }
    setCartState({ items: [], subtotal: 0, totalItems: 0 });
  }, [isAuthenticated]);

  const subtotal = cartState.subtotal;
  const qualifiesForFreeShipping = subtotal > FREE_SHIPPING_THRESHOLD;
  const shippingFee =
    subtotal === 0 ? 0 : qualifiesForFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const totalAmount = Number((subtotal + shippingFee).toFixed(2));
  const freeShippingRemaining = Math.max(
    0,
    Number((FREE_SHIPPING_THRESHOLD - subtotal).toFixed(2))
  );
  const freeShippingProgress = Math.min(
    100,
    Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );

  const value = useMemo(
    () => ({
      items: cartState.items,
      totalItems: cartState.totalItems,
      count: cartState.totalItems,
      subtotal,
      shippingFee,
      totalAmount,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      freeShippingRemaining,
      freeShippingProgress,
      qualifiesForFreeShipping,
      isLoading,
      error,
      refreshCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      cartState.items,
      cartState.totalItems,
      subtotal,
      shippingFee,
      totalAmount,
      freeShippingRemaining,
      freeShippingProgress,
      qualifiesForFreeShipping,
      isLoading,
      error,
      refreshCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}