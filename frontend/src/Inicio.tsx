import {
  useEffect,
  useRef,
  useState,
} from "react";
import type { MouseEvent as EventoMouse } from "react";

import { useNavigate } from "react-router-dom";

import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  DollarSign,
  FileText,
  Heart,
  Package,
  PackagePlus,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";

import "./Inicio.css";

type DatosInicio = {
  ventas_hoy: {
    cantidad: number;
    total: number;
    variacion: number | null;
  };

  stock: {
    unidades: number;
    productos: number;
  };

  deuda: {
    clientes: number;
    cuentas: number;
    total: number;
  };

  ultimos_7_dias: {
    fecha: string;
    cantidad: number;
    total: number;
  }[];

  actividad: {
    id: number;
    fecha: string;
    total: number;
    pendiente: boolean;
    cliente_id: number | null;
    nombre: string | null;
    apellido: string | null;
    apodo: string | null;
  }[];
};

type DiaVenta = DatosInicio["ultimos_7_dias"][number];

const formatoDinero = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

function formatearDinero(valor: number) {
  return formatoDinero.format(Number(valor || 0));
}

/* Etiquetas cortas para el eje: $0, $500, $12k, $1,5M */
function formatearEje(valor: number) {
  if (valor >= 1_000_000) {
    return `$${(valor / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 1 })}M`;
  }
  if (valor >= 1000) {
    return `$${(valor / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })}k`;
  }
  return `$${Math.round(valor)}`;
}

