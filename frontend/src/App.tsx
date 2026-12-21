import {
  lazy,
  Suspense,
  useEffect,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";
import Actualizador from "./Actualizador";
import {
  BrowserRouter,
  Route,
  Navigate,
  Routes,
} from "react-router-dom";

import { Menu } from "lucide-react";

import Sidebar from "./SideBar";
import Inicio from "./Inicio";
import { ConfirmacionVentaProvider } from "./ConfirmacionVenta";

import "./App.css";

const Catalogo = lazy(() => import("./Producto/CatalogoProducto"));
const EliminarProducto = lazy(() => import("./Producto/EliminarProducto"));
const ModificarProducto = lazy(() => import("./Producto/ModificarProducto"));
const VentaProducto = lazy(() => import("./Producto/VentaProducto"));
const ListaDeudores = lazy(() => import("./clienteDeudor/ListaDeudores"));
const Resumenes = lazy(() => import("./Resumen/Resumenes"));

function Layout({
  children,
}: {
  children: ReactNode;
}) {
  const [
    sidebarOpen,
    setSidebarOpen,
  ] = useState(
    () =>
      window.innerWidth >
      1024
  );

  useEffect(
    () => {
      const handleResize =
        () => {
          /*
           * Al pasar a tamaño móvil cerramos el sidebar.
           * En desktop no lo forzamos para respetar si
           * el usuario decidió cerrarlo manualmente.
           */
          if (
            window.innerWidth <=
            1024
          ) {
            setSidebarOpen(
              false
            );
          }
        };

      window.addEventListener(
        "resize",
        handleResize
      );

      return () =>
        window.removeEventListener(
          "resize",
          handleResize
        );
    },
    []
  );

  return (
    <div className="layout-principal">
      <Sidebar
        isOpen={
          sidebarOpen
        }
        setIsOpen={
          setSidebarOpen
        }
      />

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Cerrar menú"
          className="sidebar-overlay"
          onClick={() =>
            setSidebarOpen(
              false
            )
          }
        />
      )}

      <main
        className={`contenido ${
          sidebarOpen
            ? "contenido-sidebar-abierto"
            : "contenido-sidebar-cerrado"
        }`}
      >
        {!sidebarOpen && (
          <button
            type="button"
            aria-label="Abrir menú lateral"
            className="btn-toggle-sidebar"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>
        )}

        <div className="contenido-interior">
          <Suspense
            fallback={
              <div className="pantalla-cargando-seccion">
                Cargando sección...
              </div>
            }
          >
            {children}
          </Suspense>
        </div>
      </main>
    </div>
  );
}


export default function App() {
  return (
    <>
      <Actualizador />
      <ConfirmacionVentaProvider>
        <BrowserRouter>
          <Routes>
          <Route
            path="/"
            element={
              <Layout>
                <Inicio />
              </Layout>
            }
          />

          <Route
            path="/catalogo-producto"
            element={
              <Layout>
                <Catalogo />
              </Layout>
            }
          />

          <Route
            path="/menu"
            element={
              <Layout>
                <Catalogo />
              </Layout>
            }
          />

          <Route
            path="/agregar-producto"
            element={
              <Navigate
                to="/catalogo-producto"
                state={{ nuevoProducto: true }}
                replace
              />
            }
          />

          <Route
            path="/modificar-producto"
            element={
              <Layout>
                <ModificarProducto
                  producto={
                    undefined!
                  }
                  recargar={() => {}}
                />
              </Layout>
            }
          />

          <Route
            path="/eliminar-producto"
            element={
              <Layout>
                <EliminarProducto
                  producto={
                    undefined!
                  }
                  recargar={() => {}}
                />
              </Layout>
            }
          />

          <Route
            path="/caja"
            element={
              <Layout>
                <VentaProducto />
              </Layout>
            }
          />

          <Route
            path="/deudores"
            element={
              <Layout>
                <ListaDeudores />
              </Layout>
            }
          />

          <Route
            path="/resumenes"
            element={
              <Layout>
                <Resumenes />
              </Layout>
            }
          />
          </Routes>
        </BrowserRouter>
      </ConfirmacionVentaProvider>
    </>
  );
}
