// pages/PagoExitoso.jsx

import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useLanguage } from "../context/LanguageContext";

import {
  confirmarCompraStripe,
  confirmarCompraConPaymentIntent,
} from "../services/paymentService";

import LoadingSpinner from "../components/LoadingSpinner/LoadingSpinner";

import "../styles/pages/PagoExitoso.css";

import { Helmet } from "react-helmet";

const texts = {
  es: {
    processing: "Procesando tu compra...",

    success: "¡Gracias por tu compra!",

    successDetail:
      "Ya podés acceder a tu contenido desde la sección Mis Cursos.",

    pending: "Tu pago está siendo procesado.",

    pendingDetail:
      "Todavía no hemos recibido la confirmación definitiva del pago.",

    error: "No pudimos confirmar tu compra en este momento.",

    errorDetail:
      "Podés volver a comprobar el estado de tu pago. No realices otro pago sin verificar el anterior.",

    noPayment: "No se detectó ningún intento de pago.",

    retry: "Comprobar nuevamente",

    loginRequired: "Iniciá sesión para consultar tu compra.",

    login: "Iniciar sesión",
  },

  en: {
    processing: "Processing your purchase...",

    success: "Thank you for your purchase!",

    successDetail:
      "You can now access your content from the My Courses section.",

    pending: "Your payment is being processed.",

    pendingDetail: "We have not yet received final payment confirmation.",

    error: "We could not confirm your purchase at this time.",

    errorDetail:
      "You can check your payment status again. Do not make another payment before checking the previous one.",

    noPayment: "No payment attempt was detected.",

    retry: "Check again",

    loginRequired: "Log in to check your purchase.",

    login: "Log in",
  },

  fr: {
    processing: "Traitement de votre achat...",

    success: "Merci pour votre achat !",

    successDetail:
      "Vous pouvez maintenant accéder à votre contenu depuis la rubrique Mes cours.",

    pending: "Votre paiement est en cours de traitement.",

    pendingDetail:
      "Nous n'avons pas encore reçu la confirmation définitive du paiement.",

    error: "Nous n'avons pas pu confirmer votre achat pour le moment.",

    errorDetail:
      "Vous pouvez vérifier à nouveau votre paiement. Ne payez pas une seconde fois sans vérifier le premier paiement.",

    noPayment: "Aucune tentative de paiement détectée.",

    retry: "Vérifier à nouveau",

    loginRequired: "Connectez-vous pour consulter votre achat.",

    login: "Se connecter",
  },
};

export default function PagoExitoso() {
  const [searchParams] = useSearchParams();

  const { isAuthenticated } = useAuth();
  const { setCart } = useCart();
  const { language } = useLanguage();

  const t = texts[language] || texts.es;

  const [status, setStatus] = useState("loading");
  const [retry, setRetry] = useState(0);

  const sessionId = searchParams.get("session_id");

  const paymentIntentId = searchParams.get("payment_intent");

  useEffect(() => {
    if (!isAuthenticated) return;

    let cancelled = false;

    const confirmarCompra = async () => {
      if (!sessionId && !paymentIntentId) {
        setStatus("missing");
        return;
      }

      setStatus("loading");

      try {
        const res = sessionId
          ? await confirmarCompraStripe(sessionId)
          : await confirmarCompraConPaymentIntent(paymentIntentId);

        if (cancelled) return;

        if (res.success) {
          setCart([]);
          setStatus("success");

          return;
        }

        if (res.pending) {
          setStatus("pending");

          return;
        }

        setStatus("error");
      } catch (err) {
        if (cancelled) return;

        console.error("Error al confirmar compra:", err);

        setStatus("error");
      }
    };

    confirmarCompra();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, sessionId, paymentIntentId, retry, setCart]);

  const handleRetry = () => {
    setRetry((prev) => prev + 1);
  };

  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="pago-exitoso-container">
        <div className="mensaje-box">
          {!isAuthenticated ? (
            <>
              <h1 className="titulo">{t.loginRequired}</h1>

              <Link to="/login" className="boton-secundario">
                {t.login}
              </Link>
            </>
          ) : status === "loading" ? (
            <>
              <LoadingSpinner />

              <h1 className="titulo">{t.processing}</h1>
            </>
          ) : status === "success" ? (
            <>
              <h1 className="titulo">{t.success}</h1>

              <p className="detalle">{t.successDetail}</p>
            </>
          ) : status === "missing" ? (
            <h1 className="titulo">{t.noPayment}</h1>
          ) : (
            <>
              <h1 className="titulo">
                {status === "pending" ? t.pending : t.error}
              </h1>

              <p className="detalle">
                {status === "pending" ? t.pendingDetail : t.errorDetail}
              </p>

              <button
                type="button"
                className="boton-secundario"
                onClick={handleRetry}
              >
                {t.retry}
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
