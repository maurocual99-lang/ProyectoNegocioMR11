import {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

interface ConfirmacionVentaContexto {
  ventaEnCurso: boolean;
  setVentaEnCurso: Dispatch<SetStateAction<boolean>>;
  /** Ruta a la que se quiere ir mientras se confirma el abandono de la venta. */
  rutaPendiente: string | null;
  setRutaPendiente: Dispatch<SetStateAction<string | null>>;
}

const ConfirmacionVentaContext = createContext<ConfirmacionVentaContexto | null>(null);

export function ConfirmacionVentaProvider({ children }: { children: ReactNode }) {
  const [ventaEnCurso, setVentaEnCurso] = useState(false);
  const [rutaPendiente, setRutaPendiente] = useState<string | null>(null);
  const valor = useMemo(
    () => ({
      ventaEnCurso,
      setVentaEnCurso,
      rutaPendiente,
      setRutaPendiente,
    }),
    [ventaEnCurso, rutaPendiente]
  );

  return (
    <ConfirmacionVentaContext.Provider value={valor}>
      {children}
    </ConfirmacionVentaContext.Provider>
  );
}

export function useConfirmacionVenta() {
  const contexto = useContext(ConfirmacionVentaContext);

  if (!contexto) {
    throw new Error("useConfirmacionVenta debe usarse dentro del proveedor.");
  }

  return contexto;
}
