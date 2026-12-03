// context/DiscountContext.jsx

import { createContext, useContext, useState, useEffect } from "react";

import { getActiveDiscounts } from "../services/discountService";

const DiscountContext = createContext();

export const DiscountProvider = ({ children }) => {
  const [activeDiscounts, setActiveDiscounts] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchActiveDiscounts = async () => {
    try {
      setLoading(true);

      const res = await getActiveDiscounts();

      setActiveDiscounts(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error("No se pudieron obtener los bonos activos:", err);

      setActiveDiscounts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveDiscounts();
  }, []);

  return (
    <DiscountContext.Provider
      value={{
        activeDiscounts,
        loading,
        refreshDiscount: fetchActiveDiscounts,
      }}
    >
      {children}
    </DiscountContext.Provider>
  );
};

export const useDiscount = () => useContext(DiscountContext);
