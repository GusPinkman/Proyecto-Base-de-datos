# Optimización del historial de órdenes por equipo

En PCFix es común buscar las órdenes de un equipo en un rango de fechas y verlas ordenadas por ingreso. El índice de [TABLA. SQL](../TABLA.%20SQL) es `idx_orden_equipo_fecha (id_equipo, fecha_ingreso)`. Busca primero por igualdad de equipo y luego recorre el rango de fechas en el índice.

## Prueba en MySQL 8.4.13

Se ejecutó [04_optimizacion.sql](../sql/04_optimizacion.sql) con 10 000 filas sintéticas en una tabla temporal. Se mantuvieron la consulta, los datos y la sesión entre ambas mediciones. La consulta devuelve 7 filas, así que la selectividad es `7 / 10000 = 0.0007`, equivalente a **0.07 %**.

| Resultado | Antes | Después |
|---|---:|---:|
| Acceso de `EXPLAIN` | `ALL` | `range` |
| Índice elegido | Ninguno | `idx_benchmark_equipo_fecha` |
| Filas recorridas por el acceso | 10 000 | 7 |
| Costo estimado del plan | 2042 | 2.42 |
| Tiempo real de la operación superior | 2.21 ms | 0.0108 ms |

Extractos de la ejecución:

```text
Antes:
Sort: pcfix_plan_orden.fecha_ingreso (cost=2042 rows=19446)
(actual time=2.21..2.21 rows=7 loops=1)
Table scan on pcfix_plan_orden
(actual time=0.225..1.74 rows=10000 loops=1)

Después:
Filter: id_equipo = 6 and fecha_ingreso between '2025-03-01' and '2025-03-07'
(cost=2.42 rows=7) (actual time=0.008..0.0108 rows=7 loops=1)
Covering index range scan using idx_benchmark_equipo_fecha
(actual time=0.0067..0.0078 rows=7 loops=1)
```

Las 19 446 filas del primer plan son una estimación. `EXPLAIN ANALYZE` registró que el escaneo leyó las 10 000 filas reales. Después, el motor leyó directamente el rango, devolvió las mismas siete órdenes y evitó ordenar el resultado por separado. Los tiempos dependen del equipo y de la ejecución.

Reproduce el ensayo con `npm run db:explain`.
