# Guía de instalación y demo de PCFix

El [README original](README.md) identifica a los integrantes y describe el proyecto. La demo parte del esquema y los datos originales y aplica el [complemento de integridad](sql/01_integridad_referencial.sql) únicamente en la base nueva.

## Historial de aportes

- [Commits de los integrantes del grupo](https://github.com/GusPinkman/Proyecto-Base-de-datos/commits/main/).
- [Commits de Roald Macedo Boza](https://github.com/GusPinkman/Proyecto-Base-de-datos/commits?author=roaldmacedo-boza).

El historial de la rama de entrega conserva los commits originales con sus autores. Los archivos para la demo se incorporan en un commit aparte.

## Ejecutar en local

Requisitos: Node.js 22.9 o superior y MySQL 8.0.18 o superior. La verificación de esta entrega se hizo con MySQL 8.4.13.

1. Arranca MySQL en local. Copia `.env.example` a `.env` y configura el usuario, la contraseña y el puerto. Para la primera carga usa una base vacía, por ejemplo `pcfix_demo`.
2. Desde la carpeta del proyecto, ejecuta:

   ```bash
   npm ci
   npm run db:init
   npm start
   ```

   En PowerShell, si `npm` está bloqueado por la política de ejecución, usa `npm.cmd`. La inicialización crea el esquema con las 15 tablas, carga los ejemplos y habilita la vista JSON. Se detiene si el esquema elegido ya contiene tablas o vistas.

3. Verifica [el estado de la API](http://127.0.0.1:3000/api/salud). Si cambiaste `PORT`, usa ese puerto en los ejemplos.

## Endpoints

Todas las operaciones usan sentencias SQL directas por medio del cliente MySQL.

| Método y ruta | Uso |
|---|---|
| `GET /api/salud` | Comprobar la conexión con MySQL |
| `GET /api/ordenes?limite=50&pagina=1` | Listar órdenes |
| `POST /api/ordenes` | Registrar orden, estado inicial y diagnóstico dentro de una transacción |
| `GET /api/ordenes/{id}` | Consultar la orden, su historial y diagnóstico |
| `PATCH /api/ordenes/{id}` | Editar los campos enviados y registrar el cambio de estado |
| `POST /api/ordenes/{id}/diagnostico` | Agregar diagnóstico a una orden que aún no lo tiene |
| `DELETE /api/ordenes/{id}` | Eliminar una orden de prueba con su historial y diagnóstico |
| `GET /api/reportes/cobros` | Reporte de pagos confirmados por cliente. Admite `desde`, `hasta`, `minimo` y `formato=csv` |
| `GET /api/ordenes-documentales` | Fichas JSON filtrables por `especialidad` y `estado` |

## Ensayar la presentación

Con la API levantada y los datos de ejemplo cargados, ejecuta `npm run demo` en otra terminal para verificar CRUD, restricciones, transacción, exportación y vista documental usando una orden temporal. Para reproducir la evidencia de índices, ejecuta `npm run db:explain`.

- [Guion y datos de la demo](docs/demo-final.md)
- [Comparativo de optimización ejecutado](docs/optimizacion.md)
