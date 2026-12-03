import "./InternationalPriceCard.css";

import { useLanguage } from "../../context/LanguageContext";
import translations from "../../i18n/translations";

import { useCart } from "../../context/CartContext";
import { useState } from "react";

import { formatPrice } from "../../utils/formatPrice";

import { getCartItemPricing, getDiscountName } from "../../utils/cartPricing";

export default function InternationalPriceCard({
  isCourse = false,
  course = null,
  formation = null,
  discount = null,
}) {
  const { language } = useLanguage();

  const t = translations.detail[language] || translations.detail.es;

  const { addToCart } = useCart();

  const [showMsg, setShowMsg] = useState(false);

  const item = isCourse ? course : formation;

  const CURRENCY = "EUR";

  const localeMap = {
    es: "es-ES",
    en: "en-GB",
    fr: "fr-FR",
  };

  const locale = localeMap[language] || "es-ES";

  // =========================
  // CÁLCULO CENTRALIZADO
  // =========================

  const pricing = getCartItemPricing({
    price: item?.price,
    discount,
  });

  const discountName = getDiscountName(pricing.discount?.name, language);

  // =========================
  // AGREGAR AL CARRITO
  // =========================

  const handleAdd = () => {
    if (!item?._id) return;

    addToCart({
      type: isCourse ? "course" : "formation",
      id: item._id,
      title: item.title,
      image: item.image,

      price: pricing.originalPrice,
      discount: pricing.discount,
    });

    setShowMsg(true);

    setTimeout(() => {
      setShowMsg(false);
    }, 2000);
  };

  if (!item) return null;

  return (
    <div className="international-card">
      <h3 className="card-title">{t.priceTitle}</h3>

      {/* NOMBRE DEL BONO */}

      {pricing.hasDiscount && (
        <p className="nombre-del-bono">
          🎉 {(discountName || "(BONO)").toUpperCase()} 🎉
        </p>
      )}

      {/* PRECIOS */}

      <div className="precio-contenedor">
        {pricing.hasDiscount && (
          <>
            <p className="precio-original">
              {formatPrice(pricing.originalPrice, CURRENCY, locale)}
            </p>

            <p className="etiqueta-descuento">
              {pricing.percentage > 0
                ? `-${pricing.percentage}%`
                : `-${formatPrice(pricing.savings, CURRENCY, locale)}`}
            </p>
          </>
        )}

        <p className="card-price">
          {formatPrice(pricing.finalPrice, CURRENCY, locale)}
        </p>
      </div>

      {/* BENEFICIOS */}

      <ul className="card-benefits">
        <li>🎥 {t.benefit_access}</li>
        <li>📄 {t.benefit_downloadable}</li>
        <li>🕒 {t.benefit_24hs}</li>
        <li>📬 {t.benefit_support}</li>
        <li>⏳ {t.benefit_duration}</li>
      </ul>

      <button type="button" className="add-to-cart-btn" onClick={handleAdd}>
        {t.addToCart}
      </button>

      {showMsg && (
        <div className="cart-feedback-msg">
          ✅ ¡{t.addedToCart || "Agregado al carrito"}!
        </div>
      )}
    </div>
  );
}
