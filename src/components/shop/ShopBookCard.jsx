// components/shop/ShopBookCard.jsx

import { Link } from "react-router-dom";

const shortText = (text, max = 160) => {
  const str = (text || "").trim();

  if (str.length <= max) return str;

  return str.slice(0, max).trim() + "…";
};

export default function ShopBookCard({ book, pricing, t, onAddToCart }) {
  const title = (book?.title || "").trim();
  const description = (book?.description || "").trim();
  const slug = book?.slug;

  const originalPrice = pricing?.originalPrice ?? (Number(book?.price) || 0);

  const finalPrice = pricing?.finalPrice ?? originalPrice;

  const hasDiscount = pricing?.hasDiscount || false;

  const discountPercentage = pricing?.discountPercentage || 0;

  const discountAmount = pricing?.discountAmount || 0;

  const discountName = pricing?.discountName || "";

  return (
    <article
      className={`shop-card shop-book-card ${
        hasDiscount ? "has-discount" : ""
      }`}
    >
      {/* PORTADA */}

      <div className="shop-img-wrap">
        <img
          src={book?.coverImage?.url || "/img/placeholder-book.jpg"}
          alt={title || "Libro"}
          loading="lazy"
        />

        {/* ETIQUETA DE DESCUENTO */}

        {hasDiscount && (
          <span className="shop-discount-badge">
            {discountPercentage > 0
              ? `-${discountPercentage}%`
              : `-€${discountAmount.toFixed(2)}`}
          </span>
        )}
      </div>

      <div className="shop-card-body">
        {/* TÍTULO */}

        <h2 className="shop-card-title">{title || "Sin título"}</h2>

        {/* DESCRIPCIÓN */}

        {description ? (
          <p className="shop-card-desc">{shortText(description, 160)}</p>
        ) : (
          <p className="shop-card-desc muted"> </p>
        )}

        {/* PRECIO */}

        <div className="shop-meta">
          <div className="shop-price">
            <span className="shop-meta-label">{t?.priceFrom}</span>

            {hasDiscount ? (
              <>
                <div className="shop-discount-prices">
                  <span className="shop-original-price">
                    €{originalPrice.toFixed(2)}
                  </span>

                  <span className="shop-meta-value shop-final-price">
                    €{finalPrice.toFixed(2)}
                  </span>
                </div>

                {discountName && (
                  <span className="shop-discount-name">{discountName}</span>
                )}
              </>
            ) : (
              <span className="shop-meta-value">
                €{originalPrice.toFixed(2)}
              </span>
            )}
          </div>
        </div>

        {/* BOTONES */}

        <div className="shop-actions shop-book-actions">
          <Link className="boton-secundario" to={`/tienda/libros/${slug}`}>
            {t?.viewBook || "Ver libro"}
          </Link>

          <button
            type="button"
            className="boton-principal"
            onClick={() => onAddToCart(book)}
          >
            {t?.addToCart || "Agregar al carrito"}
          </button>
        </div>
      </div>
    </article>
  );
}
