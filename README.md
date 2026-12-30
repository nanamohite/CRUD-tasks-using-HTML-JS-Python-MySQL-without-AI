# User CRUD — FastAPI · HTML · JavaScript · MySQL

A full-stack single-page application for managing users. The browser stays on `/` while JavaScript calls a FastAPI REST API in the background. Every operation — create, read, update, delete — happens without a page reload.

---

## Table of Contents

1. [Project structure](#project-structure)
2. [Tech stack](#tech-stack)
3. [Prerequisites](#prerequisites)
4. [Step 1 — Clone the repository](#step-1--clone-the-repository)
5. [Step 2 — Set up MySQL](#step-2--set-up-mysql)
6. [Step 3 — Create a Python virtual environment](#step-3--create-a-python-virtual-environment)
7. [Step 4 — Install Python dependencies](#step-4--install-python-dependencies)
8. [Step 5 — Configure the database connection](#step-5--configure-the-database-connection)
9. [Step 6 — Run the application](#step-6--run-the-application)
10. [REST API reference](#rest-api-reference)
11. [How the frontend works](#how-the-frontend-works)
12. [Password security](#password-security)
13. [Running with VS Code Live Server](#running-with-vs-code-live-server)
14. [Environment variable reference](#environment-variable-reference)
15. [Troubleshooting](#troubleshooting)

---

## Project structure

```
CRUD-tasks-using-HTML-JS-Python-MySQL-without-AI/
├── main.py               # FastAPI application — all routes and DB logic
├── schema.sql            # Creates the database and users table
├── requirements.txt      # Python package pins
├── .env                  # Local environment variables (not committed)
├── static/
│   ├── index.html        # Single-page UI
│   ├── app.js            # Fetch-based API calls and DOM rendering
│   └── styles.css        # Page styling
└── README.md
```

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Python 3.10+, FastAPI, Uvicorn |
| Database | MySQL 8.x, mysql-connector-python |
| Validation | Pydantic v2 |
| Frontend | Vanilla HTML5, CSS3, JavaScript (ES2020) |
| Security | PBKDF2-SHA256 password hashing (310,000 iterations) |

---

## Prerequisites

- **Python 3.10 or newer** — download from [python.org](https://www.python.org/downloads/)
- **MySQL Server 8.x** — download from [dev.mysql.com](https://dev.mysql.com/downloads/mysql/)
- **Git** (optional, for cloning)

Verify your installations:

```bash
python --version
# Python 3.12.x

mysql --version
# mysql  Ver 8.x.x ...
```

---

## Step 1 — Clone the repository

```bash
git clone https://github.com/your-username/CRUD-tasks-using-HTML-JS-Python-MySQL-without-AI.git
cd CRUD-tasks-using-HTML-JS-Python-MySQL-without-AI
```

Or download and extract the ZIP, then open a terminal in the project folder.

---

## Step 2 — Set up MySQL

### 2a. Run the schema script

The `schema.sql` file creates the `crud-python` database and the `users` table. Run it once from the project directory.

**macOS / Linux / Git Bash on Windows:**

```bash
mysql -u root -p < schema.sql
```

**Windows PowerShell** (input redirection requires `cmd.exe`):

```powershell
& $env:ComSpec /c 'mysql -u root -p < schema.sql'
```

Enter your MySQL root password when prompted.

### What the script creates

```sql
CREATE DATABASE IF NOT EXISTS `crud-python`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `crud-python`;

CREATE TABLE IF NOT EXISTS users (
    id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    firstname VARCHAR(100) NOT NULL,
    lastname  VARCHAR(100) NOT NULL,
    emailid   VARCHAR(254) NOT NULL,
    password  VARCHAR(255) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_emailid (emailid)
);
```

The `emailid` column has a unique constraint, so duplicate email registrations return `HTTP 409` instead of a database error.

### 2b. Create a dedicated database user (recommended)

Avoid using `root` for the application. Connect to MySQL and run:

```sql
CREATE USER 'crud_app'@'localhost' IDENTIFIED BY 'YourStrongPassword123!';
GRANT SELECT, INSERT, UPDATE, DELETE ON `crud-python`.* TO 'crud_app'@'localhost';
FLUSH PRIVILEGES;
```

Use `crud_app` and your chosen password in the environment variables in Step 5.

### 2c. Verify the table was created

```sql
USE `crud-python`;
DESCRIBE users;
```

Expected output:

```
+-----------+------------------+------+-----+---------+----------------+
| Field     | Type             | Null | Key | Default | Extra          |
+-----------+------------------+------+-----+---------+----------------+
| id        | int unsigned     | NO   | PRI | NULL    | auto_increment |
| firstname | varchar(100)     | NO   |     | NULL    |                |
| lastname  | varchar(100)     | NO   |     | NULL    |                |
| emailid   | varchar(254)     | NO   | UNI | NULL    |                |
| password  | varchar(255)     | NO   |     | NULL    |                |
+-----------+------------------+------+-----+---------+----------------+
```

---

## Step 3 — Create a Python virtual environment

A virtual environment keeps this project's dependencies isolated from other Python projects on your machine.

**Windows PowerShell:**

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**Git Bash on Windows:**

```bash
py -m venv .venv
source .venv/Scripts/activate
```

**macOS / Linux:**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

After activation your prompt changes to show `(.venv)`. Every `python` and `pip` command from this point uses the isolated environment.

---

## Step 4 — Install Python dependencies

```bash
pip install -r requirements.txt
```

The `requirements.txt` file pins these packages:

```
fastapi>=0.110,<1.0
uvicorn[standard]>=0.29,<1.0
mysql-connector-python>=8.3,<10.0
pydantic>=2.6,<3.0
```

Verify the installation:

```bash
pip list
```

You should see `fastapi`, `uvicorn`, `mysql-connector-python`, and `pydantic` in the list.

---

## Step 5 — Configure the database connection

The application reads five environment variables. It falls back to these defaults if a variable is not set: host `127.0.0.1`, port `3306`, database `crud-python`, user `root`, password empty.

### Setting variables for the current terminal session

**Windows PowerShell:**

```powershell
$env:DB_HOST     = "127.0.0.1"
$env:DB_PORT     = "3306"
$env:DB_NAME     = "crud-python"
$env:DB_USER     = "crud_app"
$env:DB_PASSWORD = "YourStrongPassword123!"
```

**Git Bash / macOS / Linux:**

```bash
export DB_HOST=127.0.0.1
export DB_PORT=3306
export DB_NAME=crud-python
export DB_USER=crud_app
export DB_PASSWORD='YourStrongPassword123!'
```

### Using a `.env` file (optional, manual loading)

This project does not auto-load `.env`, but you can store values there as a reference:

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=crud-python
DB_USER=crud_app
DB_PASSWORD=YourStrongPassword123!
```

Then source it before starting the server:

```bash
# macOS / Linux / Git Bash
export $(grep -v '^#' .env | xargs)
```

> **Never commit `.env` with real credentials.** Add it to `.gitignore`.

---

## Step 6 — Run the application

With the virtual environment active and environment variables set:

```bash
python -m uvicorn main:app --reload
```

Expected output:

```
INFO:     Will watch for changes in these directories: ['/path/to/project']
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Started reloader process [12345] using WatchFiles
INFO:     Started server process [12346]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

Open **http://127.0.0.1:8000/** in your browser. The page loads the single-page UI served by FastAPI. No separate frontend build step is needed.

To run on a different port:

```bash
python -m uvicorn main:app --reload --port 8080
```

To allow access from other devices on the same network:

```bash
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

---

## REST API reference

All request and response bodies use JSON. The API never returns password values.

### List all users

```
GET /api/users
```

Response `200 OK`:

```json
[
  {
    "id": 3,
    "firstname": "Avery",
    "lastname": "Morgan",
    "emailid": "avery@example.com"
  },
  {
    "id": 2,
    "firstname": "Jordan",
    "lastname": "Lee",
    "emailid": "jordan@example.com"
  }
]
```

### Create a user

```
POST /api/users
Content-Type: application/json
```

Request body:

```json
{
  "firstname": "Avery",
  "lastname": "Morgan",
  "emailid": "avery@example.com",
  "password": "securepassword99"
}
```

Response `201 Created`:

```json
{
  "id": 1,
  "firstname": "Avery",
  "lastname": "Morgan",
  "emailid": "avery@example.com"
}
```

Error responses:
- `409 Conflict` — email already registered
- `422 Unprocessable Entity` — validation failure (e.g. password too short, invalid email format)

### Update a user

```
PUT /api/users/{id}
Content-Type: application/json
```

Omit `password` to keep the existing hashed password:

```json
{
  "firstname": "Avery",
  "lastname": "Morgan",
  "emailid": "avery.new@example.com"
}
```

Include `password` to change it:

```json
{
  "firstname": "Avery",
  "lastname": "Morgan",
  "emailid": "avery.new@example.com",
  "password": "newpassword456"
}
```

Response `200 OK` — same shape as the create response.

Error responses:
- `404 Not Found` — no user with that ID
- `409 Conflict` — new email already belongs to another user

### Delete a user

```
DELETE /api/users/{id}
```

Response `204 No Content` — empty body on success.

Error responses:
- `404 Not Found` — no user with that ID

### Testing with curl

```bash
# Create
curl -s -X POST http://127.0.0.1:8000/api/users \
  -H "Content-Type: application/json" \
  -d '{"firstname":"Avery","lastname":"Morgan","emailid":"avery@example.com","password":"securepassword99"}'

# List
curl -s http://127.0.0.1:8000/api/users

# Update
curl -s -X PUT http://127.0.0.1:8000/api/users/1 \
  -H "Content-Type: application/json" \
  -d '{"firstname":"Avery","lastname":"Morgan","emailid":"avery.new@example.com"}'

# Delete
curl -s -X DELETE http://127.0.0.1:8000/api/users/1
```

---

## How the frontend works

The browser loads `static/index.html` once. All subsequent data operations happen through `fetch()` calls in `app.js` — no page navigations occur.

```js
// Base URL detection: switches between Live Server (port 5500) and FastAPI (port 8000)
const isLiveServer =
  ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
  window.location.port === "5500";
const apiBase = isLiveServer ? `http://${window.location.hostname}:8000` : "";

// Generic request wrapper — throws on non-2xx with the API's error detail
async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = body.detail;
    throw new Error(
      Array.isArray(detail)
        ? detail.map((item) => item.msg).join(" ")
        : detail || "Request failed.",
    );
  }
  if (response.status === 204) return null;
  return response.json();
}
```

The form switches between "create" and "edit" mode by tracking an `editingUserId` variable. When editing, the password field becomes optional and the submit handler sends `PUT` instead of `POST`.

---

## Password security

Passwords are never stored in plain text. The `hash_password` function uses PBKDF2-HMAC-SHA256 with a random 16-byte salt and 310,000 iterations — matching Django's default password hasher strength:

```python
def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${salt.hex()}${digest.hex()}"
```

The stored format is `pbkdf2_sha256$310000$<salt_hex>$<digest_hex>`. The API never returns the password field in any response.

---

## Running with VS Code Live Server

If you open `index.html` through VS Code Live Server (which runs on port 5500), keep FastAPI running separately on port 8000. The `app.js` file detects the port automatically and prefixes all API calls with `http://127.0.0.1:8000`.

FastAPI's CORS middleware explicitly allows requests from `http://localhost:5500` and `http://127.0.0.1:5500`:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5500",
        "http://127.0.0.1:5500",
    ],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)
```

You need two terminals open simultaneously:

| Terminal | Command |
|---|---|
| Terminal 1 | `python -m uvicorn main:app --reload` |
| Terminal 2 | Open with Live Server in VS Code |

---

## Environment variable reference

| Variable | Default | Description |
|---|---|---|
| `DB_HOST` | `127.0.0.1` | MySQL server hostname or IP |
| `DB_PORT` | `3306` | MySQL server port |
| `DB_NAME` | `crud-python` | Database name |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | _(empty)_ | MySQL password |

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Cannot connect to 127.0.0.1:8000` | Uvicorn is not running. Start it with `python -m uvicorn main:app --reload` in a terminal that stays open. |
| `Database operation failed / connection refused` | MySQL is not running, or `DB_HOST` / `DB_PORT` do not match your server. |
| `Access denied for user` | Wrong `DB_USER` or `DB_PASSWORD`, or the account lacks privileges on `crud-python`. |
| `Unknown database 'crud-python'` | Run `mysql -u root -p < schema.sql` from the project directory. |
| `Address already in use` on port 8000 | Stop the other process, or run `python -m uvicorn main:app --reload --port 8001` and open `http://127.0.0.1:8001/`. |
| `404` on API paths | Confirm the server is running in the project directory and the path matches the table in the [REST API reference](#rest-api-reference). |
| PowerShell `Activate.ps1` blocked | Run `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` once, then try activating again. |
| Form shows "Request failed" on submit | Open the browser console (F12) for the specific error message. The API detail field always contains the reason. |
