# SalesFlow

Sales management app for pharma field sales (Arabic, right-to-left). Python 3 standard library only, no install step.

## Run
    python3 server.py        # http://localhost:8000
    PORT=9000 python3 server.py

Data is stored in `salesflow.db` (SQLite), created with demo data on first run. Delete the file to reset.

## Features
- Accounts: hospitals, medical centers, clinics, pharmacies, each with an assigned rep
- Deal pipeline (lead, visit, proposal, negotiation, won, lost) with stage changes
- Sales log per rep, product and account
- Monthly targets per rep and product
- Dashboard: target vs achievement in units and value per rep, with totals. One price per product is used on both sides, so value % always equals unit % (avoids the price mismatch found in the Excel sheet).
- Follow-ups with overdue highlighting
- JSON API at `/api/<reps|products|accounts|deals|targets|sales|followups>` (GET, POST, PUT /id, DELETE /id) and `/api/report?month=YYYY-MM`
