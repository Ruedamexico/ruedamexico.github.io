"""Convierte la pestaña Carreras de la hoja "Base de carreras Rueda México"
(respuesta readCells del conector, con "rows") a datos/carreras.json.
Uso: python3 -I hoja_a_json.py entrada.json salida.json
Las llaves del JSON son los mismos encabezados de la hoja, así la página
lee la base tal cual. Las columnas internas (Notas, Encontrada el) se omiten."""
import json, re, sys

INTERNAS = {"Notas", "Encontrada el", "Tipo de organizador"}

def valor(v):
    if v is None:
        return None
    if isinstance(v, dict):
        if "date" in v: return v["date"]
        if "time" in v: return v["time"][:5]
        if "dateTime" in v: return v["dateTime"]
        if "number" in v: return v["number"]
        if "markdown" in v: return v["markdown"]
        if "value" in v: return valor(v["value"])
        return None
    if isinstance(v, float) and v.is_integer():
        return int(v)
    return v

def main(src, dst):
    data = json.load(open(src, encoding="utf-8"))
    rows = data.get("value", data)["rows"]
    keys = sorted(rows, key=int)
    head = rows[keys[0]]
    out = []
    for k in keys[1:]:
        r = rows[k] + [None] * (len(head) - len(rows[k]))
        rec = {h: valor(x) for h, x in zip(head, r) if h not in INTERNAS}
        nota = str(dict(zip(head, r)).get("Notas") or "")
        if not rec.get("ID") or rec.get("Ficha") == "Cancelada" or "NO publicar" in nota:
            continue
        if re.search(r"sin resultados p|resultados[^.;]*no publicad", nota, re.I) and not rec.get("Resultados"):
            rec["SinResultados"] = True
        out.append(rec)
    out.sort(key=lambda r: (r.get("Fecha") or "9999", r.get("Carrera") or ""))
    with open(dst, "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n]\n")
    print(len(out), "carreras ->", dst)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
