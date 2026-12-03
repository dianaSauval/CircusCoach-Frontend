// src/utils/getBookDiscount.js

import { getCartItemPricing, getDiscountName } from "./cartPricing";

export default function getBookDiscount(book, discounts = [], language = "es") {
  const now = Date.now();
  const bookId = String(book?._id);

  const discount = discounts.find((d) => {
    // Tipo compatible
    if (d.type !== "book" && d.type !== "all") {
      return false;
    }

    // Estado
    if (!d.active) return false;

    // Vigencia
    const start = new Date(d.startDate).getTime();
    const end = new Date(d.endDate).getTime();

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      now < start ||
      now > end
    ) {
      return false;
    }

    // Buscar coincidencias en targetItems
    const inItems =
      Array.isArray(d.targetItems) &&
      d.targetItems.some((item) => String(item?._id) === bookId);

    // Buscar coincidencias en targetIds
    const inIds =
      Array.isArray(d.targetIds) &&
      d.targetIds.some((id) => String(id) === bookId);

    return inItems || inIds;
  });

  // Utilizar el cálculo centralizado
  const pricing = getCartItemPricing({
    price: book?.price,
    discount: discount || null,
  });

  return {
    originalPrice: pricing.originalPrice,
    finalPrice: pricing.finalPrice,

    hasDiscount: pricing.hasDiscount,
    discount: pricing.discount,

    discountId: pricing.discount?._id || null,

    discountName: getDiscountName(pricing.discount?.name, language),

    discountPercentage: pricing.percentage,
    discountAmount: pricing.savings,
  };
}
