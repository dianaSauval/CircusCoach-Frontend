import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet";
import { getSales, sendSaleEmail } from "../../services/salesService";
import LoadingSpinner from "../../components/LoadingSpinner/LoadingSpinner";
import "../../styles/admin/ManageSales.css";

// =========================
// UTILIDADES
// =========================

const PRODUCT_TYPES = {
  book: "Libro",
  course: "Curso",
  formation: "Formación",
};

const formatMoney = (cents, currency = "eur") => {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format((cents || 0) / 100);
};

const formatDate = (date) => {
  if (!date) return "Sin fecha";

  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(date));
};

const getCustomerName = (customer) => {
  return (
    `${customer?.name || ""} ${customer?.surname || ""}`.trim() ||
    "Usuario no disponible"
  );
};

const getEnvironmentLabel = (isTest) => {
  if (isTest === true) return "Prueba";
  if (isTest === false) return "Real";
  return "Sin clasificar";
};

const normalizeText = (value) => {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
};

// =========================
// EXPORTAR CSV
// =========================

const escapeCSV = (value) => {
  let text = String(value ?? "");

  // Evitar que Excel interprete datos como fórmulas.
  if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
};

const exportSalesCSV = (sales) => {
  const headers = [
    "ID de venta",
    "Fecha",
    "Nombre",
    "Apellido",
    "Email",
    "Productos",
    "Cantidad",
    "Precio original",
    "Descuento",
    "Total pagado",
    "Moneda",
    "Entorno",
    "Estado",
    "PaymentIntent",
  ];

  const rows = sales.map((sale) => [
    sale._id,
    formatDate(sale.paidAt),
    sale.customer?.name,
    sale.customer?.surname,
    sale.customer?.email,
    sale.items.map((item) => item.title).join(" | "),
    sale.items.reduce((sum, item) => sum + (item.qty || 1), 0),
    ((sale.subtotalCents || 0) / 100).toFixed(2).replace(".", ","),
    ((sale.savingsCents || 0) / 100).toFixed(2).replace(".", ","),
    ((sale.totalCents || 0) / 100).toFixed(2).replace(".", ","),
    sale.currency?.toUpperCase(),
    getEnvironmentLabel(sale.isTest),
    "Pagado",
    sale.paymentIntentId,
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCSV).join(";"))
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;

  link.download = `circuscoach-ventas-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
};

// =========================
// COMPONENTE PRINCIPAL
// =========================

export default function ManageSales() {
  const [sales, setSales] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filtros
  const [environment, setEnvironment] = useState("real");
  const [search, setSearch] = useState("");
  const [productType, setProductType] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  // =========================
  // CARGAR VENTAS
  // =========================

  useEffect(() => {
    let cancelled = false;

    const fetchSales = async () => {
      setLoading(true);
      setError("");
      setSelectedSale(null);
      setSales([]);

      try {
        const data = await getSales(environment);

        if (cancelled) return;

        setSales(Array.isArray(data.sales) ? data.sales : []);
      } catch (err) {
        if (cancelled) return;

        console.error("Error cargando ventas:", err);

        setSales([]);
        setError("No se pudo cargar el historial de ventas.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSales();

    return () => {
      cancelled = true;
    };
  }, [environment, refreshKey]);

  // =========================
  // FILTRAR VENTAS
  // =========================

  const filteredSales = useMemo(() => {
    const normalizedSearch = normalizeText(search);

    return sales.filter((sale) => {
      const customer = sale.customer || {};

      const searchableText = normalizeText(
        [
          customer.name,
          customer.surname,
          customer.email,
          sale._id,
          sale.paymentIntentId,
          ...sale.items.map((item) => item.title),
        ].join(" ")
      );

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);

      const matchesType =
        productType === "all" ||
        sale.items.some((item) => item.type === productType);

      const paidDate = sale.paidAt ? new Date(sale.paidAt) : null;

      const matchesFrom =
        !dateFrom || (paidDate && paidDate >= new Date(`${dateFrom}T00:00:00`));

      const matchesTo =
        !dateTo || (paidDate && paidDate <= new Date(`${dateTo}T23:59:59.999`));

      return matchesSearch && matchesType && matchesFrom && matchesTo;
    });
  }, [sales, search, productType, dateFrom, dateTo]);

  // =========================
  // ESTADÍSTICAS
  // =========================

  const summary = useMemo(() => {
    const totalsByCurrency = {};

    let totalItems = 0;

    for (const sale of filteredSales) {
      const currency = sale.currency || "eur";

      if (!totalsByCurrency[currency]) {
        totalsByCurrency[currency] = {
          total: 0,
          savings: 0,
        };
      }

      totalsByCurrency[currency].total += sale.totalCents || 0;

      totalsByCurrency[currency].savings += sale.savingsCents || 0;

      totalItems += sale.items.reduce((sum, item) => sum + (item.qty || 1), 0);
    }

    return {
      totalSales: filteredSales.length,
      totalItems,
      totalsByCurrency,
    };
  }, [filteredSales]);

  const resetFilters = () => {
    setSearch("");
    setProductType("all");
    setDateFrom("");
    setDateTo("");
    setSelectedSale(null);
  };

  const visibleSelectedSale = filteredSales.find(
    (sale) => sale._id === selectedSale?._id
  );
  // Actualizar la venta después del envío del correo
  const handleSaleUpdated = (updatedSale) => {
    setSales((prev) =>
      prev.map((sale) => (sale._id === updatedSale._id ? updatedSale : sale))
    );

    setSelectedSale((prev) =>
      prev?._id === updatedSale._id ? updatedSale : prev
    );
  };
  return (
    <>
      <Helmet>
        <title>Ventas | CircusCoach Admin</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <main className="sales-page">
        <Link to="/admin" className="sales-back">
          ← Panel de administración
        </Link>

        {/* ENCABEZADO */}

        <header className="sales-header">
          <div>
            <h1 className="titulo-principal">Historial de ventas</h1>

            <p>
              Consultá las compras, los datos de tus clientes y los detalles de
              cada operación.
            </p>
          </div>

          <button
            className="boton-secundario"
            disabled={loading || !!error || !filteredSales.length}
            onClick={() => exportSalesCSV(filteredSales)}
          >
            Exportar CSV
          </button>
        </header>

        {/* ENTORNO */}

        <div className="sales-environment">
          <label htmlFor="sales-environment">Tipo de operaciones</label>

          <select
            id="sales-environment"
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
          >
            <option value="real">Ventas reales</option>
            <option value="test">Ventas de prueba</option>
            <option value="unknown">Pendientes de clasificar</option>
            <option value="all">Todas las operaciones</option>
          </select>
        </div>

        {environment !== "real" && (
          <div className="sales-notice">
            {environment === "test" &&
              "Estás visualizando pagos de prueba. Estos importes no representan ingresos reales."}

            {environment === "unknown" &&
              "Estas operaciones todavía no fueron clasificadas como reales o de prueba."}

            {environment === "all" &&
              "Esta vista incluye ventas reales, pruebas y operaciones sin clasificar. Los importes no representan necesariamente ingresos reales."}
          </div>
        )}

        {loading ? (
          <div className="sales-loading">
            <LoadingSpinner />
          </div>
        ) : error ? (
          <div className="sales-error">
            <p>{error}</p>

            <button
              className="boton-secundario"
              onClick={() => setRefreshKey((prev) => prev + 1)}
            >
              Reintentar
            </button>
          </div>
        ) : (
          <>
            {/* RESUMEN */}

            <section className="sales-summary">
              <article className="sales-stat sales-stat-primary">
                <span>Importe bruto</span>

                {Object.keys(summary.totalsByCurrency).length ? (
                  Object.entries(summary.totalsByCurrency).map(
                    ([currency, totals]) => (
                      <strong key={currency}>
                        {formatMoney(totals.total, currency)}
                      </strong>
                    )
                  )
                ) : (
                  <strong>{formatMoney(0)}</strong>
                )}
              </article>

              <article className="sales-stat">
                <span>Ventas realizadas</span>
                <strong>{summary.totalSales}</strong>
              </article>

              <article className="sales-stat">
                <span>Productos vendidos</span>
                <strong>{summary.totalItems}</strong>
              </article>

              <article className="sales-stat">
                <span>Descuentos aplicados</span>

                {Object.keys(summary.totalsByCurrency).length ? (
                  Object.entries(summary.totalsByCurrency).map(
                    ([currency, totals]) => (
                      <strong key={currency}>
                        {formatMoney(totals.savings, currency)}
                      </strong>
                    )
                  )
                ) : (
                  <strong>{formatMoney(0)}</strong>
                )}
              </article>
            </section>

            {/* FILTROS */}

            <section className="sales-filters">
              <div className="sales-search">
                <label htmlFor="sales-search">Buscar venta</label>

                <input
                  id="sales-search"
                  type="search"
                  placeholder="Nombre, email, producto..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="sales-filter">
                <label htmlFor="sales-product">Producto</label>

                <select
                  id="sales-product"
                  value={productType}
                  onChange={(e) => setProductType(e.target.value)}
                >
                  <option value="all">Todos</option>
                  <option value="book">Libros</option>
                  <option value="course">Cursos</option>
                  <option value="formation">Formaciones</option>
                </select>
              </div>

              <div className="sales-filter">
                <label htmlFor="sales-from">Desde</label>

                <input
                  id="sales-from"
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>

              <div className="sales-filter">
                <label htmlFor="sales-to">Hasta</label>

                <input
                  id="sales-to"
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>

              <button className="sales-clear-filters" onClick={resetFilters}>
                Limpiar filtros
              </button>
            </section>

            {/* LISTADO */}

            <section className="sales-list-section">
              <div className="sales-list-header">
                <h2 className="titulo-principal">Operaciones</h2>

                <span>{filteredSales.length} resultado(s)</span>
              </div>

              {!filteredSales.length ? (
                <div className="sales-empty">
                  <h3>No hay ventas para mostrar</h3>

                  <p>
                    Probá cambiar los filtros o seleccionar otro tipo de
                    operaciones.
                  </p>
                </div>
              ) : (
                <div className="sales-table-wrapper">
                  <table className="sales-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Cliente</th>
                        <th>Productos</th>
                        <th>Total</th>
                        <th>Estado</th>
                        <th>Entorno</th>
                        <th>Detalle</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredSales.map((sale) => (
                        <tr
                          key={sale._id}
                          className={
                            visibleSelectedSale?._id === sale._id
                              ? "sales-row-selected"
                              : ""
                          }
                        >
                          <td>{formatDate(sale.paidAt)}</td>

                          <td>
                            <strong className="sales-client-name">
                              {getCustomerName(sale.customer)}
                            </strong>

                            <span className="sales-client-email">
                              {sale.customer?.email || "Email no disponible"}
                            </span>
                          </td>

                          <td>
                            {sale.items.map((item, index) => (
                              <div
                                className="sales-table-product"
                                key={`${item.id}-${index}`}
                              >
                                {item.title}

                                <small>
                                  {PRODUCT_TYPES[item.type] || item.type}
                                </small>
                              </div>
                            ))}
                          </td>

                          <td className="sales-table-total">
                            {formatMoney(sale.totalCents, sale.currency)}
                          </td>

                          <td>
                            <span className="sales-status sales-status-paid">
                              Pagado
                            </span>
                          </td>

                          <td>
                            <span
                              className={`sales-status ${
                                sale.isTest === true
                                  ? "sales-status-test"
                                  : sale.isTest === false
                                    ? "sales-status-real"
                                    : "sales-status-unknown"
                              }`}
                            >
                              {getEnvironmentLabel(sale.isTest)}
                            </span>
                          </td>

                          <td>
                            <button
                              className="sales-detail-button"
                              onClick={() =>
                                setSelectedSale(
                                  selectedSale?._id === sale._id ? null : sale
                                )
                              }
                            >
                              {visibleSelectedSale?._id === sale._id
                                ? "Cerrar"
                                : "Ver detalle"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* DETALLE DE VENTA */}

            {visibleSelectedSale && (
              <SaleDetail
                key={visibleSelectedSale._id}
                sale={visibleSelectedSale}
                onClose={() => setSelectedSale(null)}
                onSaleUpdated={handleSaleUpdated}
              />
            )}

            <p className="sales-footer-note">
              Los importes corresponden a pagos brutos registrados. No
              descuentan comisiones de Stripe ni posibles reembolsos.
            </p>
          </>
        )}
      </main>
    </>
  );
}

// =========================
// DETALLE DE UNA VENTA
// =========================

function SaleDetail({ sale, onClose, onSaleUpdated }) {
  const currency = sale.currency || "eur";

  const [sendingEmail, setSendingEmail] = useState(false);
  const [showEmailConfirm, setShowEmailConfirm] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState(null);

  const isDev = import.meta.env.DEV;

  const environmentAllowed = isDev
    ? sale.isTest === true
    : sale.isTest === false;

  const canSendEmail =
    sale.status === "paid" &&
    sale.source === "purchase-order" &&
    !sale.emailSentAt &&
    !!sale.customer?.email &&
    environmentAllowed;

  // =========================
  // ENVIAR CONFIRMACIÓN
  // =========================

  const handleSendEmail = async () => {
    if (!canSendEmail || sendingEmail) return;

    setSendingEmail(true);
    setEmailFeedback(null);

    try {
      const result = await sendSaleEmail(sale._id);

      if (!result.success || !result.sale) {
        throw new Error("No se pudo confirmar el envío");
      }

      onSaleUpdated(result.sale);

      setShowEmailConfirm(false);

      setEmailFeedback({
        type: "success",
        message: "Correo de confirmación enviado correctamente.",
      });
    } catch (error) {
      console.error("Error enviando correo:", error);

      setEmailFeedback({
        type: "error",
        message:
          error.response?.data?.error ||
          "No se pudo enviar el correo. Intentá nuevamente.",
      });
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <section className="sales-detail-panel">
      <div className="sales-detail-header">
        <div>
          <h2 className="titulo-principal">Detalle de la venta</h2>

          <p>{formatDate(sale.paidAt)}</p>
        </div>

        <button
          className="sales-close-detail"
          onClick={onClose}
          aria-label="Cerrar detalle"
        >
          ×
        </button>
      </div>

      {/* COMPRADOR */}

      <section className="sales-detail-section">
        <h3>Datos del comprador</h3>

        <div className="sales-detail-grid">
          <div>
            <span>Nombre</span>
            <strong>{getCustomerName(sale.customer)}</strong>
          </div>

          <div>
            <span>Email</span>
            <strong>{sale.customer?.email || "No disponible"}</strong>
          </div>

          <div>
            <span>Idioma de compra</span>
            <strong>{sale.language?.toUpperCase() || "—"}</strong>
          </div>

          <div>
            <span>ID del cliente</span>
            <strong>{sale.customer?._id || "No disponible"}</strong>
          </div>
        </div>

        <p className="sales-detail-note">
          Los datos del comprador corresponden a su perfil actual.
        </p>
      </section>

      {/* PRODUCTOS */}

      <section className="sales-detail-section">
        <h3>Productos adquiridos</h3>

        <div className="sales-items">
          {sale.items.map((item, index) => (
            <article className="sales-item" key={`${item.id}-${index}`}>
              <div className="sales-item-title">
                <div>
                  <h4>{item.title}</h4>

                  <span>
                    {PRODUCT_TYPES[item.type] || item.type}
                    {" · "}
                    Cantidad: {item.qty || 1}
                  </span>
                </div>

                <strong>
                  {formatMoney(
                    Math.round(item.price * 100) * (item.qty || 1),
                    currency
                  )}
                </strong>
              </div>

              <div className="sales-amount-row">
                <span>Precio original unitario</span>

                <span>
                  {formatMoney(Math.round(item.originalPrice * 100), currency)}
                </span>
              </div>

              {item.savings > 0 && (
                <div className="sales-amount-row sales-discount">
                  <span>
                    {item.discountName || "Descuento"}

                    {item.discountPercentage > 0 &&
                      ` (${item.discountPercentage}%)`}
                  </span>

                  <span>
                    −
                    {formatMoney(
                      Math.round(item.savings * 100) * (item.qty || 1),
                      currency
                    )}
                  </span>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* RESUMEN ECONÓMICO */}

      <section className="sales-detail-section">
        <h3>Resumen del pago</h3>

        <div className="sales-payment-summary">
          <div className="sales-amount-row">
            <span>Subtotal original</span>

            <span>{formatMoney(sale.subtotalCents, currency)}</span>
          </div>

          <div className="sales-amount-row sales-discount">
            <span>Descuentos</span>

            <span>−{formatMoney(sale.savingsCents, currency)}</span>
          </div>

          <div className="sales-amount-row sales-grand-total">
            <strong>Total pagado</strong>

            <strong>{formatMoney(sale.totalCents, currency)}</strong>
          </div>
        </div>
      </section>

      {/* INFORMACIÓN DEL PAGO */}

      <section className="sales-detail-section">
        <h3>Información de la operación</h3>

        <div className="sales-detail-grid">
          <div>
            <span>Estado</span>
            <strong>Pagado</strong>
          </div>

          <div>
            <span>Entorno</span>
            <strong>{getEnvironmentLabel(sale.isTest)}</strong>
          </div>

          <div>
            <span>Correo de confirmación</span>

            <strong
              className={
                sale.emailSentAt ? "sales-email-sent" : "sales-email-pending"
              }
            >
              {sale.emailSentAt ? "Enviado" : "Sin envío registrado"}
            </strong>
          </div>

          <div>
            <span>Fecha de envío</span>

            <strong>
              {sale.emailSentAt ? formatDate(sale.emailSentAt) : "—"}
            </strong>
          </div>

          <div className="sales-detail-full">
            <span>ID de venta</span>
            <strong>{sale._id}</strong>
          </div>

          <div className="sales-detail-full">
            <span>Stripe PaymentIntent</span>

            <strong>{sale.paymentIntentId || "No disponible"}</strong>
          </div>

          {sale.checkoutSessionId && (
            <div className="sales-detail-full">
              <span>Stripe Checkout Session</span>
              <strong>{sale.checkoutSessionId}</strong>
            </div>
          )}
        </div>
        {/* ENVÍO DE CORREO DE CONFIRMACIÓN */}

        <div className="sales-email-actions">
          {sale.emailSentAt ? (
            <div className="sales-email-already-sent">
              ✓ El envío del correo de confirmación está registrado.
            </div>
          ) : (
            <>
              {canSendEmail ? (
                <button
                  type="button"
                  className="sales-send-email-button"
                  disabled={sendingEmail || showEmailConfirm}
                  onClick={() => {
                    setEmailFeedback(null);
                    setShowEmailConfirm(true);
                  }}
                >
                  Enviar confirmación de compra
                </button>
              ) : (
                <p className="sales-email-unavailable">
                  {!sale.customer?.email
                    ? "El comprador no tiene un correo electrónico disponible."
                    : sale.isTest == null
                      ? "Esta venta todavía no fue clasificada."
                      : !environmentAllowed
                        ? isDev
                          ? "Los correos de ventas reales solo pueden enviarse desde producción."
                          : "No se pueden enviar correos de prueba desde producción."
                        : "El envío no está disponible para esta operación."}
                </p>
              )}

              {showEmailConfirm && canSendEmail && (
                <div className="sales-email-confirm">
                  <h4>Confirmar envío</h4>

                  <p>Se enviará el correo de confirmación de compra a:</p>

                  <strong>{sale.customer.email}</strong>

                  <p className="sales-email-confirm-note">
                    Esta acción no realizará ningún cobro ni modificará los
                    productos adquiridos.
                  </p>

                  <div className="sales-email-confirm-buttons">
                    <button
                      type="button"
                      className="sales-email-cancel"
                      disabled={sendingEmail}
                      onClick={() => setShowEmailConfirm(false)}
                    >
                      Cancelar
                    </button>

                    <button
                      type="button"
                      className="sales-send-email-button"
                      disabled={sendingEmail}
                      onClick={handleSendEmail}
                    >
                      {sendingEmail ? "Enviando correo..." : "Confirmar envío"}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {emailFeedback && (
            <div
              role={emailFeedback.type === "error" ? "alert" : "status"}
              className={`sales-email-feedback sales-email-feedback--${emailFeedback.type}`}
            >
              {emailFeedback.message}
            </div>
          )}
        </div>
      </section>
    </section>
  );
}
