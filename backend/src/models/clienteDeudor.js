// Model de cliente deudor
const db = require("../db");

// Todos los clientes, con un resumen de lo que deben hoy:
// cuántas ventas tienen saldo, cuánto suman y desde cuándo deben.
async function obtener_deudores() {
  const resultado = await db.query(`
    SELECT
      c.*,
      COUNT(v.id)::int AS ventas_pendientes,
      COALESCE(SUM(v.saldo_pendiente), 0) AS deuda_total,
      MIN(v.fecha_venta) AS deuda_desde
    FROM cliente c
    LEFT JOIN venta v
      ON v.cliente_id = c.id
     AND v.finalizada = TRUE
     AND COALESCE(v.saldo_pendiente, 0) > 0
    GROUP BY c.id
    ORDER BY deuda_total DESC, c.apellido ASC, c.nombre ASC
  `);
  return resultado.rows;
}
// Buscar clientes mientras se escribe (autocompletar).
// Cada palabra tiene que aparecer en el nombre, el apellido o el apodo,
// en cualquier orden. Primero van los que empiezan con lo escrito.
const LIMITE_BUSQUEDA = 10;

function escaparLike(texto) {
  return texto.replace(/[\\%_]/g, "\\$&");
}

async function buscarCliente(texto) {
  try {
    const palabras = String(texto || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    if (palabras.length === 0) {
      return [];
    }

    const valores = palabras.map((palabra) => `%${escaparLike(palabra)}%`);
    const condiciones = palabras.map(
      (_, indice) =>
        `(nombre ILIKE $${indice + 1} OR apellido ILIKE $${indice + 1} OR COALESCE(apodo, '') ILIKE $${indice + 1})`
    );

    valores.push(`${escaparLike(palabras[0])}%`);
    const prefijo = `$${valores.length}`;

    valores.push(LIMITE_BUSQUEDA);
    const limite = `$${valores.length}`;

    const query = `
      SELECT *
      FROM cliente
      WHERE ${condiciones.join(" AND ")}
      ORDER BY
        (nombre ILIKE ${prefijo} OR apellido ILIKE ${prefijo} OR COALESCE(apodo, '') ILIKE ${prefijo}) DESC,
        apellido,
        nombre
      LIMIT ${limite}
    `;

    const resultado = await db.query(query, valores);

    return resultado.rows;
  } catch (error) {
    console.error("Error al buscar cliente:", error);
    throw error;
  }
}
// Funcion para crear un nuevo cliente
async function crearClienteDeudor(nombre, apellido, apodo, telefono) {
  try {
    const query = `
        INSERT INTO cliente(nombre, apellido, apodo, telefono)
        VALUES($1, $2, $3, $4)
        RETURNING *
    `;
    const telefonoNormalizado = String(telefono || "").replace(/\D/g, "") || null;
    const valores = [nombre, apellido, apodo, telefonoNormalizado];
    
    const resultado = await db.query(query, valores);
    console.log("¡Cliente agregado con éxito!");
    
    // Devuelve el nuevo cliente deudor 
    return resultado.rows[0]; 
  } catch (error) {
    console.error("Error al guardar el cliente en la base de datos:", error);
    throw error;
  }
}

async function actualizarTelefono(clienteId, telefono) {
  const resultado = await db.query(
    `
      UPDATE cliente
      SET telefono = $1
      WHERE id = $2
      RETURNING *
    `,
    [telefono, clienteId]
  );

  return resultado.rows[0] || null;
}

async function actualizarCliente({
  clienteId,
  nombre,
  apellido,
  apodo,
  telefono,
}) {
  const resultado = await db.query(
    `
      UPDATE cliente
      SET
        nombre = $1,
        apellido = $2,
        apodo = $3,
        telefono = $4
      WHERE id = $5
      RETURNING *
    `,
    [nombre, apellido, apodo, telefono, clienteId]
  );

  return resultado.rows[0] || null;
}

// Exportamos todas las funciones para que el controlador pueda usarlas
module.exports = {
  obtener_deudores,
  buscarCliente,
  crearClienteDeudor,
  actualizarTelefono,
  actualizarCliente
};
