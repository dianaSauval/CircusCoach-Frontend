import findApplicableDiscount from "./findApplicableDiscount";

import { getCartItemPricing, getDiscountName } from "./cartPricing";

export default function getBookDiscount(book, discounts = [], language = "es") {
  const discount = findApplicableDiscount(discounts, book?._id, "book");

  const pricing = getCartItemPricing({
    price: book?.price,
    discount,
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
