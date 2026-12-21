import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

/** Valor de rutaPendiente que indica que se quiere cerrar MR11 (la X de la ventana). */
export const CERRAR_APLICACION = "__cerrar_aplicacion__";

export function cerrarAplicacion() {
  if (isTauri()) {
    void getCurrentWindow().destroy();
  }
}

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
  const ventaEnCursoActual = useRef(ventaEnCurso);

  useEffect(() => {
    ventaEnCursoActual.current = ventaEnCurso;
  }, [ventaEnCurso]);

  /*
   * La X de la ventana no respeta el aviso "beforeunload" del navegador:
   * con una venta cargada se frena el cierre y se muestra la confirmación.
   */
  useEffect(() => {
    if (!isTauri()) return;

    let desuscribir: (() => void) | undefined;
    let desmontado = false;

    void getCurrentWindow()
      .onCloseRequested((evento) => {
        if (ventaEnCursoActual.current) {
          evento.preventDefault();
          setRutaPendiente(CERRAR_APLICACION);
        }
      })
      .then((quitar) => {
        if (desmontado) {
          quitar();
        } else {
          desuscribir = quitar;
        }
      });

    return () => {
      desmontado = true;
      desuscribir?.();
    };
  }, []);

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
