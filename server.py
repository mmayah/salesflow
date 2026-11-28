#!/usr/bin/env python3
"""SalesFlow: small sales management app. Python standard library only."""
import json, sqlite3, os, sys, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

DB = os.environ.get("SALESFLOW_DB", os.path.join(os.path.dirname(__file__), "salesflow.db"))
STATIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")

SCHEMA = """
CREATE TABLE IF NOT EXISTS reps(id INTEGER PRIMARY KEY, name TEXT NOT NULL, region TEXT, phone TEXT);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT NOT NULL, price REAL NOT NULL);
CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, name TEXT NOT NULL, type TEXT DEFAULT 'hospital',
  city TEXT, contact TEXT, phone TEXT, rep_id INTEGER, notes TEXT);
CREATE TABLE IF NOT EXISTS deals(id INTEGER PRIMARY KEY, account_id INTEGER, product_id INTEGER, rep_id INTEGER,
  units INTEGER DEFAULT 0, stage TEXT DEFAULT 'lead', created TEXT);
CREATE TABLE IF NOT EXISTS targets(id INTEGER PRIMARY KEY, rep_id INTEGER, product_id INTEGER, month TEXT, units INTEGER,
  UNIQUE(rep_id, product_id, month));
CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY, rep_id INTEGER, product_id INTEGER, account_id INTEGER,
  units INTEGER, date TEXT);
CREATE TABLE IF NOT EXISTS followups(id INTEGER PRIMARY KEY, account_id INTEGER, rep_id INTEGER, due TEXT,
  note TEXT, done INTEGER DEFAULT 0);
"""
CREATE_CT = "CREATE TABLE IF NOT EXISTS ctypes(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE)"
STAGES = ["lead", "visit", "proposal", "negotiation", "won", "lost"]
TABLES = {
    "reps": ["name", "region", "phone"],
    "products": ["name", "price", "discount"],
    "accounts": ["name", "type", "city", "contact", "phone", "rep_id", "notes"],
    "deals": ["account_id", "product_id", "rep_id", "units", "stage", "created"],
    "targets": ["rep_id", "product_id", "month", "units"],
    "sales": ["rep_id", "product_id", "account_id", "units", "date"],
    "ctypes": ["name"],
    "followups": ["account_id", "rep_id", "due", "note", "done"],
}

def db():
    c = sqlite3.connect(DB); c.row_factory = sqlite3.Row; return c

def init():
    c = db(); c.executescript(SCHEMA); c.execute(CREATE_CT)
    if 'discount' not in [r[1] for r in c.execute('pragma table_info(products)')]:
        c.execute('alter table products add column discount REAL DEFAULT 0')
    if not c.execute("select count(*) from reps").fetchone()[0]:
        seed(c)
    c.commit(); c.close()

def seed(c):
    m = datetime.date.today().strftime("%Y-%m")
    d = datetime.date.today()
    c.executemany("insert into reps(name,region,phone) values(?,?,?)",
        [("هبة", "المنوفية", ""), ("أحمد", "الغربية", ""), ("كريم", "القاهرة", "")])
    c.executemany("insert into products(name,price) values(?,?)",
        [("Oxazolid Tab", 108), ("Pharmabilast Syrup", 44.8), ("Azropharm Tab", 60.2), ("Povixil", 85)])
    c.executemany("insert into accounts(name,type,city,contact,phone,rep_id,notes) values(?,?,?,?,?,?,?)",
        [("مستشفى النحاس التخصصي", "hospital", "الشهداء", "د. مدير المشتريات", "", 1, ""),
         ("مركز طبي نموذجي", "center", "شبين الكوم", "", "", 1, ""),
         ("مستشفى الأمل", "hospital", "طنطا", "", "", 2, ""),
         ("مستشفى النيل", "hospital", "القاهرة", "", "", 3, "")])
    for acc, prod, rep, u, st in [(1,4,1,200,"negotiation"),(2,4,1,80,"visit"),(3,1,2,300,"proposal"),
                                  (4,3,3,120,"lead"),(1,1,1,150,"won"),(3,2,2,60,"lost")]:
        c.execute("insert into deals(account_id,product_id,rep_id,units,stage,created) values(?,?,?,?,?,?)",
                  (acc, prod, rep, u, st, d.isoformat()))
    for rep in (1, 2, 3):
        for prod, u in ((1, 900), (2, 60), (3, 90), (4, 100)):
            c.execute("insert into targets(rep_id,product_id,month,units) values(?,?,?,?)", (rep, prod, m, u))
    for rep, prod, acc, u in [(1,1,1,640),(1,2,2,17),(1,3,1,30),(2,1,3,420),(2,3,3,35),(3,1,4,300),(3,4,4,40)]:
        c.execute("insert into sales(rep_id,product_id,account_id,units,date) values(?,?,?,?,?)",
                  (rep, prod, acc, u, d.isoformat()))
    c.execute("insert into followups(account_id,rep_id,due,note) values(1,1,?,?)",
              (d.isoformat(), "متابعة عرض Povixil"))
    c.execute("insert into followups(account_id,rep_id,due,note) values(3,2,?,?)",
              ((d - datetime.timedelta(days=2)).isoformat(), "ميعاد زيارة فاتت"))

