/*
 * Datos de prueba para MR11.
 *
 *   node scripts/datos-prueba.js            -> carga productos, clientes, ventas y pagos
 *   node scripts/datos-prueba.js --borrar   -> borra SOLO lo que cargó este script
 *
 * Usa la misma base que el backend (ProgramData\MR11\.env o MR11_CONFIG_PATH).
 * Guarda los id creados en ProgramData\MR11\datos-prueba.json para poder
 * borrarlos después sin tocar los datos reales.
 *
 * Los códigos de barras empiezan con 200 (rango de uso interno de los
 * comercios), así que no chocan con productos reales.
 */

const fs = require("fs");
const path = require("path");
const db = require("../src/db");

const ARCHIVO_REGISTRO = path.join(
  process.env.PROGRAMDATA || "C:\\ProgramData",
  "MR11",
  "datos-prueba.json"
);

/* ---------- Azar repetible (siempre genera los mismos datos) ---------- */

let semilla = 1111;
function azar() {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return semilla / 2147483648;
}
const entre = (min, max) => Math.floor(azar() * (max - min + 1)) + min;
const elegir = (lista) => lista[entre(0, lista.length - 1)];
const redondear = (valor) => Math.round(valor * 100) / 100;

function codigoEAN13(numero) {
  const base = `200${String(numero).padStart(9, "0")}`;
  const suma = base
    .split("")
    .reduce((total, digito, i) => total + Number(digito) * (i % 2 === 0 ? 1 : 3), 0);
  return base + ((10 - (suma % 10)) % 10);
}

/* ---------- Catálogo ---------- */
// [nombre, categoría, precio, stock, PESO?, sin código?]
const PRODUCTOS = [
  ["Coca-Cola 2,25 L", "Bebidas", 4200, 24],
  ["Sprite 2,25 L", "Bebidas", 3900, 12],
  ["Agua mineral 2 L", "Bebidas", 1500, 30],
  ["Cerveza rubia 1 L", "Bebidas", 3200, 36],
  ["Fernet 750 ml", "Bebidas", 14500, 2],
  ["Jugo de naranja 1 L", "Bebidas", 2300, 15],
  ["Soda 2 L", "Bebidas", 1200, 20],
  ["Vino tinto malbec 750 ml", "Bebidas", 6800, 10],
  ["Yerba mate 1 kg", "Almacen", 5200, 18],
  ["Azúcar 1 kg", "Almacen", 1500, 25],
  ["Fideos tirabuzón 500 g", "Almacen", 1600, 30],
  ["Arroz largo fino 1 kg", "Almacen", 2100, 14],
  ["Aceite de girasol 1,5 L", "Almacen", 4300, 3],
  ["Harina 000 1 kg", "Almacen", 1100, 22],
  ["Leche entera 1 L", "Almacen", 1650, 40],
  ["Puré de tomate 520 g", "Almacen", 1250, 16],
  ["Galletitas dulces 300 g", "Almacen", 2400, 12],
  ["Café molido 250 g", "Almacen", 6900, 1],
  ["Alfajor triple", "Kiosco", 1100, 48],
  ["Chicles menta", "Kiosco", 700, 60],
  ["Caramelos surtidos", "Kiosco", 150, 200],
  ["Papas fritas 150 g", "Kiosco", 2800, 14],
  ["Chocolate con leche 100 g", "Kiosco", 3600, 9],
  ["Turrón de maní", "Kiosco", 450, 2],
  ["Jamón cocido", "Fiambres", 16000, 4.5, true],
  ["Queso de máquina", "Fiambres", 13000, 6.2, true],
  ["Salame milán", "Fiambres", 19000, 2.1, true],
  ["Mortadela", "Fiambres", 9000, 3.4, true],
  ["Papa", "Verduleria", 1200, 25, true],
  ["Cebolla", "Verduleria", 1100, 18, true],
  ["Tomate redondo", "Verduleria", 2500, 9.5, true],
  ["Banana", "Verduleria", 2200, 12, true],
  ["Manzana roja", "Verduleria", 2600, 0.8, true],
  ["Lechuga", "Verduleria", 2800, 4, true],
  ["Vela aromática", "Regaleria", 3500, 8],
  ["Taza de cerámica", "Regaleria", 6500, 5],
  ["Pan francés (bolsa)", "Almacen", 1800, 20, false, true],
  ["Facturas (unidad)", "Almacen", 600, 36, false, true],
  ["Bolsa de hielo", "Bebidas", 1500, 10, false, true],
];

// [nombre, apellido, apodo, teléfono]
const CLIENTES = [
  ["Carlos", "Gómez", "Charly", "5493874551201"],
  ["María", "Fernández", "Marita", "5493874552310"],
  ["Jorge", "López", "", "5493874553428"],
  ["Ana", "Martínez", "La Negra", ""],
  ["Luis", "Rodríguez", "Lucho", "5493874555642"],
  ["Silvia", "Pérez", "", "5493874556751"],
  ["Ramón", "Sosa", "Don Ramón", ""],
  ["Claudia", "Díaz", "Clau", "5493874558979"],
  ["Diego", "Romero", "", "5493874559082"],
  ["Laura", "Torres", "Lau", ""],
  ["Pedro", "Álvarez", "Pedrito", "5493874551193"],
  ["Rosa", "Benítez", "Doña Rosa", "5493874552204"],
];

