# PCFix

API para gestionar órdenes de reparación y mantenimiento de computadoras. El backend usa SQL directo sobre MySQL para registrar órdenes, seguir los diagnósticos y consultar cobros.

## Integrantes

- Gustavo Alpaca Ticona (GusPinkman)
- Roald Macedo Boza
- Rodrigo Velasquez Bonilla
- Edu Provincia Cuba

## Instalación local

Requiere Node.js 22.9 o superior y MySQL 8.0.18 o superior. La demo se verificó con MySQL 8.4.13.

1. Inicia MySQL y abre una terminal en la raíz del repositorio.
2. Crea `.env` a partir de [`.env.example`](.env.example). En PowerShell, usa `Copy-Item .env.example .env` si aún no tienes ese archivo.
3. En `.env`, configura `DB_HOST`, `DB_PORT`, `DB_USER` y `DB_PASSWORD` para tu instancia. Para el primer ensayo, pon en `DB_NAME` el nombre de una base nueva, por ejemplo `pcfix_demo`. El usuario de MySQL debe poder crear esa base y sus objetos.
4. Ejecuta estos comandos en PowerShell. En otras terminales, usa `npm` en lugar de `npm.cmd`.

   ```powershell
   npm.cmd ci
   npm.cmd run db:init
   npm.cmd start
   ```

5. Con la API en ejecución, abre [el endpoint de salud](http://127.0.0.1:3000/api/salud). Si configuraste otro `PORT`, usa ese puerto.

El comando `db:init` aplica el [DDL de las 15 tablas](TABLA.%20SQL), las [reglas referenciales](sql/01_integridad_referencial.sql), la [vista JSON](sql/03_ordenes_documentales.sql) y los [datos de ejemplo](02_dml_poblado_datos.sql). Si la base ya contiene tablas o vistas, usa otro `DB_NAME` para una nueva inicialización.

## Ensayo de la demo

Deja la API funcionando y abre otra terminal en la raíz del repositorio.

```powershell
npm.cmd run demo
npm.cmd run db:explain
```

El primer comando recorre el CRUD, provoca los errores `CHECK` y `UNIQUE`, comprueba el `ROLLBACK`, revisa la exportación CSV y consulta la ficha híbrida JSON. El segundo ejecuta `EXPLAIN` antes y después del índice sobre datos de prueba.

- [Guion de la demo y solicitudes de ejemplo](docs/demo-final.md)
- [Guía de endpoints](GUIA_FINAL.md#endpoints)
- [Comparativo de planes de ejecución](docs/optimizacion.md)