def report(month):
    c = db()
    rows = c.execute("""
      select r.id rep_id, r.name rep, p.id product_id, p.name product, p.price*(1-coalesce(p.discount,0)/100.0) price,
        coalesce((select units from targets t where t.rep_id=r.id and t.product_id=p.id and t.month=?),0) target_units,
        coalesce((select sum(units) from sales s where s.rep_id=r.id and s.product_id=p.id and substr(s.date,1,7)=?),0) ach_units
      from reps r cross join products p order by r.name, p.name""", (month, month)).fetchall()
    reps = {}
    for x in rows:
        if not x["target_units"] and not x["ach_units"]: continue
        # same price on both sides, so value % always equals unit %
        r = reps.setdefault(x["rep_id"], {"rep": x["rep"], "lines": [], "target_value": 0, "ach_value": 0,
                                         "target_units": 0, "ach_units": 0})
        tv, av = x["target_units"] * x["price"], x["ach_units"] * x["price"]
        r["lines"].append({"product": x["product"], "price": round(x["price"], 2), "target_units": x["target_units"],
            "ach_units": x["ach_units"], "target_value": round(tv, 2), "ach_value": round(av, 2),
            "pct": round(100 * x["ach_units"] / x["target_units"], 2) if x["target_units"] else None})
        r["target_value"] += tv; r["ach_value"] += av
        r["target_units"] += x["target_units"]; r["ach_units"] += x["ach_units"]
    out = list(reps.values())
    for r in out:
        r["target_value"] = round(r["target_value"], 2); r["ach_value"] = round(r["ach_value"], 2)
        r["pct"] = round(100 * r["ach_value"] / r["target_value"], 2) if r["target_value"] else None
    tot = {"target_value": round(sum(r["target_value"] for r in out), 2),
           "ach_value": round(sum(r["ach_value"] for r in out), 2)}
    tot["pct"] = round(100 * tot["ach_value"] / tot["target_value"], 2) if tot["target_value"] else None
    pipe = c.execute("""select d.stage, count(*) n, coalesce(sum(d.units*p.price*(1-coalesce(p.discount,0)/100.0)),0) value
        from deals d join products p on p.id=d.product_id group by d.stage""").fetchall()
    od = c.execute("select count(*) from followups where done=0 and due < ?", (datetime.date.today().isoformat(),)).fetchone()[0]
    c.close()
    return {"month": month, "reps": out, "total": tot, "pipeline": [dict(x) for x in pipe], "overdue_followups": od}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, obj, ctype="application/json"):
        b = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.send_header("Content-Type", ctype + "; charset=utf-8")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")
    def route(self, method):
        u = urlparse(self.path); parts = [p for p in u.path.split("/") if p]; q = parse_qs(u.query)
        if parts[:1] != ["api"]:
            f = "index.html" if not parts else os.path.basename(u.path)
            p = os.path.join(STATIC, f)
            if not os.path.isfile(p): return self.send(404, {"error": "not found"})
            ct = {"html": "text/html", "js": "application/javascript", "css": "text/css"}.get(f.rsplit(".", 1)[-1], "text/plain")
            return self.send(200, open(p, "rb").read(), ct)
        if parts[1:2] == ["report"]:
            return self.send(200, report(q.get("month", [datetime.date.today().strftime("%Y-%m")])[0]))
        if parts[1:2] == ["meta"]:
            return self.send(200, {"stages": STAGES})
        t = parts[1] if len(parts) > 1 else ""
        if t not in TABLES: return self.send(404, {"error": "unknown"})
        cols = TABLES[t]; c = db()
        try:
            if method == "GET":
                rows = [dict(r) for r in c.execute(f"select * from {t} order by id desc")]
                return self.send(200, rows)
            if method == "POST":
                b = self.body(); keys = [k for k in cols if k in b]
                cur = c.execute(f"insert into {t}({','.join(keys)}) values({','.join('?'*len(keys))})", [b[k] for k in keys])
                c.commit(); return self.send(201, {"id": cur.lastrowid})
            rid = int(parts[2])
            if method == "PUT":
                b = self.body(); keys = [k for k in cols if k in b]
                if keys:
                    c.execute(f"update {t} set {','.join(k+'=?' for k in keys)} where id=?", [b[k] for k in keys] + [rid])
                    c.commit()
                return self.send(200, {"ok": True})
            if method == "DELETE":
                c.execute(f"delete from {t} where id=?", (rid,)); c.commit(); return self.send(200, {"ok": True})
        except (sqlite3.Error, ValueError, IndexError, KeyError) as e:
            return self.send(400, {"error": str(e)})
        finally:
            c.close()
    def do_GET(self): self.route("GET")
    def do_POST(self): self.route("POST")
    def do_PUT(self): self.route("PUT")
    def do_DELETE(self): self.route("DELETE")

if __name__ == "__main__":
    init()
    port = int(os.environ.get("PORT", sys.argv[1] if len(sys.argv) > 1 else 8000))
    print(f"SalesFlow running on http://localhost:{port}")
    ThreadingHTTPServer(("0.0.0.0", port), H).serve_forever()
