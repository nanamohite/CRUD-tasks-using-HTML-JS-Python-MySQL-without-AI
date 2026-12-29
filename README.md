# User CRUD with FastAPI, HTML, JavaScript, and MySQL

A small REST API and single-page user manager. The browser stays on `/` while JavaScript calls the API in the background. The page can create, list, update, and delete users.

## Requirements

- Python 3.10 or newer
- MySQL Server 8.x (or a compatible MySQL server)
- A MySQL account that can create a database and table, or an account with access to an already-created `crud-python` database

## 1. Set up MySQL

Start the MySQL server, then run `schema.sql` from this project directory:

```bash
mysql -u root -p < schema.sql
```

In Windows PowerShell, run the MySQL command through `cmd.exe` so input redirection works:

```powershell
& $env:ComSpec /c 'mysql -u root -p < schema.sql'
```

The script creates the `crud-python` database and the `users` table if they do not already exist. The table contains the requested `firstname`, `lastname`, `emailid`, and `password` columns, plus an auto-incrementing `id` primary key for CRUD operations. Email addresses must be unique.

For example, use the MySQL client to make a dedicated account (choose your own password):

```sql
CREATE USER 'crud_app'@'localhost' IDENTIFIED BY 'choose-a-strong-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON `crud-python`.* TO 'crud_app'@'localhost';
```

If you use this account, set `DB_USER=crud_app` and `DB_PASSWORD` to the password you chose in the app environment described below.

## 2. Install Python dependencies

From the project directory, create and activate a virtual environment:

**Windows PowerShell**

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**Git Bash on Windows**

```bash
py -m venv .venv
source .venv/Scripts/activate
```

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install the requirements:

```bash
python -m pip install -r requirements.txt
```

## 3. Configure the database connection

The app reads these environment variables. Defaults are `127.0.0.1`, port `3306`, database `crud-python`, user `root`, and an empty password.

| Variable | Purpose |
| --- | --- |
| `DB_HOST` | MySQL server host |
| `DB_PORT` | MySQL server port |
| `DB_NAME` | Database name; use `crud-python` |
| `DB_USER` | MySQL username |
| `DB_PASSWORD` | MySQL password |

You can copy `.env.example` as a reference, but this project does not automatically load `.env`. Set variables in the terminal before starting the server.

**Windows PowerShell**

```powershell
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "3306"
$env:DB_NAME = "crud-python"
$env:DB_USER = "crud_app"
$env:DB_PASSWORD = "choose-a-strong-password"
```

**Git Bash, macOS, or Linux**

```bash
export DB_HOST=127.0.0.1
export DB_PORT=3306
export DB_NAME=crud-python
export DB_USER=crud_app
export DB_PASSWORD='choose-a-strong-password'
```

Use your own MySQL username and password. Do not commit real credentials.

## 4. Run the application

From the project directory with the virtual environment active and database settings configured:

```bash
python -m uvicorn main:app --reload
```

Open **http://127.0.0.1:8000/**. All user operations happen on that page; the API does not redirect the browser. The interactive API documentation endpoints are disabled in this small project.

If you opened the static page through VS Code Live Server at **http://127.0.0.1:5500/** or **http://localhost:5500/**, keep FastAPI running on port `8000`. The page automatically sends API requests to FastAPI, and its CORS configuration allows those two local development origins. Do not send API requests to port `5500` directly; Live Server only serves static files.

## REST endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/users` | List users |
| `POST` | `/api/users` | Create a user |
| `PUT` | `/api/users/{id}` | Update a user; omit `password` to keep the existing password |
| `DELETE` | `/api/users/{id}` | Delete a user |

All API request bodies use JSON. For example, create a user with:

```json
{
  "firstname": "Avery",
  "lastname": "Morgan",
  "emailid": "avery@example.com",
  "password": "a-long-example-password"
}
```

The API never returns password values. Passwords are stored as salted PBKDF2 hashes. Use a password of at least 8 characters.

## Troubleshooting

- **Browser says it cannot connect to `127.0.0.1:8000`:** Live Server on port `5500` only serves the page. Open a second terminal in the project folder, activate `.venv` using that shell's activation command, run `python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000`, and leave that terminal running.
- **Database operation failed / connection refused:** Check that MySQL is running and `DB_HOST` and `DB_PORT` match your server.
- **Access denied:** Check the username/password and that the account has privileges on `crud-python`.
- **Unknown database or table:** Run `mysql -u root -p < schema.sql` from the project directory.
- **Address already in use:** Stop the other process using port `8000`, or run `python -m uvicorn main:app --reload --port 8001` and open `http://127.0.0.1:8001/`.
- **404 on API paths:** Check that the server command is running in this project's directory and use one of the API paths in the table above. The app serves the single-page UI at `/`; a request for a user ID that does not exist correctly returns `404`.
