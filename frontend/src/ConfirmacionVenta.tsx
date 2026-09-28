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
}

const ConfirmacionVentaContext = createContext<ConfirmacionVentaContexto | null>(null);

export function ConfirmacionVentaProvider({ children }: { children: ReactNode }) {
  const [ventaEnCurso, setVentaEnCurso] = useState(false);
  const valor = useMemo(
    () => ({ ventaEnCurso, setVentaEnCurso }),
    [ventaEnCurso]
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
