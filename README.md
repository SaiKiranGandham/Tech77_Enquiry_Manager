# Atelier Kāya — Interior Design Studio Enquiry Manager

A modern, mobile-friendly enquiry manager built for a fictional boutique interior design studio (**Atelier Kāya**). It captures website enquiries safely, validates input on both the client and the server, and gives the studio owner a clean dashboard to search, filter, update statuses, and follow up.

**Candidate:** Gandham Sai Kiran(Candidate ID `2880287`)  
**Role:** Tech Team Intern

---

## Tech Stack

- **Frontend:** HTML5, CSS3 (custom responsive editorial design system), Vanilla JavaScript
- **Backend:** Python 3.10+ with Flask (`app.py`)
- **Database:** MySQL 8.0+ / MariaDB (`database/schema.sql` using PyMySQL parameterized queries)  
  *(Includes an optional `DB_ENGINE=sqlite` fallback for quick local testing without a MySQL server.)*

---

## Key Features

- **Public Enquiry Form (`/`)**
  - Clickable service cards that pre-select the service dropdown.
  - Fields: **Name**, **Phone**, **Email**, **Service**, and **Message** (with live character counter).
  - Dual validation: immediate inline checks in the browser **and** full validation on the server with clear error messages.
  - Displays a confirmation banner with the saved enquiry reference number.
- **Owner Console (`/owner`)**
  - Summary KPI cards with live counts (**Total**, **New**, **Contacted**, **Closed**).
  - Lists all enquiries **newest first**.
  - **Search** by client name or phone number (debounced).
  - **Filter** by status (`All`, `New`, `Contacted`, `Closed`).
  - Inline **status dropdown** to change an enquiry between `New`, `Contacted`, and `Closed`.
  - **View Details** modal with click-to-call (`tel:`) and click-to-email (`mailto:`) links.
  - **Delete** flow with a styled confirmation modal before removing the record.
  - **Mobile-first layout:** responsive data table on desktop/tablet that switches to clean touch-friendly cards on phones.
- **Security**
  - Strictly **parameterized SQL queries** (`%s` for MySQL / `?` for SQLite) to prevent SQL injection.
  - All user-entered text is rendered safely via `textContent` and DOM APIs (never `innerHTML` interpolation) to prevent XSS.
  - Basic security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

---

## Project Structure

```text
Tech77_Enquiry_Manager/
├── app.py                  # Flask server, page routes, validation & REST API
├── db.py                   # Parameterized DB access layer (MySQL + optional SQLite)
├── config.py               # Environment configuration
├── requirements.txt        # Python dependencies
├── .env.example            # Example environment variables
├── database/
│   └── schema.sql          # MySQL schema + 10 realistic sample enquiries
├── templates/
│   ├── index.html          # Public studio & enquiry form page
│   └── owner.html          # Owner enquiry manager dashboard
├── static/
│   ├── css/
│   │   └── styles.css      # Modern warm editorial design system (mobile-first)
│   └── js/
│       ├── enquiry.js      # Client-side validation & form submission
│       └── owner.js        # Search, filter, status update & delete modals
└── README.md
```

---

## How to Run Locally

### 1. Create a virtual environment & install dependencies

```bash
python -m venv .venv
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

### 2. Import the MySQL database

Using the MySQL CLI (or phpMyAdmin / MySQL Workbench):

```bash
mysql -u root -p < database/schema.sql
```

This creates the `atelier_kaya` database, the `enquiries` table (with indexes on `status`, `created_at`, `name`, and `phone`), and **10 sample enquiries**.

### 3. Configure environment variables

Copy `.env.example` to `.env` and update your MySQL credentials:

```bash
cp .env.example .env
```

```env
DB_ENGINE=mysql
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_password
MYSQL_DATABASE=atelier_kaya
PORT=5000
```

> **Quick test without MySQL:** Set `DB_ENGINE=sqlite` in `.env`. On startup, the app automatically creates `database/atelier_kaya.db` and seeds sample enquiries.

### 4. Start the server

```bash
python app.py
```

Open in your browser:
- **Public Enquiry Form:** `http://127.0.0.1:5000/`
- **Owner Console:** `http://127.0.0.1:5000/owner`

---

## REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/enquiries?search=&status=` | List enquiries (newest first) with live KPI counts |
| `POST` | `/api/enquiries` | Validate and save a new enquiry (`201 Created` or `400` with `field_errors`) |
| `PATCH` | `/api/enquiries/<id>/status` | Update status to `New`, `Contacted`, or `Closed` |
| `DELETE` | `/api/enquiries/<id>` | Permanently delete an enquiry |

---

## Manual Test Checklist

1. Submit the form with empty fields → clear inline validation errors appear.
2. Enter an invalid email (e.g. `abc@`) or short phone number → blocked in browser and server.
3. Submit a valid enquiry containing HTML tags like `<b>Hello</b> <script>alert(1)</script>` → saved safely and displayed as plain text in `/owner` (never executed).
4. Search by partial name or phone number on `/owner` → table/cards update live.
5. Switch status filter pills (`All`, `New`, `Contacted`, `Closed`).
6. Change an enquiry's status dropdown → persists across page refresh and updates KPI counts.
7. Click **Delete** → confirmation modal appears; cancelling keeps the record, confirming removes it.
8. Resize browser to mobile width (e.g. `375px`) → owner dashboard switches cleanly to stacked cards.
