// pages/BookDetail.jsx

// pages/BookDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import "../styles/pages/BookDetail.css";

import LoadingSpinner from "../components/LoadingSpinner/LoadingSpinner";
import EmptyState from "../components/EmptyState/EmptyState";
import { useCart } from "../context/CartContext";
import { useLanguage } from "../context/LanguageContext";
import translations from "../i18n/translations";

import { getBookBySlug } from "../services/bookService";
import { getActiveDiscounts } from "../services/discountService";
import getBookDiscount from "../utils/getBookDiscount";

export default function BookDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { language } = useLanguage();

  const t =
    translations.bookDetail?.[language] || translations.bookDetail?.es || {};

  const tShop = translations.shop?.[language] || translations.shop?.es || {};

  const [book, setBook] = useState(null);
  const [discounts, setDiscounts] = useState([]);
  const [loading, setLoading] = useState(true);

  // =========================
  // CARGAR LIBRO Y BONOS
  // =========================

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchData = async () => {
      setLoading(true);
      setBook(null);
      setDiscounts([]);

      try {
        const [bookData, discountData] = await Promise.all([
          getBookBySlug(slug),

          getActiveDiscounts().catch((err) => {
            console.error("❌ Error al obtener bonos activos:", err);

            return [];
          }),
        ]);

        if (cancelled) return;

        setBook(bookData || null);

        setDiscounts(Array.isArray(discountData) ? discountData : []);
      } catch (err) {
        if (cancelled) return;

        console.error("❌ Error getBookBySlug:", err);

        setBook(null);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  // =========================
  // DATOS DEL LIBRO
  // =========================

  const cover = book?.coverImage?.url || "/img/placeholder-book.jpg";

  const title = (book?.title || "").trim();
  const description = (book?.description || "").trim();

  const bookLang = book?.language || "es";

  const bookLangLabel = t?.langName?.[bookLang] || bookLang.toUpperCase();

  // =========================
  // CALCULAR DESCUENTO
  // =========================

  const pricing = book
    ? getBookDiscount(book, discounts, language)
    : {
        originalPrice: 0,
        finalPrice: 0,
        hasDiscount: false,
        discountId: null,
        discountName: "",
        discountPercentage: 0,
        discountAmount: 0,
      };

  const {
    originalPrice,
    finalPrice,
    hasDiscount,
    discountName,
    discountPercentage,
    discountAmount,
  } = pricing;

  // Traducción del ahorro
  const savingsLabel =
    t?.savings ||
    {
      es: "Ahorrás",
      en: "You save",
      fr: "Vous économisez",
    }[language] ||
    "Ahorrás";

  // =========================
  // SEO
  // =========================

  const seoTitle = useMemo(() => {
    const base = title || t?.fallbackTitle || "Libro";

    return `${base} | CircusCoach`;
  }, [title, t]);

  const seoDesc = useMemo(() => {
    const base = description || t?.fallbackDesc || "";

    return base.replace(/\n/g, " ").slice(0, 155);
  }, [description, t]);

  // =========================
  // AGREGAR AL CARRITO
  // =========================

  const handleAddToCart = () => {
    if (!book?._id) return;

    const currentPricing = getBookDiscount(book, discounts, language);

    addToCart({
      type: "book",
      id: book._id,
      title: book.title,
      image: book.coverImage?.url || "",

      price: currentPricing.originalPrice,
      discount: currentPricing.discount,
    });

    navigate("/pago-embed");
  };

  return (
    <main className="book-detail-page">
      <Helmet>
        <title>{seoTitle}</title>

        <meta name="description" content={seoDesc} />
      </Helmet>

      {loading ? (
        <div className="book-detail-loading">
          <LoadingSpinner />

          <p className="texto">{t?.loading || "Cargando libro..."}</p>
        </div>
      ) : !book ? (
        <div className="book-detail-empty">
          <EmptyState
            title={t?.notFoundTitle || "No encontramos este libro"}
            subtitle={
              t?.notFoundSubtitle ||
              "Es posible que haya sido removido o que el enlace esté mal."
            }
          />
        </div>
      ) : (
        <section className="book-detail-container">
          {/* VOLVER */}

          <button
            type="button"
            className="book-back-btn"
            onClick={() => navigate(-1)}
            aria-label={t?.back || "Volver"}
          >
            <span className="book-back-icon" aria-hidden="true">
              ←
            </span>

            <span className="book-back-text">{t?.back || "Volver"}</span>
          </button>

          <div className="book-detail-grid">
            {/* =========================
                PORTADA Y PRECIO
               ========================= */}

            <aside
              className={`book-cover-card ${hasDiscount ? "has-discount" : ""}`}
            >
              <div className="book-cover-wrap">
                <img
                  src={cover}
                  alt={title || "Libro"}
                  className="book-cover-img"
                  loading="lazy"
                  decoding="async"
                />

                {/* ETIQUETA DE DESCUENTO */}

                {hasDiscount && (
                  <span className="book-discount-badge">
                    {discountPercentage > 0
                      ? `-${discountPercentage}%`
                      : `-€${discountAmount.toFixed(2)}`}
                  </span>
                )}
              </div>

              <div className="book-price-box">
                {/* NOMBRE DE LA PROMOCIÓN */}

                {hasDiscount && discountName && (
                  <div className="book-discount-name">{discountName}</div>
                )}

                {/* PRECIO */}

                <div className="book-price-row">
                  <span className="book-price-label">
                    {tShop?.priceFrom || "Precio"}
                  </span>

                  {hasDiscount ? (
                    <div className="book-discount-prices">
                      <span className="book-original-price">
                        €{originalPrice.toFixed(2)}
                      </span>

                      <span className="book-price-value book-final-price">
                        €{finalPrice.toFixed(2)}
                      </span>
                    </div>
                  ) : (
                    <span className="book-price-value">
                      €{originalPrice.toFixed(2)}
                    </span>
                  )}
                </div>

                {/* AHORRO */}

                {hasDiscount && (
                  <div className="book-discount-saving">
                    {savingsLabel} €{discountAmount.toFixed(2)}
                  </div>
                )}

                {/* IDIOMA DEL LIBRO */}

                <div className="book-price-row">
                  <span className="book-price-label">
                    {t?.languageLabel || "Idioma"}
                  </span>

                  <span className="book-price-value">{bookLangLabel}</span>
                </div>

                {/* AGREGAR AL CARRITO */}

                <button
                  type="button"
                  className="boton-principal book-cta"
                  onClick={handleAddToCart}
                >
                  {tShop?.addToCart || "Agregar al carrito"}
                </button>

                <p className="book-note">
                  {t?.note ||
                    "El PDF se habilita en “Mis cursos” una vez que se confirma la compra."}
                </p>
              </div>
            </aside>

            {/* =========================
                CONTENIDO DEL LIBRO
               ========================= */}

            <article className="book-info-card">
              <h1 className="titulo-principal book-title">
                {title || t?.fallbackTitle || "Libro"}
              </h1>

              {description ? (
                <div className="book-description texto">
                  {description
                    .split("\n")
                    .filter(Boolean)
                    .map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                </div>
              ) : (
                <p className="texto muted">
                  {t?.noDescription ||
                    "Este libro todavía no tiene descripción."}
                </p>
              )}

              {/* INFORMACIÓN ÚTIL */}

              <div className="book-details-box">
                <h2 className="book-section-title">
                  {t?.includesTitle || "Qué incluye"}
                </h2>

                <ul className="book-bullets">
                  <li>
                    {t?.includes1 || "Acceso al eBook dentro de la plataforma."}
                  </li>

                  <li>
                    {t?.includes2 ||
                      "Opción de descarga del PDF una vez comprado."}
                  </li>

                  <li>
                    {t?.includes3 ||
                      "Acceso inmediato tras confirmación del pago."}
                  </li>
                </ul>

                <h2 className="book-section-title">
                  {t?.howWorksTitle || "Cómo funciona"}
                </h2>

                <ol className="book-steps">
                  <li>
                    {t?.how1 ||
                      "Comprás el libro desde la tienda o el carrito."}
                  </li>

                  <li>
                    {t?.how2 || "Se registra automáticamente en tu cuenta."}
                  </li>

                  <li>
                    {t?.how3 ||
                      "Lo encontrás en “Mis cursos” para verlo o descargarlo."}
                  </li>
                </ol>

                <div className="book-soft-warning">
                  <strong>{t?.privacyTitle || "Nota"}</strong>

                  <p>
                    {t?.privacyText ||
                      "Por seguridad, el enlace del PDF no se muestra públicamente hasta que el libro esté comprado."}
                  </p>
                </div>
              </div>
            </article>
          </div>
        </section>
      )}
    </main>
  );
}
