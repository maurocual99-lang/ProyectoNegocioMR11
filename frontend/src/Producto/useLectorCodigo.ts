import { useEffect, useRef, type RefObject } from "react";

/*
 * Detecta la lectora de códigos aunque el cursor no esté en el campo de
 * escaneo. La lectora "tipea" el código mucho más rápido que una persona y
 * termina con Enter: una ráfaga así se toma como escaneo.
 *
 * Si la ráfaga cayó en otro campo (por ejemplo "Paga con"), ese campo vuelve
 * al valor que tenía antes y el código se envía al escaneo.
 */

/** Máximo entre dos teclas de la lectora. Una persona tarda bastante más. */
const MAX_MS_ENTRE_TECLAS = 50;

/** Los códigos de barras tienen al menos esta cantidad de caracteres. */
const LARGO_MINIMO = 4;

/** Teclas que la lectora puede mandar junto con el código sin cortarlo. */
const TECLAS_IGNORADAS = new Set(["Shift", "CapsLock"]);

type CampoTexto = HTMLInputElement | HTMLTextAreaElement;

function esCampoTexto(elemento: EventTarget | null): elemento is CampoTexto {
  return (
    elemento instanceof HTMLInputElement ||
    elemento instanceof HTMLTextAreaElement
  );
}

/*
 * React no se entera si se cambia `value` directamente: se usa el setter
 * nativo y se dispara "input" para que se ejecute el onChange del campo.
 */
function restaurarValor(campo: CampoTexto, valor: string) {
  const prototipo =
    campo instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;

  Object.getOwnPropertyDescriptor(prototipo, "value")?.set?.call(campo, valor);
  campo.dispatchEvent(new Event("input", { bubbles: true }));
}

interface OpcionesLector {
  /** Solo escucha mientras sea true (por ejemplo, sin carteles abiertos). */
  activo: boolean;
  /** El campo de escaneo: lo que se escribe ahí lo maneja su propio onKeyDown. */
  campoEscaner: RefObject<HTMLInputElement | null>;
  onEscaneo: (codigo: string) => void;
}

export function useLectorCodigo({
  activo,
  campoEscaner,
  onEscaneo,
}: OpcionesLector) {
  const onEscaneoActual = useRef(onEscaneo);

  useEffect(() => {
    onEscaneoActual.current = onEscaneo;
  }, [onEscaneo]);

  useEffect(() => {
    if (!activo) return;

    let codigo = "";
    let ultimaTecla = 0;
    let campoAfectado: CampoTexto | null = null;
    let valorAnterior = "";

    function reiniciar() {
      codigo = "";
      campoAfectado = null;
      valorAnterior = "";
    }

    function alPresionar(evento: KeyboardEvent) {
      if (evento.target === campoEscaner.current) {
        reiniciar();
        return;
      }

      if (TECLAS_IGNORADAS.has(evento.key)) return;

      if (evento.ctrlKey || evento.altKey || evento.metaKey) {
        reiniciar();
        return;
      }

      const ahora = performance.now();
      const seguido = ahora - ultimaTecla <= MAX_MS_ENTRE_TECLAS;
      ultimaTecla = ahora;

      if (evento.key === "Enter") {
        if (seguido && codigo.length >= LARGO_MINIMO) {
          // Evita que el Enter active el botón o envíe el formulario en foco.
          evento.preventDefault();
          evento.stopPropagation();

          if (campoAfectado && campoAfectado.value !== valorAnterior) {
            restaurarValor(campoAfectado, valorAnterior);
          }

          const escaneado = codigo;
          reiniciar();
          onEscaneoActual.current(escaneado);
          return;
        }

        reiniciar();
        return;
      }

      if (evento.key.length !== 1) {
        reiniciar();
        return;
      }

      if (!seguido) {
        // Primera tecla de una posible ráfaga: se guarda el campo como estaba.
        codigo = "";
        campoAfectado = esCampoTexto(evento.target) ? evento.target : null;
        valorAnterior = campoAfectado ? campoAfectado.value : "";
      }

      codigo += evento.key;
    }

    // En captura, para verlo antes que el campo o botón que tenga el foco.
    window.addEventListener("keydown", alPresionar, true);
    return () => window.removeEventListener("keydown", alPresionar, true);
  }, [activo, campoEscaner]);
}
