import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Banknote,
  Barcode,
  CheckCircle2,
  DollarSign,
  HandCoins,
  LogOut,
  Minus,
  Package,
  PackageSearch,
  Plus,
  Scale,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CForm,
  CFormInput,
  CFormLabel,
  CInputGroup,
  CInputGroupText,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from "@coreui/react";

import ModalExito from "../ModalExito";
import AgregarDeuda, {
  type ClienteDeuda,
} from "../clienteDeudor/AgregarDeuda";
import { useConfirmacionVenta } from "../ConfirmacionVenta";
import { useLectorCodigo } from "./useLectorCodigo";
import "./VentaProducto.css";

const API_URL = "http://127.0.0.1:3000";
const BILLETES_RAPIDOS = [10000, 20000];
type TipoProducto = "UNIDAD" | "PESO";
/** MONTO: monto libre, un importe sin producto que no descuenta stock. */
type TipoRenglon = TipoProducto | "MONTO";

interface DetalleItem {
  detalle_id: number;
  producto_id: number | null;
  nombre: string;
  precio_unitario: number;
  cantidad: number;
  subtotal: number;
  tipo_venta?: TipoRenglon;
}

interface ProductoVenta {
  id: number;
  nombre: string;
  codigo_barra: string | null;
  precio: number;
  stock: number;
  categoria: string;
  tipo_venta: TipoProducto;
}

interface ResumenResponse {
  existe?: boolean;
  detalle?: DetalleItem[];
  total?: number;
  cantidadProductos?: number;
  cantidadUnidades?: number;
  pesoTotalKg?: number;
  error?: string;
  mensaje?: string;
}

function normalizarTexto(valor: string) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function esCategoriaPorPeso(categoria: string) {
  return [
    "verduleria",
    "verduras",
    "frutas",
    "frutas y verduras",
    "fiambres",
  ].includes(normalizarTexto(categoria));
}

