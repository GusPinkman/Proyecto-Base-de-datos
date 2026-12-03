# Demo final de PCFix

Trabajen en una base de demostración inicializada con los datos de ejemplo. Mantengan abiertas la terminal con la API, otra terminal para las peticiones y el cliente SQL. Presenten el código y la base local, sin diapositivas.

## 0:00 a 6:00 - CRUD y transacción

Muestren las sentencias de [ordenes.js](../src/ordenes.js). El POST inserta en `orden_servicio`, `historial_estado` y `diagnostico`. Las tres escrituras comparten la transacción de [db.js](../src/db.js).

1. Envíen `POST /api/ordenes` con un costo de `-1.00`. La base debe responder `CHECK` y la API debe devolver HTTP 422.
2. Envíen un POST con un técnico inexistente en el diagnóstico, manteniendo válido el técnico de la orden. La orden y el historial se habrán insertado dentro de la transacción. Al fallar la FK del diagnóstico, el `ROLLBACK` debe dejar cero órdenes con ese texto de prueba.
3. Envíen el POST válido y anoten el `id_orden`. Muestren los tres registros devueltos después del `COMMIT`.
4. Intenten crear otro diagnóstico para el mismo ID con `POST /api/ordenes/{id}/diagnostico`. El `UNIQUE` sobre `diagnostico.id_orden` debe devolver HTTP 409.
5. Busquen el nuevo ID en `GET /api/ordenes`. Cambien el estado con `PATCH /api/ordenes/{id}` y muestren la nueva fila del historial. Borren esa orden de prueba con `DELETE /api/ordenes/{id}` y confirmen con un GET que el ID ya no aparece.

Ejemplo para el POST válido de la demo.

```json
{
  "id_equipo": 1,
  "id_tecnico": 1,
  "id_estado": 2,
  "fecha_ingreso": "2026-12-09",
  "problema_reportado": "La PC no inicia - demo PCFix",
  "costo_estimado": "75.00",
  "diagnostico": {
    "fecha_diagnostico": "2026-12-09",
    "descripcion": "Revisión inicial de la fuente",
    "solucion_recomendada": "Probar una fuente de repuesto"
  }
}
```

El [script complementario de integridad](../sql/01_integridad_referencial.sql) agrega las acciones referenciales a la base de la demo. `ON DELETE CASCADE` limpia el historial y el diagnóstico de la orden de prueba. Las órdenes con pagos, repuestos usados o detalles de servicio conservan sus referencias por defecto. `ON DELETE SET NULL` en `equipo.id_marca` permite quitar una marca opcional sin eliminar el equipo.

## 6:00 a 9:00 - Reporte y exportación

Muestren la consulta `consultaCobros` de [reportes.js](../src/reportes.js). Une `pago`, `orden_servicio`, `equipo` y `cliente`, filtra pagos confirmados por fecha, agrupa por cliente y usa `HAVING` para aplicar el monto mínimo a la suma.

- Resultado JSON: [cobros de octubre a noviembre, mínimo 100](http://127.0.0.1:3000/api/reportes/cobros?desde=2026-10-01&hasta=2026-11-30&minimo=100).
- Descarga CSV: [mismos filtros en CSV](http://127.0.0.1:3000/api/reportes/cobros?desde=2026-10-01&hasta=2026-11-30&minimo=100&formato=csv).

Abran el CSV y comparen sus filas con el resultado JSON. La consulta suma cada pago una sola vez, porque el recorrido desde pago hasta cliente usa relaciones de muchos a uno.

## 9:00 a 12:00 - Módulo híbrido

Muestren la ficha de la orden 5 a través de la [vista SQL](../sql/03_ordenes_documentales.sql) y del endpoint `GET /api/ordenes-documentales`. La vista usa cinco tablas.

| Tabla | Datos usados en la ficha |
|---|---|
| `orden_servicio` | ID, fecha y problema de la orden |
| `tecnico` | Objeto con el técnico y su especialidad |
| `estado_orden` | Objeto con el estado de la orden |
| `detalle_servicio` | Renglones con cantidad y precio |
| `tipo_servicio` | Nombre del servicio en cada renglón |

```sql
SELECT datos
FROM v_ordenes_documentales
WHERE JSON_UNQUOTE(JSON_EXTRACT(datos, '$.tecnico.especialidad')) = 'Reparacion de equipos'
  AND JSON_UNQUOTE(JSON_EXTRACT(datos, '$.estado.nombre')) = 'Entregada'
ORDER BY id_orden;
```

El documento devuelve técnico y estado una sola vez y reúne los servicios en un arreglo de tamaño variable. Es útil para mostrar una ficha completa de atención o enviarla a un consumidor que espera JSON. Las tablas son la fuente de datos y conservan sus restricciones. La vista arma el documento al consultar las tablas y evita duplicar datos almacenados. Sigue ejecutando los JOIN de origen al consultarla.

## 12:00 a 15:00 - Participación

Cada integrante dice su nombre y explica qué parte le costó más, qué decisión tomó y cómo comprobó que funcionaba. Si participan cuatro, confirmen con la profesora cómo repartir el bloque.

## Modelo para explicar en la defensa

Muestren el [esquema relacional original](../TABLA.%20SQL). Un cliente puede tener varios equipos y cada equipo puede entrar en varias órdenes de servicio. Una orden tiene un técnico y un estado actual, y su historial registra cada cambio. La orden admite un diagnóstico principal por la restricción `UNIQUE`.

`detalle_servicio` y `repuesto_utilizado` representan relaciones muchos a muchos. Cada detalle guarda un servicio o repuesto, su cantidad y el precio aplicado en esa orden. Los nombres y descripciones de tipos de servicio, marcas y estados quedan en sus respectivos catálogos. Así se evitan grupos repetidos dentro de una fila y actualizar un catálogo no exige editar todas las órdenes.

## Evidencia de optimización

Dejen disponible [el comparativo de EXPLAIN](optimizacion.md) y su [script reproducible](../sql/04_optimizacion.sql). El índice ya está en el esquema de PCFix y el ensayo usa una tabla temporal para construir una línea base comparable.
