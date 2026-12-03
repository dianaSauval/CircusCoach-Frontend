// src/pages/PagoEmbedPage.jsx

import { useEffect, useState } from "react";
import { Elements } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

import CheckoutForm from "../components/CheckoutForm/CheckoutForm";
import { crearPaymentIntent } from "../services/paymentService";

import { useCart } from "../context/CartContext";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";

import translations from "../i18n/translations";

import TermsCheckbox from "../components/common/TermsCheckbox/TermsCheckbox";
import EmptyState from "../components/EmptyState/EmptyState";

import "../styles/pages/PagoEmbedPage.css";

import { FaTrash } from "react-icons/fa";
import { Helmet } from "react-helmet";
import { Link } from "react-router-dom";

import { formatPrice } from "../utils/formatPrice";

import {
  getCartItemTitle,
  getCartItemImage,
  getCartItemId,
} from "../utils/cartItemView";

import { getCartItemPricing, getDiscountName } from "../utils/cartPricing";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

const PagoEmbedPage = () => {
  const [payment, setPayment] = useState(null);
  const [paymentError, setPaymentError] = useState(null);

  const [termsAccepted, setTermsAccepted] = useState(false);

  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const { cart, cartCount, setCart, clearCart } = useCart();

  const { isAuthenticated } = useAuth();
  const { language } = useLanguage();

  const t = translations.cart?.[language] || translations.cart?.es || {};

  const CURRENCY = "EUR";

  const localeMap = {
    es: "es-ES",
    en: "en-GB",
    fr: "fr-FR",
  };

  const lang = localeMap[language] || "es-ES";

  // =========================
  // TRADUCCIONES NUEVAS
  // =========================

  const extraTranslations = {
    es: {
      subtotal: "Subtotal",
      discounts: "Descuentos aplicados",
      paymentError: "No se pudo cargar el formulario de pago.",
    },
    en: {
      subtotal: "Subtotal",
      discounts: "Applied discounts",
      paymentError: "The payment form could not be loaded.",
    },
    fr: {
      subtotal: "Sous-total",
      discounts: "Réductions appliquées",
      paymentError: "Impossible de charger le formulaire de paiement.",
    },
  };

  const extra = extraTranslations[language] || extraTranslations.es;

  // =========================
  // PRECIOS CENTRALIZADOS
  // =========================

  const totals = cart.reduce(
    (acc, item) => {
      const pricing = getCartItemPricing(item);

      acc.originalCents += Math.round(pricing.originalPrice * 100);

      acc.finalCents += Math.round(pricing.finalPrice * 100);

      return acc;
    },
    {
      originalCents: 0,
      finalCents: 0,
    }
  );

  const subtotal = totals.originalCents / 100;
  const totalPrice = totals.finalCents / 100;

  const totalSavings = (totals.originalCents - totals.finalCents) / 100;

  const hasDiscounts = totalSavings > 0;

  // Identificar el carrito actual
  const cartKey = JSON.stringify({
    cart,
    language,
  });

  // Evitar mostrar un PaymentIntent anterior
  const clientSecret =
    isAuthenticated && payment?.cartKey === cartKey
      ? payment.clientSecret
      : null;

  const currentPaymentError = paymentError?.cartKey === cartKey;

  // =========================
  // STRIPE PAYMENT INTENT
  // =========================

  useEffect(() => {
    let cancelled = false;

    setPayment(null);
    setPaymentError(null);

    const obtenerClientSecret = async () => {
      try {
        const itemsParaPago = cart.map((item) => {
          const pricing = getCartItemPricing(item);

          return {
            id: getCartItemId(item),
            type: item.type,

            price: pricing.finalPrice,

            title: getCartItemTitle(item, language),
          };
        });

        const res = await crearPaymentIntent({
          items: itemsParaPago,
          language,
        });

        if (cancelled) return;

        if (!res?.clientSecret) {
          throw new Error("No se recibió clientSecret");
        }

        setPayment({
          cartKey,
          clientSecret: res.clientSecret,
        });
      } catch (err) {
        if (cancelled) return;

        console.error("Error al obtener clientSecret:", err);

        setPaymentError({ cartKey });
      }
    };

    if (cart.length > 0 && isAuthenticated) {
      obtenerClientSecret();
    }

    return () => {
      cancelled = true;
    };
  }, [cart, cartKey, language, isAuthenticated]);

  // =========================
  // ACCIONES DEL CARRITO
  // =========================

  const handleRemoveItem = (indexToRemove) => {
    setCart((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const handleClearCart = () => {
    clearCart();
  };

  const appearance = {
    theme: "stripe",
  };

  const options = {
    clientSecret,
    appearance,
    locale: language || "es",
  };

  const handleOpenTermsInline = () => {
    setTimeout(() => {
      const el = document.getElementById("terms-box");

      if (el) {
        el.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 0);
  };

  // =========================
  // CARRITO VACÍO
  // =========================

  if (cartCount === 0) {
    return (
      <div className="empty-wrapper-carrito">
        <EmptyState title={t.emptyTitle} subtitle={t.emptySubtitle} />
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="cart-page-container">
        <h1>{t.title}</h1>

        {/* =========================
            PRODUCTOS
           ========================= */}

        <ul className="cart-list">
          {cart.map((item, index) => {
            const title = getCartItemTitle(item, language);

            const image = getCartItemImage(item, language);

            const pricing = getCartItemPricing(item);

            const discountName = getDiscountName(
              pricing.discount?.name,
              language
            );

            const discountLabel =
              pricing.percentage > 0
                ? `-${pricing.percentage}%`
                : `-${formatPrice(pricing.savings, CURRENCY, lang)}`;

            return (
              <li key={index} className="cart-item">
                <img
                  src={image}
                  alt={title || "Producto"}
                  className="cart-item-img"
                />

                <div className="cart-item-info">
                  <h3 className="titulo-principal">{title}</h3>

                  {/* PRECIO CON DESCUENTO */}

                  {pricing.hasDiscount ? (
                    <div className="precio-con-descuento">
                      <div className="cart-discount-prices">
                        <span className="precio-final">
                          {formatPrice(pricing.finalPrice, CURRENCY, lang)}
                        </span>

                        <span className="precio-original">
                          {formatPrice(pricing.originalPrice, CURRENCY, lang)}
                        </span>
                      </div>

                      <span className="nombre-descuento">
                        🎁 {discountName} {discountLabel}
                      </span>
                    </div>
                  ) : (
                    <p className="precio-normal">
                      {formatPrice(pricing.originalPrice, CURRENCY, lang)}
                    </p>
                  )}

                  <button
                    type="button"
                    className="boton-eliminar small"
                    onClick={() => handleRemoveItem(index)}
                  >
                    <FaTrash /> {t.remove || "Eliminar"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {/* =========================
            RESUMEN DEL CARRITO
           ========================= */}

        <div
          className={`cart-summary ${
            hasDiscounts ? "cart-summary-discounted" : ""
          }`}
        >
          {hasDiscounts && (
            <>
              <div className="cart-summary-row">
                <span>{t.subtotal || extra.subtotal}</span>

                <span>{formatPrice(subtotal, CURRENCY, lang)}</span>
              </div>

              <div className="cart-summary-row cart-summary-savings">
                <span>{t.discounts || extra.discounts}</span>

                <span>-{formatPrice(totalSavings, CURRENCY, lang)}</span>
              </div>
            </>
          )}

          <div className="cart-summary-row cart-summary-total">
            <p className="label-formulario">{t.total || "Total"}:</p>

            <p className="texto">{formatPrice(totalPrice, CURRENCY, lang)}</p>
          </div>
        </div>

        {/* =========================
            AUTENTICACIÓN
           ========================= */}

        {!isAuthenticated ? (
          <EmptyState
            title={t.loginRequiredTitle}
            subtitle={t.loginRequiredText}
          >
            <Link to="/login" className="boton-ghost">
              {t.loginCta}
            </Link>

            <Link to="/register" className="boton-secundario">
              {t.registerCta}
            </Link>
          </EmptyState>
        ) : (
          <>
            {/* TÉRMINOS Y PRIVACIDAD */}

            <TermsCheckbox
              checkedTerms={termsAccepted}
              onChangeTerms={(e) => setTermsAccepted(e.target.checked)}
              checkedPrivacy={privacyAccepted}
              onChangePrivacy={(e) => setPrivacyAccepted(e.target.checked)}
              language={language}
              onOpenTermsModal={handleOpenTermsInline}
              termsUrl="/terminos"
              privacyUrl="/privacidad"
            />

            {(!termsAccepted || !privacyAccepted) && (
              <p className="terms-warning">
                {t.acceptTermsWarning ||
                  "Debes aceptar los términos y la privacidad para continuar."}
              </p>
            )}

            <div className="cart-buttons">
              <button
                type="button"
                onClick={handleClearCart}
                className="boton-secundario"
              >
                {t.clear || "Vaciar carrito"}
              </button>
            </div>

            {/* =========================
                FORMULARIO DE PAGO
               ========================= */}

            <div className="payment-form-section">
              {currentPaymentError ? (
                <p className="terms-warning">{extra.paymentError}</p>
              ) : (
                !clientSecret && (
                  <p>{t.loadingPayment || "Cargando formulario de pago..."}</p>
                )
              )}

              {clientSecret && termsAccepted && privacyAccepted && (
                <Elements
                  key={clientSecret}
                  options={options}
                  stripe={stripePromise}
                >
                  <CheckoutForm />
                </Elements>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default PagoEmbedPage;
