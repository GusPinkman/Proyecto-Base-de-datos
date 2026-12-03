-- La vista conserva las 15 entidades y construye una ficha JSON del modelo SQL.
CREATE VIEW v_ordenes_documentales AS
SELECT o.id_orden,
       JSON_OBJECT(
           'id_orden', o.id_orden,
           'fecha_ingreso', CAST(o.fecha_ingreso AS CHAR),
           'problema_reportado', o.problema_reportado,
           'tecnico', JSON_OBJECT(
               'id_tecnico', t.id_tecnico, 'nombre', t.nombre, 'especialidad', t.especialidad
           ),
           'estado', JSON_OBJECT('id_estado', es.id_estado, 'nombre', es.nombre),
           'servicios', COALESCE((
               SELECT JSON_ARRAYAGG(JSON_OBJECT(
                   'id_detalle', d.id_detalle, 'id_tipo_servicio', ts.id_tipo_servicio,
                   'nombre', ts.nombre, 'cantidad', d.cantidad, 'precio_unitario', d.precio_unitario
               ))
               FROM detalle_servicio AS d
               JOIN tipo_servicio AS ts ON ts.id_tipo_servicio = d.id_tipo_servicio
               WHERE d.id_orden = o.id_orden
           ), JSON_ARRAY())
       ) AS datos
FROM orden_servicio AS o
JOIN tecnico AS t ON t.id_tecnico = o.id_tecnico
JOIN estado_orden AS es ON es.id_estado = o.id_estado;
