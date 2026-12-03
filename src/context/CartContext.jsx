// context/CartContext.js

import { createContext, useContext, useEffect, useState } from "react";

import { normalizeCartItem } from "../utils/cartPricing";

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem("cart");

      if (!saved) return [];

      const parsed = JSON.parse(saved);

      if (!Array.isArray(parsed)) return [];

      return parsed.map(normalizeCartItem).filter(Boolean);
    } catch (error) {
      console.error("Error al recuperar el carrito:", error);

      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  const addToCart = (item) => {
    const normalizedItem = normalizeCartItem(item);

    if (!normalizedItem) return;

    setCart((prev) => {
      const alreadyExists = prev.some(
        (existingItem) =>
          existingItem.type === normalizedItem.type &&
          String(existingItem.id || existingItem._id) ===
            String(normalizedItem.id || normalizedItem._id)
      );

      if (alreadyExists) {
        return prev.map((existingItem) =>
          existingItem.type === normalizedItem.type &&
          String(existingItem.id || existingItem._id) ===
            String(normalizedItem.id || normalizedItem._id)
            ? normalizedItem
            : existingItem
        );
      }

      return [...prev, normalizedItem];
    });
  };

  const clearCart = () => {
    setCart([]);
    localStorage.removeItem("cart");
  };

  const cartCount = cart.length;

  return (
    <CartContext.Provider
      value={{
        cart,
        setCart,
        addToCart,
        clearCart,
        cartCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
