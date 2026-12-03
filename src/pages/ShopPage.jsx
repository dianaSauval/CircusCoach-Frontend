// pages/ShopPage.jsx

import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { useLanguage } from "../context/LanguageContext";
import translations from "../i18n/translations";

import { getAllPhysicalProducts } from "../services/physicalProductService";
import { getBooks } from "../services/bookService";
import { getActiveDiscounts } from "../services/discountService";

import LoadingSpinner from "../components/LoadingSpinner/LoadingSpinner";
import EmptyState from "../components/EmptyState/EmptyState";

import { useCart } from "../context/CartContext";
import getBookDiscount from "../utils/getBookDiscount";

import ShopProductCard from "../components/shop/ShopProductCard";
import ShopBookCard from "../components/shop/ShopBookCard";

import "../styles/pages/ShopPage.css";

export default function ShopPage() {
  const { language } = useLanguage();
  const { addToCart } = useCart();

  const t = translations.shop?.[language] || translations.shop?.es;

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [books, setBooks] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(true);

  const [discounts, setDiscounts] = useState([]);
  const [loadingDiscounts, setLoadingDiscounts] = useState(true);

  // =========================
  // CARGAR LIBROS
  // =========================

  const fetchBooks = async () => {
    try {
      setLoadingBooks(true);

      const data = await getBooks();

      setBooks(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("❌ Error getBooks:", err);
      setBooks([]);
    } finally {
      setLoadingBooks(false);
    }
  };

  // =========================
  // CARGAR PRODUCTOS FÍSICOS
  // =========================

  const fetchProducts = async () => {
    try {
      setLoading(true);

      const data = await getAllPhysicalProducts();

      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("❌ Error getAllPhysicalProducts:", err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  // =========================
  // CARGAR BONOS ACTIVOS
  // =========================

  const fetchDiscounts = async () => {
    try {
      setLoadingDiscounts(true);

      const data = await getActiveDiscounts();

      console.log("🎁 Bonos activos recibidos:", data);

      setDiscounts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("❌ Error getActiveDiscounts:", err);
      setDiscounts([]);
    } finally {
      setLoadingDiscounts(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchBooks();
    fetchDiscounts();
  }, []);

  // =========================
  // AGREGAR LIBRO AL CARRITO
  // =========================

  const handleAddBook = (book) => {
    const pricing = getBookDiscount(book, discounts, language);

    addToCart({
      type: "book",
      id: book._id,
      title: book.title,
      image: book.coverImage?.url || "",

      price: pricing.originalPrice,
      discount: pricing.discount,
    });
  };

  const hasProducts = products.length > 0;

  const seoTitle = useMemo(() => {
    const base = t?.title || "Tienda";

    return `${base} | CircusCoach`;
  }, [t]);

  return (
    <main className="shop-page">
      <Helmet>
        <title>{seoTitle}</title>

        <meta
          name="description"
          content={(t?.intro || "").replace(/\n/g, " ").slice(0, 155)}
        />
      </Helmet>

      {/* =========================
          📚 HERO + LIBROS
         ========================= */}

      <section className="shop-books-wrap">
        <section className="shop-content shop-books">
          {/* HERO */}

          <section className="shop-hero">
            <h1 className="titulo-principal">{t?.title}</h1>

            <p className="shop-intro texto">
              {(t?.intro || "")
                .split("\n")
                .filter(Boolean)
                .map((p, idx) => (
                  <span key={idx}>
                    {p}
                    <br />
                    <br />
                  </span>
                ))}
            </p>
          </section>

          {/* LIBROS */}

          <h2 className="titulo-principal shop-books-title">
            {t?.booksTitle || "Libros"}
          </h2>

          <p className="texto shop-books-subtitle">
            {t?.booksSubtitle || "eBooks en PDF para ver online o descargar."}
          </p>

          {loadingBooks || loadingDiscounts ? (
            <div className="shop-loading">
              <LoadingSpinner />

              <p className="texto">{t?.loadingBooks || "Cargando libros..."}</p>
            </div>
          ) : books.length === 0 ? (
            <div className="shop-empty">
              <EmptyState
                title={
                  t?.booksEmptyTitle || "Todavía no hay libros disponibles"
                }
                subtitle={
                  t?.booksEmptySubtitle ||
                  "Próximamente habrá nuevos títulos disponibles. Revisá esta sección más adelante."
                }
              />
            </div>
          ) : (
            <div className="shop-grid">
              {books.map((book) => {
                const pricing = getBookDiscount(book, discounts, language);
                console.log("📚 Libro:", book);
                console.log("🎁 Bonos disponibles:", discounts);
                console.log("💰 Precio calculado:", pricing);
                return (
                  <ShopBookCard
                    key={book._id}
                    book={book}
                    pricing={pricing}
                    t={t}
                    onAddToCart={handleAddBook}
                  />
                );
              })}
            </div>
          )}
        </section>
      </section>

      {/* =========================
          🛍️ PRODUCTOS FÍSICOS
         ========================= */}

      <section className="shop-physical-wrap">
        <div className="shop-physical-inner">
          <section className="shop-content shop-physical">
            {loading ? (
              <div className="shop-loading">
                <LoadingSpinner />

                <p className="texto">{t?.loading}</p>
              </div>
            ) : !hasProducts ? (
              <div className="shop-empty">
                <EmptyState title={t?.emptyTitle} subtitle={t?.emptySubtitle} />
              </div>
            ) : (
              <div className="shop-grid">
                {products.map((p) => (
                  <ShopProductCard
                    key={p._id}
                    product={p}
                    language={language}
                    t={t}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
