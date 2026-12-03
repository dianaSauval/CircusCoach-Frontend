// components/CheckoutForm/CheckoutForm.jsx

import {
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";

const CheckoutForm = () => {
  const stripe = useStripe();
  const elements = useElements();

  const navigate = useNavigate();

  const { language } = useLanguage();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const texts = {
    es: {
      pay: "Pagar",
      processing: "Procesando...",
      paymentFailed: "El pago no se completó correctamente.",
      unexpectedError: "Ocurrió un error inesperado.",
    },

    en: {
      pay: "Pay",
      processing: "Processing...",
      paymentFailed: "The payment was not completed successfully.",
      unexpectedError: "An unexpected error occurred.",
    },

    fr: {
      pay: "Payer",
      processing: "Traitement en cours...",
      paymentFailed: "Le paiement n'a pas été effectué correctement.",
      unexpectedError: "Une erreur inattendue s'est produite.",
    },
  };

  const t = texts[language] || texts.es;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!stripe || !elements || isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const { error: stripeError, paymentIntent } = await stripe.confirmPayment(
        {
          elements,

          confirmParams: {
            return_url: `${window.location.origin}/pago-exitoso`,
          },

          redirect: "if_required",
        }
      );

      if (stripeError) {
        setError(stripeError.message || t.paymentFailed);

        return;
      }

      if (
        paymentIntent?.status === "succeeded" ||
        paymentIntent?.status === "processing"
      ) {
        navigate(`/pago-exitoso?payment_intent=${paymentIntent.id}`, {
          replace: true,
        });

        return;
      }

      setError(t.paymentFailed);
    } catch (err) {
      console.error("Error en el pago:", err);

      setError(t.unexpectedError);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <PaymentElement />

      {error && <p className="terms-warning">{error}</p>}

      <button
        className="boton-secundario"
        type="submit"
        disabled={!stripe || !elements || isLoading}
      >
        {isLoading ? t.processing : t.pay}
      </button>
    </form>
  );
};

export default CheckoutForm;
