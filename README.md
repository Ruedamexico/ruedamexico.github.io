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
