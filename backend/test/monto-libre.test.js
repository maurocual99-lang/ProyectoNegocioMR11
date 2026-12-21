const test = require("node:test");
const assert = require("node:assert/strict");

/*
 * Base simulada: registra cada consulta y responde según su contenido.
 * `datos` describe la venta, sus renglones y los productos.
 */
function crearModelo(datos) {
  const consultas = [];

  async function responder(sql, parametros = []) {
    const consulta = String(sql).replace(/\s+/g, " ").trim();
    consultas.push({ consulta, parametros });

    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(consulta)) {
      return { rows: [], rowCount: 0 };
    }

    if (consulta.startsWith("SELECT id, finalizada FROM venta")) {
      return { rows: datos.venta ? [datos.venta] : [], rowCount: datos.venta ? 1 : 0 };
    }

    if (consulta.includes("SELECT id, total, cliente_id, cuenta_pendiente")) {
      return { rows: [datos.venta], rowCount: 1 };
    }

    if (consulta.includes("SELECT dv.producto_id, dv.cantidad, p.nombre")) {
      return { rows: datos.renglones, rowCount: datos.renglones.length };
    }

    if (consulta.startsWith("SELECT * FROM producto WHERE id = $1")) {
      const producto = (datos.productos || []).find(
        (item) => item.id === Number(parametros[0])
      );
      return { rows: producto ? [producto] : [], rowCount: producto ? 1 : 0 };
    }

    if (consulta.startsWith("SELECT cantidad FROM detalle_venta")) {
      const cantidad = datos.cantidadEnVenta || 0;
      return cantidad > 0
        ? { rows: [{ cantidad: String(cantidad) }], rowCount: 1 }
        : { rows: [], rowCount: 0 };
    }

    // Stock, total de la venta, inserciones y el resumen final.
    return { rows: [], rowCount: 1 };
  }

  const client = { query: responder, release() {} };
  const db = { query: responder, connect: async () => client };

  const dbPath = require.resolve("../src/db");
  const modelPath = require.resolve("../src/models/venta");
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
  delete require.cache[modelPath];

  return { modelo: require(modelPath), consultas };
}

function consultasQueEmpiezanCon(consultas, inicio) {
  return consultas.filter(({ consulta }) => consulta.startsWith(inicio));
}

const ventaAbierta = {
  id: 5,
  total: "1500.00",
  cliente_id: null,
  cuenta_pendiente: false,
  finalizada: false,
  monto_pagado_inicial: "0",
};

test("al finalizar, el monto libre no descuenta stock y el producto sí", async () => {
  const { modelo, consultas } = crearModelo({
    venta: ventaAbierta,
    renglones: [
      { producto_id: 10, cantidad: 2, nombre: "Gaseosa" },
      { producto_id: null, cantidad: 1, nombre: null },
    ],
  });

  await modelo.finalizarVenta(5, 0);

  const descuentos = consultasQueEmpiezanCon(consultas, "UPDATE producto");
  assert.equal(descuentos.length, 1);
  assert.deepEqual(descuentos[0].parametros, [2, 10]);
  assert.equal(consultasQueEmpiezanCon(consultas, "UPDATE venta SET finalizada = TRUE").length, 1);
});

test("una venta con solo un monto libre se puede finalizar", async () => {
  const { modelo, consultas } = crearModelo({
    venta: ventaAbierta,
    renglones: [{ producto_id: null, cantidad: 1, nombre: null }],
  });

  await modelo.finalizarVenta(5, 0);

  assert.equal(consultasQueEmpiezanCon(consultas, "UPDATE producto").length, 0);
  assert.equal(consultasQueEmpiezanCon(consultas, "UPDATE venta SET finalizada = TRUE").length, 1);
});