/* ---------- Carga ---------- */

async function cargar() {
  if (fs.existsSync(ARCHIVO_REGISTRO)) {
    console.log(
      `Ya hay datos de prueba cargados (${ARCHIVO_REGISTRO}).\n` +
        "Para volver a cargarlos, primero borralos con: node scripts/datos-prueba.js --borrar"
    );
    return;
  }

  const cliente = await db.connect();
  const registro = { productos: [], clientes: [], ventas: [], pagos: [] };

  try {
    await cliente.query("BEGIN");

    /* Productos */
    const productos = [];
    for (let i = 0; i < PRODUCTOS.length; i++) {
      const [nombre, categoria, precio, stock, porPeso = false, sinCodigo = false] = PRODUCTOS[i];
      const resultado = await cliente.query(
        `INSERT INTO producto (codigo_barra, nombre, categoria, precio, stock, tipo_venta, activo)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         RETURNING id, nombre, precio, tipo_venta`,
        [
          sinCodigo ? null : codigoEAN13(i + 1),
          nombre,
          categoria,
          precio,
          stock,
          porPeso ? "PESO" : "UNIDAD",
        ]
      );
      productos.push(resultado.rows[0]);
      registro.productos.push(resultado.rows[0].id);
    }

    /* Clientes */
    const clientes = [];
    for (const [nombre, apellido, apodo, telefono] of CLIENTES) {
      const resultado = await cliente.query(
        `INSERT INTO cliente (nombre, apellido, apodo, telefono)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [nombre, apellido, apodo || null, telefono || null]
      );
      clientes.push(resultado.rows[0].id);
      registro.clientes.push(resultado.rows[0].id);
    }

    /* Ventas de los últimos 45 días */
    const ahora = new Date();
    const fiadas = [];

    for (let diasAtras = 45; diasAtras >= 0; diasAtras--) {
      const cantidadVentas = diasAtras === 0 ? entre(4, 7) : entre(2, 9);

      for (let n = 0; n < cantidadVentas; n++) {
        const fecha = new Date(ahora);
        fecha.setDate(fecha.getDate() - diasAtras);
        fecha.setHours(entre(8, 21), entre(0, 59), entre(0, 59), 0);
        if (fecha > ahora) fecha.setTime(ahora.getTime() - entre(5, 90) * 60000);

        // Renglones de la venta
        const renglones = [];
        const usados = new Set();
        for (let r = 0; r < entre(1, 5); r++) {
          const producto = elegir(productos);
          if (usados.has(producto.id)) continue;
          usados.add(producto.id);

          const cantidad =
            producto.tipo_venta === "PESO"
              ? elegir([0.25, 0.3, 0.5, 0.75, 1, 1.5, 2])
              : entre(1, 3);
          renglones.push({
            producto_id: producto.id,
            cantidad,
            precio: Number(producto.precio),
            subtotal: redondear(cantidad * Number(producto.precio)),
          });
        }

        // De vez en cuando, un monto libre
        if (azar() < 0.08) {
          const monto = elegir([500, 1000, 1500, 2000, 3000]);
          renglones.push({
            producto_id: null,
            descripcion: elegir(["Varios", "Carga de celular", "Encargo", "Varios"]),
            cantidad: 1,
            precio: monto,
            subtotal: monto,
          });
        }

        const total = redondear(renglones.reduce((suma, r) => suma + r.subtotal, 0));

        // ~18% queda fiada; a veces deja algo a cuenta
        let clienteId = null;
        let pagadoInicial = total;
        if (azar() < 0.18) {
          clienteId = elegir(clientes);
          pagadoInicial = azar() < 0.35 ? redondear(total * elegir([0.3, 0.5])) : 0;
        }
        const saldo = redondear(total - pagadoInicial);

        const venta = await cliente.query(
          `INSERT INTO venta (fecha_venta, cuenta_pendiente, total, cliente_id, finalizada,
                              saldo_pendiente, monto_pagado_inicial)
           VALUES ($1, $2, $3, $4, TRUE, $5, $6) RETURNING id`,
          [fecha, saldo > 0, total, clienteId, saldo, pagadoInicial]
        );
        const ventaId = venta.rows[0].id;
        registro.ventas.push(ventaId);

        for (const r of renglones) {
          await cliente.query(
            `INSERT INTO detalle_venta (venta_id, producto_id, cantidad, precio_unitario, subtotal, descripcion)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [ventaId, r.producto_id, r.cantidad, r.precio, r.subtotal, r.descripcion ?? null]
          );
        }

        if (saldo > 0) fiadas.push({ id: ventaId, clienteId, saldo, fecha });
      }
    }

    /* Pagos: parte de las fiadas viejas se pagaron total o parcialmente */
    for (const fiada of fiadas) {
      const dias = (ahora - fiada.fecha) / 86400000;
      if (dias < 7 || azar() < 0.45) continue;

      const importe = azar() < 0.6 ? fiada.saldo : redondear(fiada.saldo * 0.5);
      const fechaPago = new Date(fiada.fecha.getTime() + entre(2, Math.max(3, Math.floor(dias) - 1)) * 86400000);

      const pago = await cliente.query(
        `INSERT INTO pago (cliente_id, fecha_pago, total) VALUES ($1, $2, $3) RETURNING id`,
        [fiada.clienteId, fechaPago > ahora ? ahora : fechaPago, importe]
      );
      registro.pagos.push(pago.rows[0].id);

      await cliente.query(
        `INSERT INTO pago_venta (pago_id, venta_id, importe) VALUES ($1, $2, $3)`,
        [pago.rows[0].id, fiada.id, importe]
      );
      await cliente.query(
        `UPDATE venta
         SET saldo_pendiente = GREATEST(saldo_pendiente - $1::numeric, 0),
             cuenta_pendiente = (saldo_pendiente - $1::numeric) > 0
         WHERE id = $2`,
        [importe, fiada.id]
      );
    }

    await cliente.query("COMMIT");
    fs.writeFileSync(ARCHIVO_REGISTRO, JSON.stringify(registro, null, 2));

    const deuda = await db.query(
      `SELECT COUNT(DISTINCT cliente_id)::int AS clientes, COALESCE(SUM(saldo_pendiente), 0) AS total
       FROM venta WHERE id = ANY($1) AND saldo_pendiente > 0`,
      [registro.ventas]
    );

    console.log("Datos de prueba cargados:");
    console.log(`  ${registro.productos.length} productos`);
    console.log(`  ${registro.clientes.length} clientes`);
    console.log(`  ${registro.ventas.length} ventas (últimos 45 días)`);
    console.log(`  ${registro.pagos.length} pagos de deudas`);
    console.log(
      `  ${deuda.rows[0].clientes} clientes deben hoy $${Number(deuda.rows[0].total).toLocaleString("es-AR")}`
    );
    console.log(`Registro: ${ARCHIVO_REGISTRO}`);
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}

