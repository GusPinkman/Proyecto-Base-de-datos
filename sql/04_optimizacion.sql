-- La tabla temporal se elimina al cerrar esta conexión. No toca las órdenes de PCFix.
CREATE TEMPORARY TABLE pcfix_plan_orden (
    id_orden INT PRIMARY KEY,
    id_equipo INT NOT NULL,
    fecha_ingreso DATE NOT NULL
) ENGINE=InnoDB;

INSERT INTO pcfix_plan_orden (id_orden, id_equipo, fecha_ingreso)
WITH digitos AS (
    SELECT 0 AS d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
    UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
), numeros AS (
    SELECT a.d + 10 * b.d + 100 * c.d + 1000 * d.d AS n
    FROM digitos AS a CROSS JOIN digitos AS b CROSS JOIN digitos AS c CROSS JOIN digitos AS d
)
SELECT n + 1, MOD(n, 100) + 1, DATE_ADD('2025-01-01', INTERVAL FLOOR(n / 100) DAY)
FROM numeros;

SELECT 'Antes del índice' AS etapa;
EXPLAIN FORMAT=TRADITIONAL
SELECT id_orden, fecha_ingreso FROM pcfix_plan_orden
WHERE id_equipo = 6 AND fecha_ingreso BETWEEN '2025-03-01' AND '2025-03-07'
ORDER BY fecha_ingreso;
EXPLAIN ANALYZE
SELECT id_orden, fecha_ingreso FROM pcfix_plan_orden
WHERE id_equipo = 6 AND fecha_ingreso BETWEEN '2025-03-01' AND '2025-03-07'
ORDER BY fecha_ingreso;

CREATE INDEX idx_benchmark_equipo_fecha ON pcfix_plan_orden (id_equipo, fecha_ingreso);

SELECT 'Después del índice' AS etapa;
EXPLAIN FORMAT=TRADITIONAL
SELECT id_orden, fecha_ingreso FROM pcfix_plan_orden
WHERE id_equipo = 6 AND fecha_ingreso BETWEEN '2025-03-01' AND '2025-03-07'
ORDER BY fecha_ingreso;
EXPLAIN ANALYZE
SELECT id_orden, fecha_ingreso FROM pcfix_plan_orden
WHERE id_equipo = 6 AND fecha_ingreso BETWEEN '2025-03-01' AND '2025-03-07'
ORDER BY fecha_ingreso;

SELECT COUNT(*) AS total_filas,
       SUM(id_equipo = 6 AND fecha_ingreso BETWEEN '2025-03-01' AND '2025-03-07') AS filas_filtradas
FROM pcfix_plan_orden;
