# Sitio ruedamexico.com.mx

- `index.html`: la página completa (inicio, calendario, ficha de cada carrera, organizadores).
- `datos/carreras.json`: las carreras. Las llaves son los mismos encabezados de la hoja
  "Base de carreras Rueda México" (pestaña Carreras). Se omiten Notas, Encontrada el y Tipo de organizador.
  No se muestran las carreras "Cancelada" ni las que ya pasaron (la ficha sigue abriendo).
- `herramientas/hoja_a_json.py`: convierte la lectura de la hoja (readCells) a `datos/carreras.json`.

Para actualizar: leer la hoja, correr el script, subir `datos/carreras.json` al hosting.