/* ---------- Borrado ---------- */

async function borrar() {
  if (!fs.existsSync(ARCHIVO_REGISTRO)) {
    console.log("No hay datos de prueba registrados para borrar.");
    return;
  }

  const registro = JSON.parse(fs.readFileSync(ARCHIVO_REGISTRO, "utf8"));
  const cliente = await db.connect();

  try {
    await cliente.query("BEGIN");

    // Pagos hechos sobre ventas de prueba (incluye los que se hayan registrado después desde la app)
    await cliente.query(
      `DELETE FROM pago_venta WHERE venta_id = ANY($1) OR pago_id = ANY($2)`,
      [registro.ventas, registro.pagos]
    );
    await cliente.query(
      `DELETE FROM pago p
       WHERE (p.id = ANY($1) OR p.cliente_id = ANY($2))
         AND NOT EXISTS (SELECT 1 FROM pago_venta pv WHERE pv.pago_id = p.id)`,
      [registro.pagos, registro.clientes]
    );

    // Ventas de prueba y las que se hayan hecho después a clientes de prueba
    const ventas = await cliente.query(
      `SELECT id FROM venta WHERE id = ANY($1) OR cliente_id = ANY($2)`,
      [registro.ventas, registro.clientes]
    );
    const idsVentas = ventas.rows.map((fila) => fila.id);
    await cliente.query(`DELETE FROM pago_venta WHERE venta_id = ANY($1)`, [idsVentas]);
    await cliente.query(`DELETE FROM detalle_venta WHERE venta_id = ANY($1)`, [idsVentas]);
    await cliente.query(`DELETE FROM venta WHERE id = ANY($1)`, [idsVentas]);

    await cliente.query(`DELETE FROM cliente WHERE id = ANY($1)`, [registro.clientes]);

    // Productos de prueba: si alguno quedó en ventas reales, se desactiva en vez de borrarse
    const usados = await cliente.query(
      `SELECT DISTINCT producto_id FROM detalle_venta WHERE producto_id = ANY($1)`,
      [registro.productos]
    );
    const idsUsados = usados.rows.map((fila) => fila.producto_id);
    await cliente.query(
      `UPDATE producto SET activo = FALSE, codigo_barra = NULL WHERE id = ANY($1)`,
      [idsUsados]
    );
    await cliente.query(
      `DELETE FROM producto WHERE id = ANY($1) AND NOT (id = ANY($2))`,
      [registro.productos, idsUsados]
    );

    await cliente.query("COMMIT");
    fs.unlinkSync(ARCHIVO_REGISTRO);

    console.log("Datos de prueba borrados:");
    console.log(`  ${idsVentas.length} ventas, ${registro.clientes.length} clientes`);
    console.log(
      `  ${registro.productos.length - idsUsados.length} productos borrados` +
        (idsUsados.length ? `, ${idsUsados.length} desactivados (estaban en ventas reales)` : "")
    );
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}

(process.argv.includes("--borrar") ? borrar() : cargar())
  .then(() => db.end())
  .catch(async (error) => {
    console.error("Error:", error.message);
    await db.end().catch(() => {});
    process.exitCode = 1;
  });
