// src/pages/PagoEmbedPage.jsx

// src/pages/PagoEmbedPage.jsx

import { useEffect, useState } from "react";
import { Elements } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

import CheckoutForm from "../components/CheckoutForm/CheckoutForm";

import {
  crearPaymentIntent,
  calcularCarrito,
} from "../services/paymentService";

import { useCart } from "../context/CartContext";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";

import translations from "../i18n/translations";

import TermsCheckbox from "../components/common/TermsCheckbox/TermsCheckbox";
import EmptyState from "../components/EmptyState/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner/LoadingSpinner";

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

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

const PagoEmbedPage = () => {
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState(null);
  const [quoteRevision, setQuoteRevision] = useState(0);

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
  // TRADUCCIONES
  // =========================

  const extraTranslations = {
    es: {
      subtotal: "Subtotal",
      discounts: "Descuentos aplicados",
      checking: "Comprobando precios del carrito...",
      quoteError: "No pudimos comprobar los precios.",
      paymentError: "No se pudo preparar el pago.",
      retry: "Volver a intentar",
      freeOrder: "Este pedido es gratuito.",
      minimum: "El importe mínimo de pago es de 0,50 €.",
    },
    en: {
      subtotal: "Subtotal",
      discounts: "Applied discounts",
      checking: "Checking cart prices...",
      quoteError: "We could not verify the prices.",
      paymentError: "The payment could not be prepared.",
      retry: "Try again",
      freeOrder: "This order is free.",
      minimum: "The minimum payment amount is €0.50.",
    },
    fr: {
      subtotal: "Sous-total",
      discounts: "Réductions appliquées",
      checking: "Vérification des prix du panier...",
      quoteError: "Impossible de vérifier les prix.",
      paymentError: "Impossible de préparer le paiement.",
      retry: "Réessayer",
      freeOrder: "Cette commande est gratuite.",
      minimum: "Le montant minimum est de 0,50 €.",
    },
  };

  const extra = extraTranslations[language] || extraTranslations.es;

  // =========================
  // IDENTIFICAR CARRITO
  // =========================

  const cartKey = JSON.stringify({
    items: cart.map((item) => ({
      id: String(getCartItemId(item)),
      type: item.type,
    })),
    language,
    revision: quoteRevision,
  });

  const pricing = quote?.cartKey === cartKey ? quote.pricing : null;

  const pricingError =
    quoteError?.cartKey === cartKey ? quoteError.message : null;

  // =========================
  // CONSULTAR PRECIOS REALES
  // =========================

  useEffect(() => {
    let cancelled = false;

    setQuote(null);
    setQuoteError(null);
    setPayment(null);
    setPaymentError(null);

    setTermsAccepted(false);
    setPrivacyAccepted(false);

    const request = JSON.parse(cartKey);

    if (request.items.length === 0) return;

    const fetchPricing = async () => {
      try {
        const res = await calcularCarrito({
          items: request.items,
          language: request.language,
        });

        if (cancelled) return;

        if (!res.success || !Array.isArray(res.items)) {
          throw new Error("Respuesta de precios inválida");
        }

        setQuote({
          cartKey,
          pricing: res,
        });
      } catch (err) {
        if (cancelled) return;

        console.error("Error al comprobar precios:", err);

        setQuoteError({
          cartKey,
          message: err.response?.data?.error || true,
        });
      }
    };

    fetchPricing();

    return () => {
      cancelled = true;
    };
  }, [cartKey]);

  // =========================
  // TOTALES DEL BACKEND
  // =========================

  const subtotal = pricing?.subtotal ?? 0;
  const totalPrice = pricing?.total ?? 0;
  const totalSavings = pricing?.savings ?? 0;

  const hasDiscounts = totalSavings > 0;
  const isFreeOrder = pricing?.totalCents === 0;

  const belowMinimum =
    pricing && pricing.totalCents > 0 && pricing.totalCents < 50;

  const paymentKey = JSON.stringify({
    cartKey,
    items: pricing?.items || [],
  });

  const clientSecret =
    isAuthenticated && payment?.paymentKey === paymentKey
      ? payment.clientSecret
      : null;

  const currentPaymentError = paymentError?.paymentKey === paymentKey;

  // =========================
  // PREPARAR PAGO
  // =========================

  useEffect(() => {
    let cancelled = false;

    const canPreparePayment =
      isAuthenticated &&
      termsAccepted &&
      privacyAccepted &&
      pricing &&
      pricing.totalCents >= 50;

    if (!canPreparePayment) return;

    if (payment?.paymentKey === paymentKey) {
      return;
    }

    setPaymentError(null);

    const preparePayment = async () => {
      try {
        const itemsParaPago = pricing.items.map((item) => ({
          id: item.id,
          type: item.type,
          price: item.price,
          title: item.title,
        }));

        const res = await crearPaymentIntent({
          items: itemsParaPago,
          language,
        });

        if (cancelled) return;

        if (!res.clientSecret) {
          throw new Error("No se recibió clientSecret");
        }

        setPayment({
          paymentKey,
          clientSecret: res.clientSecret,
        });
      } catch (err) {
        if (cancelled) return;

        console.error("Error preparando pago:", err);

        // Si un precio cambió, volver a consultar
        if (
          err.response?.status === 409 &&
          err.response?.data?.code === "PRICE_CHANGED"
        ) {
          setPayment(null);

          setQuoteRevision((prev) => prev + 1);

          return;
        }

        setPaymentError({
          paymentKey,
        });
      }
    };

    preparePayment();

    return () => {
      cancelled = true;
    };
  }, [
    isAuthenticated,
    termsAccepted,
    privacyAccepted,
    pricing,
    paymentKey,
    language,
    payment,
  ]);

  // =========================
  // ACCIONES
  // =========================

  const handleRemoveItem = (indexToRemove) => {
    setCart((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const handleClearCart = () => {
    clearCart();
  };

  const handleRetry = () => {
    setQuoteRevision((prev) => prev + 1);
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

  const options = {
    clientSecret,

    appearance: {
      theme: "stripe",
    },

    locale: language || "es",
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

        {/* PRODUCTOS */}

        <ul className="cart-list">
          {cart.map((item, index) => {
            const title = getCartItemTitle(item, language);

            const image = getCartItemImage(item, language);

            // Buscar precio validado por el backend
            const itemPricing = pricing?.items.find(
              (product) =>
                product.type === item.type &&
                String(product.id) === String(getCartItemId(item))
            );

            const hasDiscount = itemPricing?.savings > 0;

            return (
              <li
                key={`${item.type}-${getCartItemId(item)}-${index}`}
                className="cart-item"
              >
                <img
                  src={image}
                  alt={title || "Producto"}
                  className="cart-item-img"
                />

                <div className="cart-item-info">
                  <h3 className="titulo-principal">{title}</h3>

                  {itemPricing ? (
                    hasDiscount ? (
                      <div className="precio-con-descuento">
                        <div className="cart-discount-prices">
                          <span className="precio-final">
                            {formatPrice(itemPricing.price, CURRENCY, lang)}
                          </span>

                          <span className="precio-original">
                            {formatPrice(
                              itemPricing.originalPrice,
                              CURRENCY,
                              lang
                            )}
                          </span>
                        </div>

                        <span className="nombre-descuento">
                          🎁 {itemPricing.discountName}{" "}
                          {itemPricing.discountPercentage > 0
                            ? `-${itemPricing.discountPercentage}%`
                            : `-${formatPrice(
                                itemPricing.savings,
                                CURRENCY,
                                lang
                              )}`}
                        </span>
                      </div>
                    ) : (
                      <p className="precio-normal">
                        {formatPrice(itemPricing.price, CURRENCY, lang)}
                      </p>
                    )
                  ) : (
                    <p className="cart-checking-price">
                      {pricingError ? extra.quoteError : extra.checking}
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

        {/* COMPROBACIÓN DE PRECIOS */}

        {!pricing && !pricingError && (
          <div className="cart-pricing-loading">
            <LoadingSpinner />

            <p>{extra.checking}</p>
          </div>
        )}

        {pricingError && (
          <div className="cart-pricing-error">
            <p>{extra.quoteError}</p>

            {typeof pricingError === "string" && <p>{pricingError}</p>}

            <button
              type="button"
              className="boton-secundario"
              onClick={handleRetry}
            >
              {extra.retry}
            </button>
          </div>
        )}

        {/* RESUMEN */}

        {pricing && (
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
        )}

        {/* VACIAR CARRITO */}

        <div className="cart-buttons">
          <button
            type="button"
            onClick={handleClearCart}
            className="boton-secundario"
          >
            {t.clear || "Vaciar carrito"}
          </button>
        </div>

        {/* AUTENTICACIÓN */}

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
          pricing && (
            <>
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

              {/* PAGO */}

              {termsAccepted && privacyAccepted && (
                <div className="payment-form-section">
                  {isFreeOrder ? (
                    <p>{extra.freeOrder}</p>
                  ) : belowMinimum ? (
                    <p className="terms-warning">{extra.minimum}</p>
                  ) : currentPaymentError ? (
                    <>
                      <p className="terms-warning">{extra.paymentError}</p>

                      <button
                        type="button"
                        className="boton-secundario"
                        onClick={handleRetry}
                      >
                        {extra.retry}
                      </button>
                    </>
                  ) : !clientSecret ? (
                    <p>
                      {t.loadingPayment || "Cargando formulario de pago..."}
                    </p>
                  ) : (
                    <Elements
                      key={clientSecret}
                      options={options}
                      stripe={stripePromise}
                    >
                      <CheckoutForm />
                    </Elements>
                  )}
                </div>
              )}
            </>
          )
        )}
      </div>
    </>
  );
};

export default PagoEmbedPage;
