import { useEffect, useState, type KeyboardEvent } from "react";
import {
  CheckCircle2,
  Plus,
  Search,
  UserCheck,
  UserPlus,
  UserRoundSearch,
} from "lucide-react";
import {
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CFormInput,
  CFormLabel,
  CInputGroup,
  CInputGroupText,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
} from "@coreui/react";

import "./AgregarDeuda.css";

interface Props {
  ventaId: number | null;
  reiniciarToken?: number;
  onClienteSeleccionadoChange: (cliente: ClienteDeuda | null) => void;
}

export interface ClienteDeuda {
  id: number;
  nombre: string;
  apellido: string;
  apodo?: string | null;
  telefono?: string | null;
}

type MensajeModal = {
  tipo: "" | "error" | "exito";
  texto: string;
};

const API_URL = "http://127.0.0.1:3000";

export default function AgregarDeuda({
  ventaId,
  reiniciarToken = 0,
  onClienteSeleccionadoChange,
}: Props) {
  const [busqueda, setBusqueda] = useState("");
  const [resultadosBusqueda, setResultadosBusqueda] = useState<ClienteDeuda[]>([]);
  const [clienteSeleccionado, setClienteSeleccionado] =
    useState<ClienteDeuda | null>(null);
  const [errorBuscar, setErrorBuscar] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [busquedaHecha, setBusquedaHecha] = useState("");
  const [indiceResaltado, setIndiceResaltado] = useState(0);
  const [asociando, setAsociando] = useState(false);
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoApellido, setNuevoApellido] = useState("");
  const [nuevoApodo, setNuevoApodo] = useState("");
  const [nuevoTelefono, setNuevoTelefono] = useState("");
  const [mensajeModal, setMensajeModal] = useState<MensajeModal>({
    tipo: "",
    texto: "",
  });

  useEffect(() => {
    setBusqueda("");
    setResultadosBusqueda([]);
    setClienteSeleccionado(null);
    setErrorBuscar("");
    onClienteSeleccionadoChange(null);
  }, [ventaId, reiniciarToken, onClienteSeleccionadoChange]);

  function esRespuestaJSON(respuesta: Response) {
    return (
      respuesta.headers.get("content-type")?.includes("application/json") ??
      false
    );
  }

  async function asociarCliente(cliente: ClienteDeuda) {
    if (!ventaId) {
      setErrorBuscar("Primero agregá al menos un producto para iniciar la venta.");
      return false;
    }

    setAsociando(true);

    try {
      const respuesta = await fetch(`${API_URL}/ventas/${ventaId}/cliente`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cliente_id: cliente.id }),
      });
      const data = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(data?.mensaje || "No se pudo asociar el cliente a la venta.");
      }

      setClienteSeleccionado(cliente);
      setBusqueda(`${cliente.apellido} ${cliente.nombre}`);
      setResultadosBusqueda([]);
      setErrorBuscar("");
      onClienteSeleccionadoChange(cliente);
      return true;
    } catch (error) {
      console.error(error);
      setErrorBuscar(
        error instanceof Error
          ? error.message
          : "No se pudo asociar el cliente."
      );
      onClienteSeleccionadoChange(null);
      return false;
    } finally {
      setAsociando(false);
    }
  }

  function cambiarBusquedaCliente(valor: string) {
    setBusqueda(valor);

    if (!clienteSeleccionado) {
      return;
    }

    setClienteSeleccionado(null);
    onClienteSeleccionadoChange(null);

    if (ventaId) {
      void fetch(`${API_URL}/ventas/${ventaId}/cliente`, {
        method: "DELETE",
      }).catch((error) => console.error(error));
    }
  }

  /*
   * Autocompletar: busca solo mientras se escribe, esperando un momento
   * entre teclas para no consultar al servidor en cada letra.
   */
  useEffect(() => {
    const texto = busqueda.trim();

    if (clienteSeleccionado || !texto) {
      setResultadosBusqueda([]);
      setBusquedaHecha("");
      setBuscando(false);
      return;
    }

    let cancelado = false;
    setBuscando(true);

    const espera = window.setTimeout(async () => {
      try {
        const respuesta = await fetch(
          `${API_URL}/deudores/buscarDeudor?texto=${encodeURIComponent(texto)}`
        );

        if (!esRespuestaJSON(respuesta)) {
          throw new Error("El servidor devolvió una respuesta inválida.");
        }

        const data = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(data?.mensaje || "No se pudo buscar el cliente.");
        }

        if (cancelado) return;

        const lista: ClienteDeuda[] = Array.isArray(data) ? data : data ? [data] : [];
        setResultadosBusqueda(lista);
        setIndiceResaltado(0);
        setBusquedaHecha(texto);
        setErrorBuscar("");
      } catch (error) {
        if (cancelado) return;
        console.error(error);
        setResultadosBusqueda([]);
        setErrorBuscar(
          error instanceof Error ? error.message : "Error de red al buscar el cliente."
        );
      } finally {
        if (!cancelado) setBuscando(false);
      }
    }, 220);

    return () => {
      cancelado = true;
      window.clearTimeout(espera);
    };
  }, [busqueda, clienteSeleccionado]);

  function manejarTeclasBusqueda(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === "ArrowDown" && resultadosBusqueda.length > 0) {
      evento.preventDefault();
      setIndiceResaltado((actual) => (actual + 1) % resultadosBusqueda.length);
      return;
    }

    if (evento.key === "ArrowUp" && resultadosBusqueda.length > 0) {
      evento.preventDefault();
      setIndiceResaltado(
        (actual) => (actual - 1 + resultadosBusqueda.length) % resultadosBusqueda.length
      );
      return;
    }

    if (evento.key === "Enter") {
      evento.preventDefault();
      const elegido = resultadosBusqueda[indiceResaltado];
      if (elegido && !asociando) {
        void asociarCliente(elegido);
      }
      return;
    }

    if (evento.key === "Escape" && busqueda) {
      evento.preventDefault();
      evento.stopPropagation();
      setBusqueda("");
    }
  }

  /* Resalta en negrita la parte del texto que coincide con lo escrito. */
  function resaltar(texto: string) {
    const palabras = busqueda.trim().split(/\s+/).filter(Boolean);
    if (palabras.length === 0) return texto;

    const patron = new RegExp(
      `(${palabras.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
      "gi"
    );

    return texto.split(patron).map((parte, indice) =>
      indice % 2 === 1 ? <mark key={indice}>{parte}</mark> : parte
    );
  }

  const sinResultados =
    !buscando &&
    busquedaHecha !== "" &&
    busquedaHecha === busqueda.trim() &&
    resultadosBusqueda.length === 0;

  function limpiarModal() {
    setNuevoNombre("");
    setNuevoApellido("");
    setNuevoApodo("");
    setNuevoTelefono("");
    setMensajeModal({ tipo: "", texto: "" });
  }

  async function crearCliente() {
    setMensajeModal({ tipo: "", texto: "" });

    if (!nuevoNombre.trim() || !nuevoApellido.trim()) {
      setMensajeModal({
        tipo: "error",
        texto: "El nombre y el apellido son obligatorios.",
      });
      return;
    }

    setCreandoCliente(true);

    try {
      const respuesta = await fetch(`${API_URL}/deudores`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nuevoNombre.trim(),
          apellido: nuevoApellido.trim(),
          apodo: nuevoApodo.trim(),
          telefono: nuevoTelefono.trim(),
        }),
      });

      if (!esRespuestaJSON(respuesta)) {
        throw new Error("El servidor devolvió una respuesta inválida.");
      }

      const data = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(data?.mensaje || "No se pudo crear el cliente.");
      }

      const clienteCreado: ClienteDeuda | undefined = data.cliente;
      if (clienteCreado && !(await asociarCliente(clienteCreado))) {
        return;
      }

      setMensajeModal({ tipo: "exito", texto: "Cliente creado correctamente." });

      window.setTimeout(() => {
        setModalVisible(false);
        limpiarModal();
      }, 700);
    } catch (error) {
      console.error(error);
      setMensajeModal({
        tipo: "error",
        texto:
          error instanceof Error
            ? error.message
            : "Error de red al crear el cliente.",
      });
    } finally {
      setCreandoCliente(false);
    }
  }

  return (
    <>
      <CCard className="agregar-deuda-card">
        <CCardHeader className="agregar-deuda-header">
          <div className="agregar-deuda-header-titulo">
            <UserRoundSearch size={18} />
            <div>
              <strong>¿Quién queda debiendo?</strong>
              <small>Elegí la persona asociada a esta cuenta.</small>
            </div>
          </div>
          <span className="agregar-deuda-paso">Paso 2</span>
        </CCardHeader>

        <CCardBody className="agregar-deuda-body">
          {clienteSeleccionado ? (
            <div className="agregar-deuda-cliente-confirmado" aria-live="polite">
              <div className="agregar-deuda-cliente-icono">
                <UserCheck size={21} />
              </div>
              <div className="agregar-deuda-cliente-datos">
                <small>Cliente seleccionado</small>
                <strong>
                  {clienteSeleccionado.nombre} {clienteSeleccionado.apellido}
                </strong>
                {(clienteSeleccionado.apodo || clienteSeleccionado.telefono) && (
                  <span>
                    {[clienteSeleccionado.apodo, clienteSeleccionado.telefono]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="agregar-deuda-cambiar"
                onClick={() => cambiarBusquedaCliente("")}
              >
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <div className="agregar-deuda-busqueda">
                <CFormLabel>Buscá al cliente</CFormLabel>
                <div className="agregar-deuda-busqueda-contenedor">
                  <CInputGroup>
                    <CInputGroupText>
                      <Search size={16} />
                    </CInputGroupText>
                    <CFormInput
                      value={busqueda}
                      onChange={(evento) => cambiarBusquedaCliente(evento.target.value)}
                      onKeyDown={manejarTeclasBusqueda}
                      placeholder="Empezá a escribir nombre, apellido o apodo"
                      disabled={asociando}
                      autoComplete="off"
                      autoFocus
                    />
                    {buscando && (
                      <CInputGroupText className="agregar-deuda-buscando">
                        <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                      </CInputGroupText>
                    )}
                  </CInputGroup>

                  {resultadosBusqueda.length > 0 && (
                    <div className="agregar-deuda-resultados" role="listbox">
                      <small className="agregar-deuda-resultados-titulo">
                        {resultadosBusqueda.length === 1
                          ? "1 cliente encontrado · Enter para elegir"
                          : `${resultadosBusqueda.length} clientes · usá ↑ ↓ y Enter`}
                      </small>
                      {resultadosBusqueda.map((cliente, indice) => (
                        <button
                          type="button"
                          key={cliente.id}
                          role="option"
                          aria-selected={indice === indiceResaltado}
                          className={indice === indiceResaltado ? "agregar-deuda-resultado-activo" : ""}
                          disabled={asociando}
                          onMouseEnter={() => setIndiceResaltado(indice)}
                          onClick={() => void asociarCliente(cliente)}
                        >
                          <span className="agregar-deuda-resultado-icono">
                            {cliente.nombre.charAt(0)}{cliente.apellido.charAt(0)}
                          </span>
                          <span>
                            <strong>{resaltar(`${cliente.nombre} ${cliente.apellido}`)}</strong>
                            <small>
                              {cliente.apodo
                                ? resaltar(cliente.apodo)
                                : cliente.telefono || "Cliente registrado"}
                            </small>
                          </span>
                          <CheckCircle2 size={17} />
                        </button>
                      ))}
                    </div>
                  )}

                  {sinResultados && (
                    <div className="agregar-deuda-sin-resultados">
                      No hay clientes con “{busquedaHecha}”. Podés crearlo abajo.
                    </div>
                  )}
                </div>

                {errorBuscar && (
                  <div className="agregar-deuda-error">{errorBuscar}</div>
                )}
              </div>

              <div className="agregar-deuda-separador">
                <span>¿No está registrado?</span>
              </div>

              <button
                type="button"
                className="agregar-deuda-nuevo"
                onClick={() => {
                  limpiarModal();
                  setModalVisible(true);
                }}
              >
                <UserPlus size={18} />
                <span>
                  <strong>Crear cliente nuevo</strong>
                  <small>Se seleccionará automáticamente.</small>
                </span>
                <Plus size={17} />
              </button>
            </>
          )}
        </CCardBody>
      </CCard>

      <CModal
        visible={modalVisible}
        alignment="center"
        onClose={() => {
          setModalVisible(false);
          limpiarModal();
        }}
      >
        <CModalHeader>
          <CModalTitle>Crear cliente para esta venta</CModalTitle>
        </CModalHeader>

        <CModalBody>
          <div className="agregar-deuda-modal-intro">
            <UserPlus size={21} />
            <div>
              <strong>Solo necesitamos sus datos básicos</strong>
              <span>Al guardar, quedará seleccionado como titular de la deuda.</span>
            </div>
          </div>

          {mensajeModal.texto && (
            <div
              className={`alert ${
                mensajeModal.tipo === "error" ? "alert-danger" : "alert-success"
              }`}
            >
              {mensajeModal.texto}
            </div>
          )}

          <div className="agregar-deuda-modal-nombres">
            <div>
              <CFormLabel>Nombre *</CFormLabel>
              <CFormInput
                value={nuevoNombre}
                onChange={(evento) => setNuevoNombre(evento.target.value)}
                placeholder="Ej: Juan"
                autoFocus
              />
            </div>

            <div>
              <CFormLabel>Apellido *</CFormLabel>
              <CFormInput
                value={nuevoApellido}
                onChange={(evento) => setNuevoApellido(evento.target.value)}
                placeholder="Ej: Pérez"
              />
            </div>
          </div>

          <div className="mb-3">
            <CFormLabel>Apodo</CFormLabel>
            <CFormInput
              value={nuevoApodo}
              onChange={(evento) => setNuevoApodo(evento.target.value)}
              placeholder="Opcional"
            />
          </div>

          <div>
            <CFormLabel>Teléfono de WhatsApp</CFormLabel>
            <CFormInput
              type="tel"
              value={nuevoTelefono}
              onChange={(evento) => setNuevoTelefono(evento.target.value)}
              placeholder="Ej: 5492215551234"
            />
            <small className="text-body-secondary">
              Código de país y área, sin 0 ni 15. Es opcional.
            </small>
          </div>
        </CModalBody>

        <CModalFooter>
          <CButton
            color="secondary"
            onClick={() => {
              setModalVisible(false);
              limpiarModal();
            }}
          >
            Cancelar
          </CButton>
          <CButton
            color="primary"
            disabled={creandoCliente || asociando}
            onClick={() => void crearCliente()}
          >
            {creandoCliente || asociando
              ? "Creando cliente..."
              : "Crear y usar este cliente"}
          </CButton>
        </CModalFooter>
      </CModal>
    </>
  );
}
