// src/utils/cartPricing.js

export const getDiscountName = (name, language = "es") => {
  if (typeof name === "string") return name;

  return name?.[language] || name?.es || name?.en || name?.fr || "";
};

// Calcular precios utilizando céntimos
export const getCartItemPricing = (item) => {
  const price = Number(item?.price);

  const originalCents = Number.isFinite(price)
    ? Math.max(0, Math.round(price * 100))
    : 0;

  const discount = item?.discount || null;

  const percentage = Number(discount?.percentage) || 0;
  const amount = Number(discount?.amount) || 0;

  let finalCents = originalCents;

  // Descuento porcentual
  if (percentage > 0 && percentage <= 100) {
    finalCents = Math.round(originalCents * (1 - percentage / 100));
  }

  // Descuento de importe fijo
  else if (amount > 0 && Number.isFinite(amount)) {
    finalCents = originalCents - Math.round(amount * 100);
  }

  // Evitar precios negativos
  finalCents = Math.max(0, finalCents);

  const hasDiscount = finalCents < originalCents;

  return {
    originalPrice: originalCents / 100,
    finalPrice: finalCents / 100,
    savings: (originalCents - finalCents) / 100,

    hasDiscount,

    discount: hasDiscount ? discount : null,

    percentage:
      hasDiscount && percentage > 0 && percentage <= 100 ? percentage : 0,
  };
};

// Normalizar productos antiguos del carrito
export const normalizeCartItem = (item) => {
  if (!item || typeof item !== "object") return null;

  // Compatibilidad con la estructura anterior de libros
  if (item.type === "book" && item.originalPrice != null) {
    const {
      originalPrice,
      discountId,
      discountName,
      discountPercentage,
      discountAmount,
      ...rest
    } = item;

    const percentage = Number(discountPercentage) || 0;
    const amount = Number(discountAmount) || 0;

    const discount =
      item.discount ||
      (percentage > 0 || amount > 0
        ? {
            _id: discountId || null,
            name: discountName || "",
            percentage,
            amount: percentage > 0 ? 0 : amount,
          }
        : null);

    return {
      ...rest,
      price: Number(originalPrice),
      discount,
    };
  }

  // Nueva estructura común
  return {
    ...item,
    price: Number(item.price),
    discount: item.discount || null,
  };
};
