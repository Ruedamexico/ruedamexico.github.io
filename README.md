# Sitio ruedamexico.com.mx

- `index.html`: la página completa (inicio, calendario, ficha de cada carrera, organizadores).
- `datos/carreras.json`: las carreras. Las llaves son los mismos encabezados de la hoja
  "Base de carreras Rueda México" (pestaña Carreras). Se omiten Notas, Encontrada el y Tipo de organizador.
  No se muestran las carreras "Cancelada" ni las que ya pasaron (la ficha sigue abriendo).
- `herramientas/hoja_a_json.py`: convierte la lectura de la hoja (readCells) a `datos/carreras.json`.

Para actualizar: leer la hoja, correr el script, subir `datos/carreras.json` al hosting.

## Cómo llenar los campos para que la ficha se vea completa
- Horarios del día: una línea por horario, "07:00 Entrega de números", "08:00 Salida".
- Entrega de kit: una línea por momento, "Sábado 12 dic: 12:00 a 17:00 en ...", "Domingo: 6:30 a 7:30 en la salida".
- Categorías: separadas por coma o punto y coma.
- Premiación: texto libre y, para tabla por lugar, una línea por categoría: "Élite: 25000, 20000, 17000".
- Precios: una línea por precio, "Preventa: $400", "Día de la carrera: $500".
- Reglas y Redes del organizador: una por línea (redes como [Facebook](https://...)).
- Ubicación salida, Ruta GPX, Convocatoria / flyer: enlace. Flyer: enlace a imagen (o ruta img/flyers/C001.jpg en el repo).

## Tienda (compra y venta)
- `js/tienda.js`: `#tienda`, `#tienda/mis`, `#articulo-N`, `#vender`, `#vender-N`, bloque en el inicio y tabla en `#admin`.
- `herramientas/tienda.sql`: se corre en Supabase > SQL Editor ANTES de publicar la página. Se puede volver a correr.
- Ver es público. Contactar y vender piden cuenta con CURP bien formado, ser mayor de edad e identificación aprobada en `#admin` (`#identidad`).
- La foto de la identificación va al bucket privado `identidades` y se borra al aprobar o rechazar.
- `#privacidad`: llenar `RM_CFG.responsable` en `index.html` antes de publicar.
- Los anuncios duran 60 días y se renuevan gratis. Con 3 reportes de personas distintas se ocultan hasta que un admin los revise.
