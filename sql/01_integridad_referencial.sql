-- Complemento para la base vacía de la demo, después del esquema original.
-- Las órdenes pueden conservar su equipo aunque se retire una marca opcional.
ALTER TABLE equipo DROP FOREIGN KEY fk_equipo_marca;
ALTER TABLE equipo ADD CONSTRAINT fk_equipo_marca
    FOREIGN KEY (id_marca) REFERENCES marca(id_marca) ON DELETE SET NULL;

-- El historial y el diagnóstico pertenecen a la orden. Las demás relaciones
-- mantienen las reglas del esquema original.
ALTER TABLE historial_estado DROP FOREIGN KEY fk_historial_orden;
ALTER TABLE historial_estado ADD CONSTRAINT fk_historial_orden
    FOREIGN KEY (id_orden) REFERENCES orden_servicio(id_orden) ON DELETE CASCADE;

ALTER TABLE diagnostico DROP FOREIGN KEY fk_diagnostico_orden;
ALTER TABLE diagnostico ADD CONSTRAINT fk_diagnostico_orden
    FOREIGN KEY (id_orden) REFERENCES orden_servicio(id_orden) ON DELETE CASCADE;
