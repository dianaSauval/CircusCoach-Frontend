const compatibleTypes = {
  course: ["course", "both", "all"],
  formation: ["formation", "both", "all"],
  book: ["book", "all"],
};

export default function findApplicableDiscount(
  discounts,
  productId,
  productType
) {
  if (!Array.isArray(discounts) || !productId) {
    return null;
  }

  const allowedTypes = compatibleTypes[productType] || [];

  const id = String(productId);
  const now = Date.now();

  return (
    discounts.find((discount) => {
      if (!allowedTypes.includes(discount.type)) {
        return false;
      }

      if (!discount.active) return false;

      const start = new Date(discount.startDate).getTime();
      const end = new Date(discount.endDate).getTime();

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        now < start ||
        now > end
      ) {
        return false;
      }

      const inItems =
        Array.isArray(discount.targetItems) &&
        discount.targetItems.some((item) => String(item?._id) === id);

      const inIds =
        Array.isArray(discount.targetIds) &&
        discount.targetIds.some((targetId) => String(targetId) === id);

      return inItems || inIds;
    }) || null
  );
}
