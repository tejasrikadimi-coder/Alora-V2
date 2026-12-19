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

const WishlistContext = createContext(null);
const GUEST_WISHLIST_KEY = "alora_guest_wishlist";

function readGuestWishlist() {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestWishlist(items) {
  try {
    if (!items || items.length === 0) {
      localStorage.removeItem(GUEST_WISHLIST_KEY);
    } else {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeServerWishlist(payload) {
  const rows = Array.isArray(payload?.items) ? payload.items : [];
  return rows.map((row) => {
    const product = row.product || {};
    const price = Number(product.price ?? row.price ?? 0);
    const stock = typeof product.stock === "number" ? product.stock : 0;

    return {
      id: product.id || row.productId || row.id,
      wishlistRowId: row.id,
      productId: row.productId || product.id,
      name: product.name || row.name || "Handcrafted piece",
      slug: product.slug || row.slug || row.productId,
      description: product.description || "",
      price,
      stock,
      inStock: product.inStock ?? stock > 0,
      imageUrl: product.imageUrl || null,
      addedAt: row.addedAt || null,
      product,
    };
  });
}

export function WishlistProvider({ children }) {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const [items, setItems] = useState(() => readGuestWishlist());
  const [isLoading, setIsLoading] = useState(false);
  const guestWishlistSyncRef = useRef(null);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setItems(readGuestWishlist());
      return;
    }

    setIsLoading(true);
    try {
      const response = await axiosInstance.get("/wishlist");
      setItems(normalizeServerWishlist(response.data?.data ?? response.data));
    } catch {
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setItems(readGuestWishlist());
      guestWishlistSyncRef.current = null;
      return;
    }

    let active = true;
    setIsLoading(true);

    const syncGuestWishlist = async () => {
      const guestItems = readGuestWishlist();
      let response = await axiosInstance.get("/wishlist");
      const serverItems = normalizeServerWishlist(
        response.data?.data ?? response.data
      );
      const serverProductIds = new Set(
        serverItems.map((item) => item.productId || item.id)
      );

      for (const item of guestItems) {
        const productId = item.productId || item.id || item.product?.id;
        if (!productId || serverProductIds.has(productId)) continue;
        await axiosInstance.post(`/wishlist/toggle/${productId}`);
        serverProductIds.add(productId);
      }

      if (guestItems.length > 0) {
        writeGuestWishlist([]);
        response = await axiosInstance.get("/wishlist");
      }

      return normalizeServerWishlist(response.data?.data ?? response.data);
    };

    const syncTask = guestWishlistSyncRef.current || syncGuestWishlist();
    guestWishlistSyncRef.current = syncTask;

    syncTask
      .then((serverItems) => {
        if (active) setItems(serverItems);
      })
      .catch((error) => {
        console.error("Failed to sync wishlist after sign-in.", error);
        if (active) setItems(readGuestWishlist());
      })
      .finally(() => {
        if (guestWishlistSyncRef.current === syncTask) {
          guestWishlistSyncRef.current = null;
        }
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, authLoading, user?.id]);

  const toggleItem = useCallback(
    async (item) => {
      const productId =
        typeof item === "string"
          ? item
          : item.productId || item.id || item.product?.id;

      if (!productId) return;

      if (isAuthenticated) {
        await axiosInstance.post(`/wishlist/toggle/${productId}`);
        await refreshWishlist();
        return;
      }

      const current = readGuestWishlist();
      const exists = current.some(
        (entry) => (entry.productId || entry.id) === productId
      );

      let next;
      if (exists) {
        next = current.filter(
          (entry) => (entry.productId || entry.id) !== productId
        );
      } else {
        const entry =
          typeof item === "string"
            ? { id: item, productId: item, name: "Handcrafted piece", price: 0, stock: 1, inStock: true }
            : {
                id: productId,
                productId,
                name: item.name || item.product?.name || "Handcrafted piece",
                slug: item.slug || item.product?.slug || productId,
                price: Number(item.price ?? item.product?.price ?? 0),
                stock: typeof item.stock === "number" ? item.stock : 1,
                inStock: item.inStock ?? (item.stock ?? 1) > 0,
                imageUrl: item.imageUrl || item.product?.imageUrl || null,
              };
        next = [entry, ...current];
      }

      writeGuestWishlist(next);
      setItems(next);
    },
    [isAuthenticated, refreshWishlist]
  );

  const isWishlisted = useCallback(
    (productId) =>
      items.some(
        (entry) =>
          entry.productId === productId ||
          entry.id === productId ||
          entry.product?.id === productId
      ),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      totalItems: items.length,
      count: items.length,
      isLoading,
      refreshWishlist,
      toggleItem,
      isWishlisted,
    }),
    [items, isLoading, refreshWishlist, toggleItem, isWishlisted]
  );

  return (
    <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used within WishlistProvider");
  return context;
}