function VentaProducto() {
  const navigate = useNavigate();
  const { setVentaEnCurso, rutaPendiente, setRutaPendiente } =
    useConfirmacionVenta();
  const campoEscaner = useRef<HTMLInputElement>(null);
  const [confirmarCancelacion, setConfirmarCancelacion] = useState(false);
  // Ayuda para calcular el vuelto: no se guarda con la venta.
  const [pagaCon, setPagaCon] = useState("");
  const [ventaId, setVentaId] = useState<number | null>(null);
  const [codigoBarra, setCodigoBarra] = useState("");
  const [detalle, setDetalle] = useState<DetalleItem[]>([]);
  const [total, setTotal] = useState(0);
  const [montoPagadoInicial, setMontoPagadoInicial] = useState(0);
  const [dejaSaldoPendiente, setDejaSaldoPendiente] = useState(false);
  const [mostrarModalDeuda, setMostrarModalDeuda] = useState(false);
  const [deudaConfigurada, setDeudaConfigurada] = useState(false);
  const [reinicioClienteDeuda, setReinicioClienteDeuda] = useState(0);
  const [clienteDeudaSeleccionado, setClienteDeudaSeleccionado] =
    useState<ClienteDeuda | null>(null);
  const [cantidadProductos, setCantidadProductos] = useState(0);
  const [cantidadUnidades, setCantidadUnidades] = useState(0);
  const [pesoTotalKg, setPesoTotalKg] = useState(0);
  const [error, setError] = useState("");

  // "Buscar producto": por nombre, para los que no tienen código o se venden por peso.
  const [mostrarBuscador, setMostrarBuscador] = useState(false);
  const [productos, setProductos] = useState<ProductoVenta[]>([]);
  const [productoElegido, setProductoElegido] = useState<ProductoVenta | null>(null);
  const [gramos, setGramos] = useState("");
  const [unidades, setUnidades] = useState("1");
  const [busqueda, setBusqueda] = useState("");
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [guardandoProducto, setGuardandoProducto] = useState(false);
  const [errorBuscador, setErrorBuscador] = useState("");

  // "Monto libre": un importe sin producto.
  const [mostrarMonto, setMostrarMonto] = useState(false);
  const [montoLibre, setMontoLibre] = useState("");
  const [descripcionMonto, setDescripcionMonto] = useState("");
  const [guardandoMonto, setGuardandoMonto] = useState(false);
  const [errorMonto, setErrorMonto] = useState("");

  const hayVentaEnCurso = ventaId !== null && detalle.length > 0;

  const hayCartelAbierto =
    mostrarBuscador ||
    mostrarMonto ||
    mostrarModalDeuda ||
    confirmarCancelacion ||
    rutaPendiente !== null;

  const hayCartelAbiertoActual = useRef(hayCartelAbierto);
  hayCartelAbiertoActual.current = hayCartelAbierto;

  /*
   * Deja el cursor en el campo de código para que la lectora escriba ahí.
   * Se espera un cuadro para que antes se abra o cierre el cartel que
   * corresponda, y no se le quita el foco a un cartel abierto.
   */
  const enfocarEscaner = useCallback(() => {
    requestAnimationFrame(() => {
      if (
        hayCartelAbiertoActual.current ||
        document.querySelector(".modal.show")
      ) {
        return;
      }

      campoEscaner.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!hayCartelAbierto) {
      enfocarEscaner();
    }
  }, [hayCartelAbierto, enfocarEscaner]);

  useEffect(() => {
    setVentaEnCurso(hayVentaEnCurso);

    return () => setVentaEnCurso(false);
  }, [hayVentaEnCurso, setVentaEnCurso]);

  useEffect(() => {
    if (!hayVentaEnCurso) return;

    const confirmarCierre = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = "";
    };

    window.addEventListener("beforeunload", confirmarCierre);
    return () => window.removeEventListener("beforeunload", confirmarCierre);
  }, [hayVentaEnCurso]);

  const productosFiltrados = useMemo(() => {
    const texto = normalizarTexto(busqueda);

    if (!texto) {
      return productos;
    }

    return productos.filter(
      (producto) =>
        normalizarTexto(producto.nombre).includes(texto) ||
        normalizarTexto(producto.categoria).includes(texto) ||
        normalizarTexto(producto.codigo_barra || "").includes(texto)
    );
  }, [busqueda, productos]);

  const elegidoPorPeso = productoElegido?.tipo_venta === "PESO";

  const gramosNumero = Number(gramos);
  const cantidadKg = Number.isFinite(gramosNumero)
    ? gramosNumero / 1000
    : 0;
  const unidadesNumero = Number(unidades);

  // Kilos para los productos por peso, unidades para el resto.
  const cantidadElegida = elegidoPorPeso ? cantidadKg : unidadesNumero;

  const cantidadValida =
    productoElegido !== null &&
    (elegidoPorPeso
      ? Number.isFinite(gramosNumero) && gramosNumero > 0
      : Number.isInteger(unidadesNumero) && unidadesNumero > 0);

  const cantidadYaEnVenta = productoElegido
    ? Number(
        detalle.find((item) => item.producto_id === productoElegido.id)
          ?.cantidad || 0
      )
    : 0;

  const excedeStock =
    productoElegido !== null &&
    cantidadValida &&
    cantidadYaEnVenta + cantidadElegida > Number(productoElegido.stock);

  const subtotalElegido =
    productoElegido && cantidadValida
      ? cantidadElegida * Number(productoElegido.precio)
      : 0;

  function formatearDinero(valor: number) {
    return Number(valor || 0).toLocaleString("es-AR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function formatearPeso(kg: number) {
    const peso = Number(kg || 0);

    if (peso < 1) {
      return `${Math.round(peso * 1000)} g`;
    }

    return `${peso.toLocaleString("es-AR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    })} kg`;
  }

  function formatearStock(producto: ProductoVenta) {
    return producto.tipo_venta === "PESO"
      ? formatearPeso(producto.stock)
      : `${Number(producto.stock).toLocaleString("es-AR")} u.`;
  }

  function actualizarDesdeRespuesta(data: ResumenResponse) {
    const items = (data.detalle || []).map((item) => ({
      ...item,
      precio_unitario: Number(item.precio_unitario),
      cantidad: Number(item.cantidad),
      subtotal: Number(item.subtotal),
      tipo_venta: item.tipo_venta || "UNIDAD",
    }));

    setDetalle(items);
    const totalActualizado = Number(data.total || 0);
    setTotal(totalActualizado);
    setMontoPagadoInicial((montoActual) =>
      Math.min(montoActual, totalActualizado)
    );
    setCantidadProductos(Number(data.cantidadProductos || 0));
    setCantidadUnidades(Number(data.cantidadUnidades || 0));
    setPesoTotalKg(Number(data.pesoTotalKg || 0));
    setError(data.error || "");
  }

  async function crearVenta(): Promise<number> {
    const respuesta = await fetch(`${API_URL}/ventas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const data = await respuesta.json();

    if (!respuesta.ok || !data?.id) {
      throw new Error(data?.mensaje || "No se pudo iniciar la venta.");
    }

    const id = Number(data.id);
    setVentaId(id);
    return id;
  }

  async function escanear(codigo: string) {
    const codigoLimpio = codigo.trim();
    if (!codigoLimpio) return;

    setError("");

    try {
      let idVenta = ventaId;

      if (!idVenta) {
        idVenta = await crearVenta();
      }

      const respuesta = await fetch(
        `${API_URL}/ventas/${idVenta}/productos`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ codigo_barra: codigoLimpio }),
        }
      );

      const data: ResumenResponse = await respuesta.json();

      if (!respuesta.ok || data.error) {
        if (data.detalle) {
          actualizarDesdeRespuesta(data);
        }

        setError(
          data.error ||
            data.mensaje ||
            "No se pudo agregar el producto."
        );
        return;
      }

      if (!data.existe) {
        setError(
          `No se encontró ningún producto con el código "${codigoLimpio}".`
        );
        return;
      }

      actualizarDesdeRespuesta(data);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servidor."
      );
    }
  }

  function handleKeyDown(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === "Enter") {
      evento.preventDefault();
      // Vaciar antes de enviar: el lector escribe el próximo código a continuación.
      const codigo = codigoBarra;
      setCodigoBarra("");
      void escanear(codigo);
    }
  }

  // Escaneos con el cursor fuera del campo de código.
  useLectorCodigo({
    activo: !hayCartelAbierto,
    campoEscaner,
    onEscaneo: (codigo) => {
      // Con un cartel abierto (por ejemplo "¡Éxito!" al finalizar) no se agrega nada.
      if (document.querySelector(".modal.show")) return;

      void escanear(codigo);
      enfocarEscaner();
    },
  });

  function alHacerClicEnPagina(evento: MouseEvent<HTMLDivElement>) {
    // Un clic en cualquier lugar que no sea un campo devuelve el cursor al escáner.
    const destino = evento.target as HTMLElement;

    if (destino.closest("input, textarea, select, label")) {
      return;
    }

    enfocarEscaner();
  }

  function cerrarBuscador() {
    if (guardandoProducto) return;

    setMostrarBuscador(false);
    setProductoElegido(null);
    setErrorBuscador("");
  }

  function elegirProducto(producto: ProductoVenta) {
    setProductoElegido(producto);
    setGramos("");
    setUnidades("1");
    setErrorBuscador("");
  }

  function sumarUnidades(delta: number) {
    const actual = Number.isInteger(unidadesNumero) ? unidadesNumero : 1;
    setUnidades(String(Math.max(1, actual + delta)));
    setErrorBuscador("");
  }

  async function abrirBuscador() {
    setMostrarBuscador(true);
    setProductoElegido(null);
    setGramos("");
    setUnidades("1");
    setBusqueda("");
    setErrorBuscador("");
    setCargandoProductos(true);

    try {
      const respuesta = await fetch(`${API_URL}/productos`);
      const data = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          data?.mensaje || "No se pudieron cargar los productos."
        );
      }

      const lista = Array.isArray(data)
        ? data
        : Array.isArray(data?.productos)
          ? data.productos
          : [];

      /*
       * Se marcan por peso también las categorías viejas, para que una
       * zanahoria o un fiambre cargados como "unidad" se pidan en gramos.
       */
      const disponibles: ProductoVenta[] = lista
        .filter((producto: any) => producto.activo !== false)
        .map((producto: any) => ({
          id: Number(producto.id),
          nombre: String(producto.nombre),
          codigo_barra: producto.codigo_barra
            ? String(producto.codigo_barra)
            : null,
          precio: Number(producto.precio),
          stock: Number(producto.stock),
          categoria: String(producto.categoria || ""),
          tipo_venta:
            producto.tipo_venta === "PESO" ||
            esCategoriaPorPeso(producto.categoria)
              ? "PESO"
              : "UNIDAD",
        }))
        .sort((a: ProductoVenta, b: ProductoVenta) =>
          a.nombre.localeCompare(b.nombre, "es")
        );
      setProductos(disponibles);
    } catch (err) {
      console.error(err);
      setProductos([]);
      setErrorBuscador(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los productos."
      );
    } finally {
      setCargandoProductos(false);
    }
  }

  async function agregarElegido() {
    if (!productoElegido) {
      setErrorBuscador("Seleccioná un producto.");
      return;
    }

    if (!cantidadValida) {
      setErrorBuscador(
        elegidoPorPeso
          ? "Ingresá un peso válido."
          : "Ingresá una cantidad entera mayor que cero."
      );
      return;
    }

    if (excedeStock) {
      const enVenta = elegidoPorPeso
        ? formatearPeso(cantidadYaEnVenta)
        : `${cantidadYaEnVenta} u.`;

      setErrorBuscador(
        `No hay stock suficiente. Disponible: ${formatearStock(
          productoElegido
        )}. Ya hay ${enVenta} en esta venta.`
      );
      return;
    }

    setGuardandoProducto(true);
    setErrorBuscador("");
    setError("");

    try {
      let idVenta = ventaId;

      if (!idVenta) {
        idVenta = await crearVenta();
      }

      const [ruta, cuerpo] = elegidoPorPeso
        ? [
            "productos-peso",
            { producto_id: productoElegido.id, cantidad_kg: cantidadKg },
          ]
        : [
            "productos-id",
            { producto_id: productoElegido.id, cantidad: unidadesNumero },
          ];

      const respuesta = await fetch(`${API_URL}/ventas/${idVenta}/${ruta}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });

      const data: ResumenResponse = await respuesta.json();

      if (!respuesta.ok || data.error) {
        setErrorBuscador(
          data.error || data.mensaje || "No se pudo agregar el producto."
        );
        return;
      }

      actualizarDesdeRespuesta(data);
      setMostrarBuscador(false);
      setProductoElegido(null);
      setGramos("");
      setUnidades("1");
      setBusqueda("");
    } catch (err) {
      console.error(err);
      setErrorBuscador(
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servidor."
      );
    } finally {
      setGuardandoProducto(false);
    }
  }

  function abrirMonto() {
    setMontoLibre("");
    setDescripcionMonto("");
    setErrorMonto("");
    setMostrarMonto(true);
  }

  function cerrarMonto() {
    if (guardandoMonto) return;

    setMostrarMonto(false);
    setErrorMonto("");
  }

  async function agregarMonto(evento?: FormEvent<HTMLFormElement>) {
    evento?.preventDefault();

    const importe = Number(montoLibre);

    if (!Number.isFinite(importe) || importe <= 0) {
      setErrorMonto("Ingresá un monto mayor que cero.");
      return;
    }

    setGuardandoMonto(true);
    setErrorMonto("");
    setError("");

    try {
      let idVenta = ventaId;

      if (!idVenta) {
        idVenta = await crearVenta();
      }

      const respuesta = await fetch(`${API_URL}/ventas/${idVenta}/montos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monto: importe,
          descripcion: descripcionMonto.trim(),
        }),
      });

      const data: ResumenResponse = await respuesta.json();

      if (!respuesta.ok || data.error) {
        setErrorMonto(data.error || data.mensaje || "No se pudo agregar el monto.");
        return;
      }

      actualizarDesdeRespuesta(data);
      setMostrarMonto(false);
      setMontoLibre("");
      setDescripcionMonto("");
    } catch (err) {
      console.error(err);
      setErrorMonto(
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servidor."
      );
    } finally {
      setGuardandoMonto(false);
    }
  }

  async function cambiarCantidad(productoId: number, delta: number) {
    if (!ventaId) return;

    setError("");

    try {
      const respuesta = await fetch(
        `${API_URL}/ventas/${ventaId}/productos/${productoId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ delta }),
        }
      );

      const data: ResumenResponse = await respuesta.json();

      if (!respuesta.ok || data.error) {
        setError(
          data.error ||
            data.mensaje ||
            "No se pudo actualizar la cantidad."
        );
        return;
      }

      actualizarDesdeRespuesta(data);
    } catch (err) {
      console.error(err);
      setError("No se pudo actualizar la cantidad.");
    }
  }

  // Quita un renglón (producto o monto libre) por su id.
  async function eliminarRenglon(detalleId: number) {
    if (!ventaId) return;

    setError("");

    try {
      const respuesta = await fetch(
        `${API_URL}/ventas/${ventaId}/renglones/${detalleId}`,
        { method: "DELETE" }
      );

      const data: ResumenResponse = await respuesta.json();

      if (!respuesta.ok || data.error) {
        setError(
          data.error || data.mensaje || "No se pudo eliminar el producto."
        );
        return;
      }

      actualizarDesdeRespuesta(data);
    } catch (err) {
      console.error(err);
      setError("No se pudo eliminar el producto.");
    }
  }

  async function finalizarVenta(): Promise<boolean> {
    if (!ventaId || detalle.length === 0) {
      return false;
    }

    setError("");

    try {
      const respuesta = await fetch(
        `${API_URL}/ventas/${ventaId}/finalizar`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            monto_pagado: dejaSaldoPendiente ? montoPagadoInicial : 0,
          }),
        }
      );

      const data = await respuesta.json();

      if (!respuesta.ok) {
        setError(data.mensaje || "No se pudo finalizar la venta.");
        return false;
      }

      return true;
    } catch (err) {
      console.error(err);
      setError(
        "No se pudo conectar con el servidor para finalizar la venta."
      );
      return false;
    }
  }

  function limpiarVenta() {
    setVentaId(null);
    setCodigoBarra("");
    setDetalle([]);
    setTotal(0);
    setMontoPagadoInicial(0);
    setPagaCon("");
    setDejaSaldoPendiente(false);
    setMostrarModalDeuda(false);
    setDeudaConfigurada(false);
    setReinicioClienteDeuda((valor) => valor + 1);
    setClienteDeudaSeleccionado(null);
    setCantidadProductos(0);
    setCantidadUnidades(0);
    setPesoTotalKg(0);
    setError("");
    setMostrarBuscador(false);
    setProductoElegido(null);
    setGramos("");
    setUnidades("1");
    setBusqueda("");
    setErrorBuscador("");
    setMostrarMonto(false);
    setMontoLibre("");
    setDescripcionMonto("");
    setErrorMonto("");
    enfocarEscaner();
  }

  function salirDeVentas() {
    if (hayVentaEnCurso) {
      // El menú lateral muestra la confirmación y navega si se acepta.
      setRutaPendiente("/");
      return;
    }

    navigate("/");
  }

  function cancelarVenta() {
    // Una venta sin finalizar no descuenta stock ni suma en caja o deudas.
    limpiarVenta();
    setConfirmarCancelacion(false);
  }

  function activarSaldoPendiente() {
    if (!dejaSaldoPendiente) {
      setDejaSaldoPendiente(true);
      setPagaCon("");
      setMontoPagadoInicial(0);
      setClienteDeudaSeleccionado(null);
      setDeudaConfigurada(false);
    }

    setMostrarModalDeuda(true);
    setError("");
  }

  function seleccionarPagoCompleto() {
    setDejaSaldoPendiente(false);
    setMostrarModalDeuda(false);
    setDeudaConfigurada(false);
    setReinicioClienteDeuda((valor) => valor + 1);
    setMontoPagadoInicial(0);
    setClienteDeudaSeleccionado(null);
    setError("");

    if (ventaId) {
      void fetch(`${API_URL}/ventas/${ventaId}/cliente`, {
        method: "DELETE",
      }).catch((errorEliminar) => console.error(errorEliminar));
    }
  }

  function cerrarModalDeuda() {
    setMostrarModalDeuda(false);

    if (!deudaConfigurada) {
      seleccionarPagoCompleto();
    }
  }

  function confirmarDeuda() {
    if (!clienteDeudaSeleccionado) {
      return;
    }

    setDeudaConfigurada(true);
    setMostrarModalDeuda(false);
  }

  function cambiarMontoPagado(valor: string) {
    const numero = Number(valor || 0);

    if (!Number.isFinite(numero)) {
      return;
    }

    if (total > 0 && numero >= total) {
      seleccionarPagoCompleto();
      return;
    }

    setMontoPagadoInicial(Math.min(Math.max(numero, 0), total));
  }

  const saldoPendiente = dejaSaldoPendiente
    ? Math.max(total - montoPagadoInicial, 0)
    : 0;

  const vuelto = Math.round((Number(pagaCon) - total) * 100) / 100;

  return (
    <>
      <div className="venta-page" onClick={alHacerClicEnPagina}>
        <header className="venta-page-header">
          <div>
            <h1>Ventas</h1>
            <p>
              Escaneá productos, buscalos por nombre o agregá un monto libre.
            </p>
          </div>

          <div className="venta-page-acciones">
            <CButton
              type="button"
              color="danger"
              variant="outline"
              disabled={!hayVentaEnCurso}
              onClick={() => setConfirmarCancelacion(true)}
            >
              <XCircle size={18} />
              Cancelar venta
            </CButton>

            <CButton
              type="button"
              color="secondary"
              variant="outline"
              onClick={salirDeVentas}
            >
              <LogOut size={18} />
              Salir
            </CButton>
          </div>
        </header>

        <CCard className="venta-agregar-card">
          <CCardHeader>
            <h3 className="m-0 fw-bold">
              Agregar producto
            </h3>
          </CCardHeader>

          <CCardBody>
            <CForm>
              <div className="venta-agregar-grid">
                <div>
                  <CFormLabel>Código de barras</CFormLabel>

                  <CInputGroup>
                    <CFormInput
                      ref={campoEscaner}
                      value={codigoBarra}
                      onChange={(e) => setCodigoBarra(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Escanear o escribir código"
                      autoFocus
                    />
                    <CInputGroupText>
                      <Barcode size={17} />
                    </CInputGroupText>
                  </CInputGroup>
                </div>

                <div className="venta-info-escaner">
                  <Barcode size={20} />
                  <span>Al escanear se suma automáticamente.</span>
                </div>

                <div className="venta-agregar-botones">
                  <CButton
                    color="primary"
                    variant="outline"
                    className="venta-boton-peso"
                    onClick={() => void abrirBuscador()}
                  >
                    <PackageSearch size={18} />
                    Buscar producto
                  </CButton>

                  <CButton
                    color="success"
                    variant="outline"
                    className="venta-boton-peso"
                    onClick={abrirMonto}
                  >
                    <Banknote size={18} />
                    Monto libre
                  </CButton>
                </div>
              </div>

              {error && <div className="venta-error">{error}</div>}
            </CForm>
          </CCardBody>
        </CCard>

        <div className="venta-workspace">
          <CCard className="venta-productos-card">
            <CCardHeader>
              <h3 className="m-0 fw-bold">
                Productos en la venta
              </h3>
            </CCardHeader>

            <CCardBody className="venta-productos-body">
              {detalle.length === 0 ? (
                <div className="venta-vacia">
                  <Barcode size={38} />
                  <strong>Todavía no hay productos</strong>
                  <span>
                    Escaneá un código, usá “Buscar producto” o “Monto libre”.
                  </span>
                </div>
              ) : (
                <div className="venta-tabla-scroll">
                  <CTable align="middle" hover responsive className="mb-0">
                    <CTableHead>
                      <CTableRow>
                        <CTableHeaderCell>Producto</CTableHeaderCell>
                        <CTableHeaderCell>Precio</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">
                          Cantidad
                        </CTableHeaderCell>
                        <CTableHeaderCell>Subtotal</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">
                          Acción
                        </CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>

                    <CTableBody>
                      {detalle.map((item) => {
                        const tipo = item.tipo_venta || "UNIDAD";
                        const productoId = item.producto_id;

                        return (
                          <CTableRow key={item.detalle_id}>
                            <CTableDataCell>
                              <strong>{item.nombre}</strong>
                              {tipo === "PESO" && (
                                <small className="venta-tipo-peso">
                                  Venta por peso
                                </small>
                              )}
                              {tipo === "MONTO" && (
                                <small className="venta-tipo-peso venta-tipo-monto">
                                  Monto libre
                                </small>
                              )}
                            </CTableDataCell>

                            <CTableDataCell className="text-nowrap">
                              ${formatearDinero(item.precio_unitario)}
                              {tipo === "PESO" ? " / kg" : ""}
                            </CTableDataCell>

                            <CTableDataCell>
                              {tipo === "UNIDAD" && productoId !== null ? (
                                <div className="venta-cantidad-control">
                                  <CButton
                                    color="light"
                                    size="sm"
                                    onClick={() =>
                                      void cambiarCantidad(productoId, -1)
                                    }
                                  >
                                    <Minus size={14} />
                                  </CButton>

                                  <strong>{item.cantidad}</strong>

                                  <CButton
                                    color="light"
                                    size="sm"
                                    onClick={() =>
                                      void cambiarCantidad(productoId, 1)
                                    }
                                  >
                                    <Plus size={14} />
                                  </CButton>
                                </div>
                              ) : tipo === "PESO" ? (
                                <div className="venta-peso-badge">
                                  <Scale size={14} />
                                  {formatearPeso(item.cantidad)}
                                </div>
                              ) : (
                                <div className="text-center text-body-secondary">
                                  —
                                </div>
                              )}
                            </CTableDataCell>

                            <CTableDataCell className="text-nowrap">
                              ${formatearDinero(item.subtotal)}
                            </CTableDataCell>

                            <CTableDataCell className="text-center">
                              <CButton
                                color="danger"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  void eliminarRenglon(item.detalle_id)
                                }
                              >
                                <Trash2 size={15} />
                              </CButton>
                            </CTableDataCell>
                          </CTableRow>
                        );
                      })}
                    </CTableBody>
                  </CTable>
                </div>
              )}
            </CCardBody>
          </CCard>

          <aside className="venta-lateral">
            <CCard className="venta-resumen-card">
              <CCardHeader>
                <h3 className="m-0 fw-bold">
                  Resumen
                </h3>
              </CCardHeader>

              <CCardBody>
                <div className="venta-resumen-fila">
                  <span>
                    Productos <strong>{cantidadProductos}</strong>
                  </span>
                  <span>
                    Unidades <strong>{cantidadUnidades}</strong>
                  </span>
                </div>

                {pesoTotalKg > 0 && (
                  <div className="venta-resumen-fila">
                    <span>Peso</span>
                    <strong>{formatearPeso(pesoTotalKg)}</strong>
                  </div>
                )}

                <div className="venta-total">
                  <span>TOTAL</span>
                  <strong>
                    <DollarSign size={23} />
                    {formatearDinero(total)}
                  </strong>
                </div>

                <div className="venta-forma-pago">
                  <strong className="venta-forma-pago-titulo">
                    Forma de pago
                  </strong>

                  <div className="venta-forma-pago-opciones">
                    <button
                      type="button"
                      className={!dejaSaldoPendiente ? "activo" : ""}
                      onClick={seleccionarPagoCompleto}
                      aria-pressed={!dejaSaldoPendiente}
                    >
                      <CheckCircle2 size={20} />
                      <span>
                        <strong>Pagó todo</strong>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={dejaSaldoPendiente ? "activo deuda" : ""}
                      onClick={activarSaldoPendiente}
                      aria-pressed={dejaSaldoPendiente}
                    >
                      <HandCoins size={20} />
                      <span>
                        <strong>Queda debiendo</strong>
                      </span>
                    </button>
                  </div>

                  {!dejaSaldoPendiente && detalle.length > 0 && (
                    <div className="venta-vuelto">
                      <CInputGroup>
                        <CInputGroupText as="label" htmlFor="venta-paga-con">
                          Paga con $
                        </CInputGroupText>
                        <CFormInput
                          id="venta-paga-con"
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          placeholder="Opcional"
                          value={pagaCon}
                          onChange={(evento) => setPagaCon(evento.target.value)}
                          onFocus={(evento) => evento.currentTarget.select()}
                        />
                      </CInputGroup>

                      {Number(pagaCon) > 0 ? (
                        <div
                          className={`venta-vuelto-resultado ${
                            vuelto < 0 ? "falta" : ""
                          }`}
                          aria-live="polite"
                        >
                          <span>{vuelto < 0 ? "Falta" : "Vuelto"}</span>
                          <strong>${formatearDinero(Math.abs(vuelto))}</strong>
                        </div>
                      ) : (
                        <div className="venta-vuelto-atajos">
                          <button
                            type="button"
                            onClick={() => setPagaCon(total.toFixed(2))}
                          >
                            Justo
                          </button>
                          {BILLETES_RAPIDOS.map((billete) => (
                            <button
                              type="button"
                              key={billete}
                              onClick={() => setPagaCon(String(billete))}
                            >
                              ${billete.toLocaleString("es-AR")}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {dejaSaldoPendiente && deudaConfigurada && (
                    <div className="venta-deuda-configurada">
                      <div>
                        <span>Queda debiendo</span>
                        <strong>
                          {clienteDeudaSeleccionado?.nombre}{" "}
                          {clienteDeudaSeleccionado?.apellido}
                        </strong>
                        <small>${formatearDinero(saldoPendiente)}</small>
                      </div>
                      <button type="button" onClick={activarSaldoPendiente}>
                        Editar
                      </button>
                    </div>
                  )}
                </div>

                <ModalExito
                  onEnviar={finalizarVenta}
                  onExito={limpiarVenta}
                  desactivado={
                    !ventaId ||
                    detalle.length === 0 ||
                    (dejaSaldoPendiente &&
                      (!clienteDeudaSeleccionado || !deudaConfigurada))
                  }
                  textoBoton="Finalizar Venta"
                  variante="success"
                  className="w-100"
                />
              </CCardBody>
            </CCard>

          </aside>
        </div>
      </div>

      <CModal
        visible={confirmarCancelacion}
        onClose={() => setConfirmarCancelacion(false)}
        alignment="center"
        backdrop="static"
      >
        <CModalHeader>
          <CModalTitle>¿Cancelar la venta?</CModalTitle>
        </CModalHeader>

        <CModalBody>
          Se van a quitar todos los productos cargados (total: $
          {formatearDinero(total)}) y vas a poder empezar una venta nueva. El
          stock no cambia.
        </CModalBody>

        <CModalFooter>
          <CButton
            color="secondary"
            variant="ghost"
            onClick={() => setConfirmarCancelacion(false)}
          >
            Continuar la venta
          </CButton>
          <CButton color="danger" onClick={cancelarVenta}>
            Sí, cancelar venta
          </CButton>
        </CModalFooter>
      </CModal>

      <CModal
        visible={mostrarModalDeuda}
        onClose={cerrarModalDeuda}
        alignment="center"
        size="lg"
        backdrop="static"
        className="venta-deuda-modal"
      >
        <CModalHeader>
          <CModalTitle>Anotar deuda de esta venta</CModalTitle>
        </CModalHeader>

        <CModalBody>
          <div className="venta-deuda-modal-intro">
            <HandCoins size={22} />
            <div>
              <strong>Total de la venta: ${formatearDinero(total)}</strong>
              <span>Indicá cuánto entrega ahora y quién queda debiendo.</span>
            </div>
          </div>

          <div className="venta-pago-parcial-visible">
            <CFormLabel htmlFor="monto-pagado-visible">
              ¿Cuánto entrega ahora?
            </CFormLabel>
            <CInputGroup>
              <CInputGroupText>$</CInputGroupText>
              <CFormInput
                id="monto-pagado-visible"
                type="number"
                min="0"
                max={total}
                step="0.01"
                value={montoPagadoInicial}
                onChange={(evento) => cambiarMontoPagado(evento.target.value)}
                onFocus={(evento) => evento.currentTarget.select()}
                inputMode="decimal"
                autoFocus
              />
            </CInputGroup>

            <div className="venta-pago-atajos">
              <button type="button" onClick={() => cambiarMontoPagado("0")}>
                No entrega ahora
              </button>
              <button
                type="button"
                onClick={() => cambiarMontoPagado((total / 2).toFixed(2))}
              >
                Entrega la mitad
              </button>
            </div>

            <div className="venta-pago-resultado">
              <span>Deuda que se anotará</span>
              <strong>${formatearDinero(saldoPendiente)}</strong>
            </div>
          </div>

          <div className="venta-cliente-modal">
            <AgregarDeuda
              ventaId={ventaId}
              reiniciarToken={reinicioClienteDeuda}
              onClienteSeleccionadoChange={setClienteDeudaSeleccionado}
            />
          </div>
        </CModalBody>

        <CModalFooter>
          <CButton color="secondary" variant="ghost" onClick={cerrarModalDeuda}>
            Cancelar
          </CButton>
          <CButton
            color="warning"
            disabled={!clienteDeudaSeleccionado}
            onClick={confirmarDeuda}
          >
            {clienteDeudaSeleccionado
              ? `Confirmar deuda de ${
                  clienteDeudaSeleccionado.apodo ||
                  clienteDeudaSeleccionado.nombre
                }`
              : "Seleccioná un cliente"}
          </CButton>
        </CModalFooter>
      </CModal>

      <CModal
        visible={mostrarBuscador}
        onClose={cerrarBuscador}
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle>Buscar producto</CModalTitle>
        </CModalHeader>

        <CModalBody>
          <CFormLabel htmlFor="venta-busqueda">Buscar por nombre, categoría o código</CFormLabel>

          <CInputGroup className="mb-3">
            <CInputGroupText>
              <Search size={17} />
            </CInputGroupText>
            <CFormInput
              id="venta-busqueda"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Pan, yerba suelta, tomate, jamón..."
              disabled={cargandoProductos}
              autoFocus
            />
          </CInputGroup>

          {cargandoProductos ? (
            <div className="text-center text-secondary py-4">
              Cargando productos...
            </div>
          ) : productosFiltrados.length === 0 ? (
            <div className="venta-peso-sin-resultados">
              {productos.length === 0
                ? "Todavía no hay productos cargados."
                : "No se encontraron productos con esa búsqueda."}
            </div>
          ) : (
            <div className="venta-peso-productos">
              {productosFiltrados.map((producto) => {
                const seleccionado = productoElegido?.id === producto.id;
                const porPeso = producto.tipo_venta === "PESO";

                return (
                  <button
                    key={producto.id}
                    type="button"
                    className={`venta-peso-producto ${
                      seleccionado ? "venta-peso-producto-activo" : ""
                    }`}
                    onClick={() => elegirProducto(producto)}
                  >
                    <div className="venta-peso-producto-cabecera">
                      <div>
                        <strong>{producto.nombre}</strong>
                        <small>{producto.categoria}</small>
                      </div>
                      {porPeso ? <Scale size={19} /> : <Package size={19} />}
                    </div>

                    <span className="venta-peso-precio">
                      ${formatearDinero(producto.precio)}
                      {porPeso ? " / kg" : " c/u"}
                    </span>
                    <small>Stock: {formatearStock(producto)}</small>
                  </button>
                );
              })}
            </div>
          )}

          {productoElegido && (
            <div className="venta-peso-carga">
              <div className="venta-peso-seleccion">
                <div>
                  <strong>{productoElegido.nombre}</strong>
                  <span>
                    ${formatearDinero(productoElegido.precio)}
                    {elegidoPorPeso ? " por kg" : " por unidad"}
                  </span>
                </div>
                <span>Stock {formatearStock(productoElegido)}</span>
              </div>

              {elegidoPorPeso ? (
                <>
                  <CFormLabel htmlFor="venta-gramos">Peso en gramos</CFormLabel>

                  <CInputGroup>
                    <CFormInput
                      id="venta-gramos"
                      type="number"
                      min="1"
                      step="1"
                      value={gramos}
                      onChange={(e) => {
                        setGramos(e.target.value);
                        setErrorBuscador("");
                      }}
                      placeholder="Ej: 350"
                      autoFocus
                    />
                    <CInputGroupText>gramos</CInputGroupText>
                  </CInputGroup>

                  <div className="venta-peso-atajos">
                    {[100, 250, 500, 1000, 2000].map((valor) => (
                      <CButton
                        key={valor}
                        type="button"
                        color="light"
                        onClick={() => {
                          setGramos(String(valor));
                          setErrorBuscador("");
                        }}
                      >
                        {valor >= 1000 ? `${valor / 1000} kg` : `${valor} g`}
                      </CButton>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <CFormLabel htmlFor="venta-unidades">Cantidad</CFormLabel>

                  <CInputGroup className="venta-unidades-control">
                    <CButton
                      type="button"
                      color="light"
                      onClick={() => sumarUnidades(-1)}
                      aria-label="Una unidad menos"
                    >
                      <Minus size={15} />
                    </CButton>
                    <CFormInput
                      id="venta-unidades"
                      type="number"
                      min="1"
                      step="1"
                      value={unidades}
                      onChange={(e) => {
                        setUnidades(e.target.value);
                        setErrorBuscador("");
                      }}
                      onFocus={(e) => e.currentTarget.select()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void agregarElegido();
                        }
                      }}
                      autoFocus
                    />
                    <CButton
                      type="button"
                      color="light"
                      onClick={() => sumarUnidades(1)}
                      aria-label="Una unidad más"
                    >
                      <Plus size={15} />
                    </CButton>
                    <CInputGroupText>unidades</CInputGroupText>
                  </CInputGroup>
                </>
              )}

              {cantidadValida && (
                <div
                  className={`venta-peso-calculo ${
                    excedeStock ? "venta-peso-calculo-error" : ""
                  }`}
                >
                  {excedeStock ? (
                    <strong>
                      La cantidad supera el stock disponible.
                    </strong>
                  ) : (
                    <>
                      <span>
                        {elegidoPorPeso
                          ? `${formatearPeso(cantidadKg)} × $${formatearDinero(
                              productoElegido.precio
                            )}/kg`
                          : `${unidadesNumero} × $${formatearDinero(
                              productoElegido.precio
                            )}`}
                      </span>
                      <strong>${formatearDinero(subtotalElegido)}</strong>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {errorBuscador && <div className="venta-error mt-3">{errorBuscador}</div>}
        </CModalBody>

        <CModalFooter>
          <CButton
            color="light"
            disabled={guardandoProducto}
            onClick={cerrarBuscador}
          >
            Cancelar
          </CButton>

          <CButton
            color="primary"
            disabled={
              guardandoProducto ||
              !productoElegido ||
              !cantidadValida ||
              excedeStock
            }
            onClick={() => void agregarElegido()}
          >
            {guardandoProducto ? "Agregando..." : "Agregar a la venta"}
          </CButton>
        </CModalFooter>
      </CModal>

      <CModal
        visible={mostrarMonto}
        onClose={cerrarMonto}
        alignment="center"
      >
        <CForm onSubmit={(evento) => void agregarMonto(evento)}>
          <CModalHeader>
            <CModalTitle>Agregar monto libre</CModalTitle>
          </CModalHeader>

          <CModalBody>
            <p className="venta-monto-ayuda">
              Para cobrar algo que no está cargado como producto. Se suma al
              total, no descuenta stock y se puede dejar fiado.
            </p>

            <CFormLabel htmlFor="venta-monto">Monto</CFormLabel>
            <CInputGroup className="mb-3">
              <CInputGroupText>$</CInputGroupText>
              <CFormInput
                id="venta-monto"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={montoLibre}
                onChange={(e) => {
                  setMontoLibre(e.target.value);
                  setErrorMonto("");
                }}
                placeholder="Ej: 1500"
                autoFocus
              />
            </CInputGroup>

            <CFormLabel htmlFor="venta-monto-descripcion">
              Descripción (opcional)
            </CFormLabel>
            <CFormInput
              id="venta-monto-descripcion"
              value={descripcionMonto}
              onChange={(e) => setDescripcionMonto(e.target.value)}
              placeholder="Varios"
              maxLength={120}
            />

            {errorMonto && <div className="venta-error mt-3">{errorMonto}</div>}
          </CModalBody>

          <CModalFooter>
            <CButton
              type="button"
              color="light"
              disabled={guardandoMonto}
              onClick={cerrarMonto}
            >
              Cancelar
            </CButton>

            <CButton
              type="submit"
              color="success"
              disabled={guardandoMonto || !(Number(montoLibre) > 0)}
            >
              {guardandoMonto ? "Agregando..." : "Agregar a la venta"}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </>
  );
}

export default VentaProducto;
