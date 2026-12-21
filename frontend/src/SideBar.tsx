import {
  Home,
  Package,
  Users,
  ShoppingCart,
  BarChart3,
  LogOut,
  ChevronLeft,
} from "lucide-react";

import {
  CButton,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
} from "@coreui/react";

import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import logoNegocio
  from "../imagenes/logo-mr11.png";

import "./SideBar.css";
import {
  CERRAR_APLICACION,
  cerrarAplicacion,
  useConfirmacionVenta,
} from "./ConfirmacionVenta";


interface SidebarProps {
  isOpen: boolean;

  setIsOpen: (
    value: boolean
  ) => void;
}


export default function Sidebar({
  isOpen,
  setIsOpen,
}: SidebarProps) {

  const {
    ventaEnCurso,
    rutaPendiente,
    setRutaPendiente,
  } =
    useConfirmacionVenta();

  const navigate =
    useNavigate();

  const location =
    useLocation();


  function irA(
    ruta: string
  ) {

    if (
      ruta === location.pathname
    ) {
      return;
    }

    if (
      location.pathname === "/caja" &&
      ventaEnCurso
    ) {
      setRutaPendiente(
        ruta
      );
      return;
    }

    navegarA(
      ruta
    );

  }


  function navegarA(
    ruta: string
  ) {

    navigate(
      ruta
    );


    if (
      window.innerWidth <=
      1024
    ) {

      setIsOpen(
        false
      );

    }

  }


  function confirmarSalida() {

    if (!rutaPendiente) {
      return;
    }

    if (rutaPendiente === CERRAR_APLICACION) {
      setRutaPendiente(null);
      cerrarAplicacion();
      return;
    }

    navegarA(
      rutaPendiente
    );

    setRutaPendiente(
      null
    );

  }


  function estaActivo(
    ruta: string
  ) {

    if (
      ruta === "/"
    ) {

      return (
        location.pathname ===
        "/"
      );

    }


    return location
      .pathname
      .startsWith(
        ruta
      );

  }


  const opciones = [

    {
      nombre:
        "Inicio",

      ruta:
        "/",

      icono:
        Home,
    },

    {
      nombre:
        "Catálogo",

      ruta:
        "/catalogo-producto",

      icono:
        Package,
    },

    {
      nombre:
        "Deudores",

      ruta:
        "/deudores",

      icono:
        Users,
    },

    {
      nombre:
        "Ventas",

      ruta:
        "/caja",

      icono:
        ShoppingCart,
    },

    {
      nombre:
        "Resúmenes",

      ruta:
        "/resumenes",

      icono:
        BarChart3,
    },

  ];


  return (

    <>
    <aside
      className={`mr11-sidebar ${
        isOpen
          ? "mr11-sidebar-abierto"
          : "mr11-sidebar-cerrado"
      }`}
    >

      <div
        className="
          mr11-sidebar-logo-contenedor
        "
      >

        <img
          src={
            logoNegocio
          }
          alt="Mini Mercado Ruta 11"
          className="
            mr11-sidebar-logo
          "
        />

      </div>

      <div className="mr11-sidebar-separador" />

      <nav
        className="
          mr11-sidebar-menu
        "
      >

        {opciones.map(
          (
            opcion
          ) => {

            const Icono =
              opcion.icono;


            const activo =
              estaActivo(
                opcion.ruta
              );


            return (

              <button
                key={
                  opcion.ruta
                }
                type="button"
                className={`mr11-sidebar-item ${
                  activo
                    ? "mr11-sidebar-item-activo"
                    : ""
                }`}
                onClick={() =>
                  irA(
                    opcion.ruta
                  )
                }
              >

                <div
                  className="
                    mr11-sidebar-item-contenido
                  "
                >

                  <Icono
                    size={
                      22
                    }
                    strokeWidth={
                      2
                    }
                  />

                  <span>
                    {
                      opcion.nombre
                    }
                  </span>

                </div>

              </button>

            );

          }
        )}

      </nav>


      <div
        className="
          mr11-sidebar-footer
        "
      >

        <div className="mr11-sidebar-footer-texto">
          <strong>
            Mini Mercado Ruta 11
          </strong>

          <span>
            Gestioná tu negocio mejor
          </span>
        </div>

        <button
          type="button"
          className="mr11-sidebar-colapsar"
          aria-label="Ocultar menú lateral"
          onClick={() => setIsOpen(false)}
        >
          <ChevronLeft size={18} />
        </button>

      </div>

    </aside>

    <CModal
      visible={rutaPendiente !== null}
      alignment="center"
      backdrop="static"
      onClose={() => setRutaPendiente(null)}
    >
      <CModalHeader>
        <CModalTitle>
          {rutaPendiente === CERRAR_APLICACION
            ? "¿Cerrar MR11?"
            : "¿Salir de la venta?"}
        </CModalTitle>
      </CModalHeader>

      <CModalBody>
        <div className="d-flex align-items-start gap-3">
          <LogOut size={24} className="text-warning flex-shrink-0 mt-1" />
          <div>
            <strong className="d-block mb-1">Hay una venta sin finalizar</strong>
            <span className="text-body-secondary">
              Si salís ahora, vas a abandonar los productos cargados en esta venta.
            </span>
          </div>
        </div>
      </CModalBody>

      <CModalFooter>
        <CButton color="secondary" variant="ghost" onClick={() => setRutaPendiente(null)}>
          Continuar la venta
        </CButton>
        <CButton color="primary" onClick={confirmarSalida}>
          Salir de todos modos
        </CButton>
      </CModalFooter>
    </CModal>
    </>

  );

}
