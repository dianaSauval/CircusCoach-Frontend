import api from "./api";

// =========================
// OBTENER HISTORIAL DE VENTAS
// =========================

export const getSales = async (environment = "real") => {
  const response = await api.get("/sales", {
    params: {
      environment,
    },
  });

  return response.data;
};

// =========================
// OBTENER DETALLE DE VENTA
// =========================

export const getSaleById = async (id) => {
  const response = await api.get(`/sales/${id}`);

  return response.data;
};

// =========================
// ENVIAR EMAIL DE CONFIRMACIÓN
// =========================

export const sendSaleEmail = async (id) => {
  const response = await api.post(`/sales/${id}/send-email`);

  return response.data;
};
