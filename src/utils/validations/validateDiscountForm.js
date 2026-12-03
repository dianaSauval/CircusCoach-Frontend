export default function validateDiscountForm(formData) {
  const errors = {};

  const validTypes = ["course", "formation", "book", "both", "all"];

  // Helper: al menos un idioma con contenido
  const hasAnyLang = (value) => {
    if (!value) return false;

    if (typeof value === "string") {
      return value.trim().length > 0;
    }

    if (typeof value === "object" && !Array.isArray(value)) {
      return Boolean(
        (value.es || "").trim() ||
        (value.en || "").trim() ||
        (value.fr || "").trim()
      );
    }

    return false;
  };

  // Nombre obligatorio
  if (!hasAnyLang(formData.name)) {
    errors.name = "El nombre es obligatorio (al menos en un idioma)";
  }

  // Tipo de bono
  if (!validTypes.includes(formData.type)) {
    errors.type = "Debe seleccionar un tipo de bono válido";
  }

  // Fechas requeridas
  if (!formData.startDate) {
    errors.startDate = "La fecha de inicio es obligatoria";
  }

  if (!formData.endDate) {
    errors.endDate = "La fecha de fin es obligatoria";
  }

  // Validación de fechas
  if (formData.startDate && formData.endDate) {
    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);

    if (Number.isNaN(start.getTime())) {
      errors.startDate = "La fecha de inicio no es válida";
    }

    if (Number.isNaN(end.getTime())) {
      errors.endDate = "La fecha de fin no es válida";
    }

    if (end < start) {
      errors.endDate = "La fecha de fin no puede ser anterior a la de inicio";
    }
  }

  // Descuentos
  const percentage = Number(formData.percentage || 0);
  const amount = Number(formData.amount || 0);

  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
    errors.percentage = "El porcentaje debe estar entre 0 y 100";
  }

  if (!Number.isFinite(amount) || amount < 0) {
    errors.amount = "El monto debe ser un número positivo o cero";
  }

  if (percentage === 0 && amount === 0) {
    errors.percentage = "Debe ingresar al menos un descuento (% o monto)";
  }

  // Productos seleccionados
  if (
    !Array.isArray(formData.targetItems) ||
    formData.targetItems.length === 0
  ) {
    errors.targetItems =
      "Debe seleccionar al menos un curso, formación o libro";
  }

  return errors;
}