test("un monto libre sin descripción se guarda como Varios y redondeado", async () => {
  const { modelo, consultas } = crearModelo({ venta: ventaAbierta });

  const resultado = await modelo.agregarMontoLibre(5, "1234.567", "   ");

  assert.equal(resultado.error, undefined);
  const inserciones = consultasQueEmpiezanCon(consultas, "INSERT INTO detalle_venta");
  assert.equal(inserciones.length, 1);
  assert.deepEqual(inserciones[0].parametros, [5, "Varios", 1234.57]);
});

test("un monto libre conserva la descripción indicada", async () => {
  const { modelo, consultas } = crearModelo({ venta: ventaAbierta });

  await modelo.agregarMontoLibre(5, 500, "Recarga celular");

  const [insercion] = consultasQueEmpiezanCon(consultas, "INSERT INTO detalle_venta");
  assert.deepEqual(insercion.parametros, [5, "Recarga celular", 500]);
});

test("un monto libre inválido no se guarda", async () => {
  for (const monto of [0, -50, "abc", ""]) {
    const { modelo, consultas } = crearModelo({ venta: ventaAbierta });

    const resultado = await modelo.agregarMontoLibre(5, monto, "");

    assert.ok(resultado.error, `debería rechazar ${JSON.stringify(monto)}`);
    assert.equal(consultasQueEmpiezanCon(consultas, "INSERT INTO detalle_venta").length, 0);
  }
});

test("no se agrega un monto libre a una venta finalizada", async () => {
  const { modelo, consultas } = crearModelo({
    venta: { ...ventaAbierta, finalizada: true },
  });

  const resultado = await modelo.agregarMontoLibre(5, 100, "");

  assert.equal(resultado.error, "La venta ya fue finalizada.");
  assert.equal(consultasQueEmpiezanCon(consultas, "INSERT INTO detalle_venta").length, 0);
});

const yerba = {
  id: 20,
  nombre: "Yerba suelta",
  precio: "900.00",
  stock: "5",
  categoria: "Almacen",
  tipo_venta: "UNIDAD",
  codigo_barra: null,
};

test("un producto por unidad sin código se agrega por id con su cantidad", async () => {
  const { modelo, consultas } = crearModelo({ venta: ventaAbierta, productos: [yerba] });

  const resultado = await modelo.agregarProductoPorId(5, 20, 3);

  assert.equal(resultado.error, undefined);
  const [insercion] = consultasQueEmpiezanCon(consultas, "INSERT INTO detalle_venta");
  assert.deepEqual(insercion.parametros, [5, 20, "900.00", 3]);
});

test("agregar por id respeta el stock contando lo que ya está en la venta", async () => {
  const { modelo, consultas } = crearModelo({
    venta: ventaAbierta,
    productos: [yerba],
    cantidadEnVenta: 3,
  });

  const resultado = await modelo.agregarProductoPorId(5, 20, 3);

  assert.match(resultado.error, /Stock insuficiente/);
  assert.equal(consultasQueEmpiezanCon(consultas, "INSERT INTO detalle_venta").length, 0);
  assert.equal(consultasQueEmpiezanCon(consultas, "UPDATE detalle_venta").length, 0);
});

test("no se agregan productos a una venta ya finalizada", async () => {
  const { modelo, consultas } = crearModelo({
    venta: { ...ventaAbierta, finalizada: true },
    productos: [yerba],
  });

  const resultado = await modelo.agregarProductoPorId(5, 20, 1);

  assert.equal(resultado.error, "La venta ya fue finalizada.");
  assert.equal(consultasQueEmpiezanCon(consultas, "INSERT INTO detalle_venta").length, 0);
});

test("agregar por id rechaza cantidades no enteras y productos por peso", async () => {
  const queso = { ...yerba, id: 21, nombre: "Queso", tipo_venta: "PESO" };
  const { modelo } = crearModelo({ venta: ventaAbierta, productos: [yerba, queso] });

  assert.ok((await modelo.agregarProductoPorId(5, 20, 1.5)).error);
  assert.ok((await modelo.agregarProductoPorId(5, 20, 0)).error);
  assert.match((await modelo.agregarProductoPorId(5, 21, 1)).error, /se vende por peso/);
});
