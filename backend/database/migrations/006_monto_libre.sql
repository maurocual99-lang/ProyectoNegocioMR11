/*
 * Monto libre: un importe que se cobra en la venta sin ser un producto
 * cargado (por ejemplo "Varios"). El renglón no tiene producto_id y se
 * identifica por su descripción. No descuenta stock.
 */

ALTER TABLE detalle_venta
ALTER COLUMN producto_id DROP NOT NULL;

ALTER TABLE detalle_venta
ADD COLUMN IF NOT EXISTS descripcion VARCHAR(120);

ALTER TABLE detalle_venta
DROP CONSTRAINT IF EXISTS detalle_venta_producto_o_descripcion;

ALTER TABLE detalle_venta
ADD CONSTRAINT detalle_venta_producto_o_descripcion
CHECK (
  producto_id IS NOT NULL
  OR descripcion IS NOT NULL
);