function tiempoDesde(fecha: string) {
  const minutos = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);

  if (minutos < 1) return "Recién";
  if (minutos < 60) return `Hace ${minutos} min`;

  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Hace ${horas} h`;

  const dias = Math.floor(horas / 24);
  return dias === 1 ? "Ayer" : `Hace ${dias} días`;
}

function fechaLocal(fechaTexto: string) {
  const [anio, mes, dia] = fechaTexto.split("T")[0].split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}

function nombreDiaCorto(fechaTexto: string) {
  return fechaLocal(fechaTexto)
    .toLocaleDateString("es-AR", { weekday: "short" })
    .replace(".", "");
}

function nombreDiaLargo(fechaTexto: string) {
  return fechaLocal(fechaTexto).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
}

/* Máximo "redondo" para el eje Y, con 4 divisiones. */
function maximoRedondo(valor: number) {
  if (valor <= 0) return 4;

  const paso = valor / 4;
  const magnitud = 10 ** Math.floor(Math.log10(paso));
  const normalizado = paso / magnitud;
  const pasoRedondo =
    normalizado <= 1 ? 1 :
    normalizado <= 2 ? 2 :
    normalizado <= 2.5 ? 2.5 :
    normalizado <= 5 ? 5 : 10;

  return pasoRedondo * magnitud * 4;
}

function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(0);

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;

    const observador = new ResizeObserver(([entrada]) => {
      setAncho(Math.floor(entrada.contentRect.width));
    });

    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);

  return [ref, ancho] as const;
}

function GraficoSemana({ dias }: { dias: DiaVenta[] }) {
  const [contenedor, ancho] = useAncho<HTMLDivElement>();
  const [indiceActivo, setIndiceActivo] = useState<number | null>(null);

  const alto = 230;
  const margen = { arriba: 16, derecha: 18, abajo: 30, izquierda: 52 };
  const anchoPlot = Math.max(ancho - margen.izquierda - margen.derecha, 1);
  const altoPlot = alto - margen.arriba - margen.abajo;

  const maximo = maximoRedondo(Math.max(...dias.map((dia) => dia.total), 0));
  const marcas = [0, 1, 2, 3, 4].map((paso) => (maximo / 4) * paso);

  const x = (indice: number) =>
    margen.izquierda +
    (dias.length <= 1 ? anchoPlot / 2 : (indice / (dias.length - 1)) * anchoPlot);
  const y = (valor: number) => margen.arriba + altoPlot - (valor / maximo) * altoPlot;

  const puntos = dias.map((dia, indice) => [x(indice), y(dia.total)] as const);
  const linea = puntos.map(([px, py], i) => `${i === 0 ? "M" : "L"}${px},${py}`).join(" ");
  const area =
    puntos.length > 0
      ? `${linea} L${puntos[puntos.length - 1][0]},${y(0)} L${puntos[0][0]},${y(0)} Z`
      : "";

  /* Si nadie pasa el mouse, mostramos el día de hoy (el último). */
  const activo = indiceActivo ?? dias.length - 1;
  const diaActivo = dias[activo];
  /* Si el punto está muy arriba, el cartel va debajo para no tapar el título. */
  const cartelAbajo = diaActivo ? y(diaActivo.total) < margen.arriba + 80 : false;

  function alMoverMouse(evento: EventoMouse<SVGRectElement>) {
    const rect = evento.currentTarget.getBoundingClientRect();
    const posicion = evento.clientX - rect.left;
    const indice = Math.round((posicion / rect.width) * (dias.length - 1));
    setIndiceActivo(Math.min(Math.max(indice, 0), dias.length - 1));
  }

  return (
    <div className="ini-grafico" ref={contenedor}>
      {ancho > 0 && dias.length > 0 && (
        <>
          <svg
            width={ancho}
            height={alto}
            role="img"
            aria-label="Ventas de los últimos 7 días"
          >
            <defs>
              <linearGradient id="ini-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
              </linearGradient>
            </defs>

            {marcas.map((marca) => (
              <g key={marca}>
                <line
                  x1={margen.izquierda}
                  x2={ancho - margen.derecha}
                  y1={y(marca)}
                  y2={y(marca)}
                  className="ini-grafico-grilla"
                />
                <text
                  x={margen.izquierda - 10}
                  y={y(marca)}
                  className="ini-grafico-eje"
                  textAnchor="end"
                  dominantBaseline="middle"
                >
                  {formatearEje(marca)}
                </text>
              </g>
            ))}

            {dias.map((dia, indice) => (
              <text
                key={dia.fecha}
                x={x(indice)}
                y={alto - 8}
                className={`ini-grafico-eje ini-grafico-dia ${
                  indice === activo ? "ini-grafico-dia-activo" : ""
                }`}
                textAnchor="middle"
              >
                {nombreDiaCorto(dia.fecha)}
              </text>
            ))}

            <path d={area} fill="url(#ini-area)" />
            <path d={linea} className="ini-grafico-linea" />

            <line
              x1={x(activo)}
              x2={x(activo)}
              y1={margen.arriba}
              y2={y(0)}
              className="ini-grafico-guia"
            />

            {puntos.map(([px, py], indice) => (
              <circle
                key={dias[indice].fecha}
                cx={px}
                cy={py}
                r={indice === activo ? 6 : 4}
                className={
                  indice === activo ? "ini-grafico-punto-activo" : "ini-grafico-punto"
                }
              />
            ))}

            <rect
              x={margen.izquierda - 20}
              y={0}
              width={anchoPlot + 40}
              height={alto}
              fill="transparent"
              onMouseMove={alMoverMouse}
              onMouseLeave={() => setIndiceActivo(null)}
            />
          </svg>

          {diaActivo && (
            <div
              className={`ini-grafico-tooltip ${cartelAbajo ? "ini-grafico-tooltip-abajo" : ""}`}
              style={{
                left: Math.min(Math.max(x(activo), 62), ancho - 62),
                top: y(diaActivo.total),
                ["--flecha" as string]: `${x(activo) - Math.min(Math.max(x(activo), 62), ancho - 62)}px`,
              }}
            >
              <span>{nombreDiaLargo(diaActivo.fecha)}</span>
              <strong>{formatearDinero(diaActivo.total)}</strong>
              <small>
                {diaActivo.cantidad} {diaActivo.cantidad === 1 ? "venta" : "ventas"}
              </small>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function Inicio() {
  const navigate = useNavigate();

  const [datos, setDatos] = useState<DatosInicio | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorInicio, setErrorInicio] = useState("");
  const [intentoInicio, setIntentoInicio] = useState(0);

  useEffect(() => {
    let cancelado = false;

    async function cargarInicio() {
      setCargando(true);
      setErrorInicio("");

      for (let intento = 0; intento < 30 && !cancelado; intento++) {
        try {
          const respuesta = await fetch("http://127.0.0.1:3000/inicio");
          if (!respuesta.ok) {
            throw new Error(`Inicio devolvio ${respuesta.status}`);
          }

          const resultado: DatosInicio = await respuesta.json();
          if (!cancelado) {
            setDatos(resultado);
            setCargando(false);
          }
          return;
        } catch (error) {
          if (intento === 29) {
            console.error("Error al cargar inicio:", error);
          } else {
            await new Promise<void>((resolve) => window.setTimeout(resolve, 2000));
          }
        }
      }

      if (!cancelado) {
        setErrorInicio("No se pudieron cargar los datos del negocio.");
        setCargando(false);
      }
    }

    void cargarInicio();

    return () => {
      cancelado = true;
    };
  }, [intentoInicio]);

  const hoy = new Date().toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const variacion = datos?.ventas_hoy.variacion ?? null;
  const actividades = datos?.actividad.slice(0, 5) ?? [];
  const valor = (texto: string | number) => (cargando ? "..." : texto);

  const accesos = [
    { nombre: "Nueva Venta", ruta: "/caja", icono: ShoppingCart, tono: "verde" },
    { nombre: "Agregar Producto", ruta: "/agregar-producto", icono: PackagePlus, tono: "azul" },
    { nombre: "Agregar Deudor", ruta: "/deudores", icono: UserPlus, tono: "violeta" },
    { nombre: "Ver Resúmenes", ruta: "/resumenes", icono: BarChart3, tono: "naranja" },
  ];

  return (
    <div className="inicio-pagina ini">
      <header className="ini-header">
        <div>
          <h1>Mini Mercado Ruta 11</h1>
          <p>Bienvenido 👋</p>
        </div>

        <div className="ini-fecha">
          <CalendarDays size={18} />
          <span>{hoy}</span>
        </div>
      </header>

      {errorInicio && (
        <div className="ini-error">
          {errorInicio}{" "}
          <button type="button" onClick={() => setIntentoInicio((n) => n + 1)}>
            Reintentar
          </button>
        </div>
      )}

      <section className="ini-stats">
        <article className="ini-stat ini-tono-verde">
          <div className="ini-stat-icono">
            <DollarSign size={24} />
          </div>
          <div className="ini-stat-info">
            <small>Ventas del día</small>
            <strong>{valor(formatearDinero(datos?.ventas_hoy.total ?? 0))}</strong>
            {variacion !== null && !cargando ? (
              <span className={variacion >= 0 ? "ini-sube" : "ini-baja"}>
                {variacion >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                {Math.abs(Math.round(variacion))}% {variacion >= 0 ? "más" : "menos"} que ayer
              </span>
            ) : (
              <span>{datos?.ventas_hoy.cantidad ?? 0} ventas realizadas</span>
            )}
          </div>
        </article>

        <article className="ini-stat ini-tono-azul">
          <div className="ini-stat-icono">
            <Package size={24} />
          </div>
          <div className="ini-stat-info">
            <small>Unidades en stock</small>
            <strong>{valor((datos?.stock.unidades ?? 0).toLocaleString("es-AR"))}</strong>
            <span>{datos?.stock.productos ?? 0} productos disponibles</span>
          </div>
        </article>

        <article className="ini-stat ini-tono-violeta">
          <div className="ini-stat-icono">
            <Users size={24} />
          </div>
          <div className="ini-stat-info">
            <small>Clientes con deuda</small>
            <strong>{valor(datos?.deuda.clientes ?? 0)}</strong>
            <span>{datos?.deuda.cuentas ?? 0} ventas pendientes</span>
          </div>
        </article>

        <article className="ini-stat ini-tono-naranja">
          <div className="ini-stat-icono">
            <FileText size={24} />
          </div>
          <div className="ini-stat-info">
            <small>Cuentas pendientes</small>
            <strong>{valor(formatearDinero(datos?.deuda.total ?? 0))}</strong>
            <span>{datos?.deuda.cuentas ?? 0} cuentas sin pagar</span>
          </div>
        </article>
      </section>

      <section className="ini-grilla">
        <div className="ini-hero">
          <div className="ini-hero-texto">
            <span className="ini-hero-badge">Acción principal</span>
            <h2>Comenzar venta</h2>
            <p>Realizá una nueva venta de forma rápida y sencilla.</p>
            <button type="button" className="ini-hero-boton" onClick={() => navigate("/caja")}>
              <ShoppingCart size={19} />
              Nueva Venta
              <ArrowRight size={17} />
            </button>
          </div>

          <div className="ini-hero-ilustracion" aria-hidden="true">
            <div className="ini-hero-circulo ini-hero-circulo-grande" />
            <div className="ini-hero-circulo ini-hero-circulo-chico" />
            <div className="ini-hero-canasta">
              <ShoppingCart size={96} strokeWidth={1.6} />
            </div>
          </div>
        </div>

        <div className="ini-card ini-actividad">
          <div className="ini-card-header">
            <h3>Actividad reciente</h3>
            <button type="button" className="ini-link" onClick={() => navigate("/resumenes")}>
              Ver todo
            </button>
          </div>

          <ul>
            {cargando && <li className="ini-actividad-vacia">Cargando...</li>}

            {!cargando && actividades.length === 0 && (
              <li className="ini-actividad-vacia">Todavía no hay ventas.</li>
            )}

            {actividades.map((actividad) => {
              const cliente = actividad.apodo
                ? actividad.apodo
                : actividad.nombre
                  ? `${actividad.nombre} ${actividad.apellido ?? ""}`.trim()
                  : null;

              return (
                <li key={actividad.id}>
                  <div
                    className={`ini-actividad-icono ${
                      actividad.pendiente ? "ini-tono-naranja" : "ini-tono-verde"
                    }`}
                  >
                    {actividad.pendiente ? <Users size={18} /> : <ShoppingCart size={18} />}
                  </div>

                  <div className="ini-actividad-detalle">
                    <strong>{actividad.pendiente ? "Venta fiada" : "Venta realizada"}</strong>
                    <span>
                      {formatearDinero(actividad.total)}
                      {cliente ? ` · ${cliente}` : ""}
                    </span>
                  </div>

                  <small>{tiempoDesde(actividad.fecha)}</small>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="ini-card ini-grafico-card">
          <div className="ini-card-header">
            <h3>Ventas de los últimos 7 días</h3>
            <span className="ini-chip">Esta semana</span>
          </div>

          {cargando ? (
            <div className="ini-grafico-cargando">Cargando ventas...</div>
          ) : (
            <GraficoSemana dias={datos?.ultimos_7_dias ?? []} />
          )}
        </div>

        <div className="ini-card ini-accesos">
          <div className="ini-card-header">
            <h3>Accesos rápidos</h3>
          </div>

          <div className="ini-accesos-grilla">
            {accesos.map((acceso) => {
              const Icono = acceso.icono;
              return (
                <button
                  key={acceso.nombre}
                  type="button"
                  className={`ini-acceso ini-tono-${acceso.tono}`}
                  onClick={() => navigate(acceso.ruta)}
                >
                  <span className="ini-acceso-icono">
                    <Icono size={22} />
                  </span>
                  {acceso.nombre}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="ini-footer">
        <span>Mini Mercado Ruta 11 © {new Date().getFullYear()}</span>
        <span>
          Hecho con <Heart size={13} className="ini-corazon" /> para tu negocio
        </span>
      </footer>
    </div>
  );
}
