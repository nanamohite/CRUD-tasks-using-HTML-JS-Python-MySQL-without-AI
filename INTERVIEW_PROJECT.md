# Interview Questions — This Project

Questions and answers specific to this CRUD application: its design decisions, code, and the technologies wired together here.

---

## FastAPI & Backend

**Q1. Why use FastAPI instead of Flask or Django for this project?**

FastAPI offers automatic request validation through Pydantic models, async support via ASGI, and type-annotated route handlers — all with no extra setup. For a focused REST API, it avoids Django's ORM and admin overhead. Flask would work but requires separate libraries for validation and serialization that FastAPI includes out of the box.

---

**Q2. What does Pydantic do in this project, and why are there two separate user models (`UserCreate` and `UserInput`)?**

Pydantic validates and coerces incoming JSON before the route handler runs. If the payload fails validation, FastAPI automatically returns `422 Unprocessable Entity` with specific field errors — no manual `if` checks needed.

`UserInput` makes `password` optional (used for updates, where omitting the password means "keep existing"):

```python
class UserInput(BaseModel):
    firstname: str = Field(min_length=1, max_length=100)
    lastname: str = Field(min_length=1, max_length=100)
    emailid: str = Field(min_length=3, max_length=254)
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)
```

`UserCreate` inherits from `UserInput` and overrides `password` to make it required (used for creation):

```python
class UserCreate(UserInput):
    password: str = Field(min_length=8, max_length=128)
```

This avoids duplicating field definitions while keeping the validation rules distinct per operation.

---

**Q3. What does the `@contextmanager` decorator do in `database_cursor`?**

It turns a generator function into a context manager usable with `with`. The code before `yield` runs on entry; the code in `finally` runs on exit, even if an exception is raised. This guarantees the database cursor and connection are closed after every request:

```python
@contextmanager
def database_cursor(dictionary: bool = False) -> Iterator:
    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=dictionary)
        yield connection, cursor
    except mysql.connector.Error as error:
        if error.errno == 1062:          # Duplicate entry (unique constraint)
            raise HTTPException(status_code=409, ...)
        raise HTTPException(status_code=503, ...)
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()
```

---

**Q4. Why does the project open a new database connection per request rather than using a connection pool?**

For a learning project with low concurrency, per-request connections are simpler and correct. A connection pool (via SQLAlchemy or `mysql-connector-python`'s pooling) reduces TCP handshake overhead under load. The tradeoff here is simplicity over performance — acceptable for a single-developer tool.

---

**Q5. How does the update route handle the case where a user submits the form without changing the password?**

The route checks `user.password` before deciding which SQL to run:

```python
if user.password:
    cursor.execute(
        "UPDATE users SET firstname=%s, lastname=%s, emailid=%s, password=%s WHERE id=%s",
        (firstname, lastname, emailid, hash_password(user.password), user_id),
    )
else:
    cursor.execute(
        "UPDATE users SET firstname=%s, lastname=%s, emailid=%s WHERE id=%s",
        (firstname, lastname, emailid, user_id),
    )
```

When `password` is `None` or an empty string, the `password` column is not touched, so the existing hash is preserved.

---

**Q6. How does the app detect that a user does not exist on a PUT or DELETE request?**

For DELETE, `cursor.rowcount` is `0` after the query if no row was deleted:

```python
cursor.execute("DELETE FROM users WHERE id = %s", (user_id,))
if cursor.rowcount == 0:
    raise HTTPException(status_code=404, detail="User not found.")
```

For PUT, `rowcount == 0` can mean either "user not found" or "no field values changed". The route resolves the ambiguity by running a SELECT to confirm whether the ID exists:

```python
if cursor.rowcount == 0:
    cursor.execute("SELECT id FROM users WHERE id = %s", (user_id,))
    if cursor.fetchone() is None:
        raise HTTPException(status_code=404, detail="User not found.")
```

---

**Q7. Why are SQL queries written with `%s` placeholders instead of f-strings?**

Parameterized queries prevent SQL injection. If user input were interpolated directly into the SQL string, an attacker could supply a value like `'; DROP TABLE users; --`. The `mysql-connector-python` driver escapes values passed as the second argument to `cursor.execute()` before they reach MySQL:

```python
# Safe — value is escaped by the driver
cursor.execute("SELECT id FROM users WHERE id = %s", (user_id,))

# Dangerous — never do this
cursor.execute(f"SELECT id FROM users WHERE id = {user_id}")
```

---

**Q8. What HTTP status codes does this API use and why?**

| Code | Situation |
|---|---|
| `200 OK` | Successful GET or PUT |
| `201 Created` | Successful POST — resource was created |
| `204 No Content` | Successful DELETE — nothing to return |
| `404 Not Found` | PUT or DELETE on an ID that does not exist |
| `409 Conflict` | Email address already in use (MySQL error 1062) |
| `422 Unprocessable Entity` | Pydantic validation failure |
| `503 Service Unavailable` | Unexpected database error |

Using `201` for creation and `204` for deletion is correct per HTTP semantics. Returning `200` for a delete with an empty body would also work but is less precise.

---

**Q9. How does password hashing work in this project?**

The `hash_password` function uses Python's standard `hashlib.pbkdf2_hmac`:

```python
PASSWORD_ITERATIONS = 310_000

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)          # 16 random bytes = 128-bit salt
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PASSWORD_ITERATIONS
    )
    return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${salt.hex()}${digest.hex()}"
```

Each password gets a unique random salt, so two users with the same password produce different hashes. 310,000 iterations makes brute-forcing slow. The stored string contains the algorithm name, iteration count, salt, and digest, so the hashing parameters can be upgraded later without breaking existing records.

---

**Q10. What is CORS and why is it configured in this project?**

CORS (Cross-Origin Resource Sharing) is a browser security policy that blocks JavaScript from calling an API on a different origin than the page. When a developer opens `index.html` through VS Code Live Server on port 5500, that page's origin is `http://127.0.0.1:5500`, which differs from the FastAPI server at `http://127.0.0.1:8000`. Without the CORS middleware, browsers would block those API calls.

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5500", "http://127.0.0.1:5500"],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)
```

Restricting `allow_origins` to known development addresses is safer than using `"*"`, which would allow any website to call the API.

---

## MySQL & Schema

**Q11. Why is `emailid` declared as a `UNIQUE KEY` in the schema?**

It enforces data integrity at the database level, independent of the application. If two requests arrive simultaneously, only one can insert the same email — the second gets MySQL error 1062, which the app maps to `HTTP 409`. Application-level checks alone (SELECT before INSERT) have a race condition.

---

**Q12. Why is `id` declared as `INT UNSIGNED AUTO_INCREMENT` rather than just `INT`?**

`UNSIGNED` doubles the positive range (up to ~4.3 billion rows) since user IDs are never negative. `AUTO_INCREMENT` removes the need for the application to manage ID generation — MySQL assigns the next available integer on every INSERT.

---

**Q13. Why use `utf8mb4` instead of `utf8` for the database character set?**

MySQL's `utf8` only encodes characters up to 3 bytes, which excludes emoji and some less common Unicode characters. `utf8mb4` is true UTF-8 (up to 4 bytes) and handles the full Unicode range including emoji. Using `utf8` for a name column would silently truncate or reject names containing certain characters.

---

## JavaScript Frontend

**Q14. How does `app.js` decide whether to prefix API calls with `http://127.0.0.1:8000`?**

```javascript
const isLiveServer =
  ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
  window.location.port === "5500";
const apiBase = isLiveServer
  ? `http://${window.location.hostname}:8000`
  : "";
```

If the page is served from port 5500, `apiBase` is set to the full FastAPI origin. Otherwise (`apiBase = ""`), the fetch paths like `/api/users` are relative to whatever origin served the page, which is FastAPI itself on port 8000.

---

**Q15. How does the form switch between "create" and "edit" mode?**

An `editingUserId` variable tracks the current state. When it is `null`, the form is in create mode and submits `POST /api/users`. When set to a user's ID, the form is in edit mode and submits `PUT /api/users/{id}`. The `beginEdit` function populates form fields and sets the variable; `resetForm` clears it back to `null`.

```javascript
let editingUserId = null;

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const isEditing = editingUserId !== null;

  await request(isEditing ? `/api/users/${editingUserId}` : "/api/users", {
    method: isEditing ? "PUT" : "POST",
    body: JSON.stringify(data),
  });
});
```

---

**Q16. Why does the form use `event.preventDefault()` on submit?**

The browser's default form submission navigates to a new page (GET or POST to the form's action URL). `preventDefault()` stops that so JavaScript can handle the data, call the API with `fetch`, and update only the relevant part of the DOM without a full page reload.

---

**Q17. How does the frontend display Pydantic validation errors to the user?**

The `request` wrapper reads the `detail` field from FastAPI's error JSON. Pydantic validation errors return `detail` as an array of objects, each with a `msg` field. The wrapper joins them into a single string:

```javascript
const detail = body.detail;
throw new Error(
  Array.isArray(detail)
    ? detail.map((item) => item.msg).join(" ")
    : detail || "Request failed.",
);
```

The thrown error is caught in the submit handler and displayed in the `#form-message` element.

---

**Q18. How does FastAPI serve the static files (`index.html`, `app.js`, `styles.css`)?**

Two mechanisms work together. The `StaticFiles` mount serves the `static/` directory under the `/static` path, so the browser can load `/static/app.js` and `/static/styles.css`. The root route `/` explicitly returns `index.html`:

```python
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

@app.get("/", include_in_schema=False)
def home():
    from fastapi.responses import FileResponse
    return FileResponse(STATIC_DIR / "index.html")
```

`include_in_schema=False` hides this route from any generated OpenAPI documentation.

---

**Q19. What would you change first if this project needed to go to production?**

Several things in priority order:
1. Add a database connection pool instead of per-request connections.
2. Load environment variables from a secrets manager (AWS Secrets Manager, HashiCorp Vault) rather than the shell environment.
3. Add rate limiting and authentication (JWT or session tokens) to the API.
4. Enable HTTPS via a reverse proxy (nginx, Caddy).
5. Replace the CORS wildcard development origins with the actual production domain.
6. Add structured logging and health-check endpoints for monitoring.

---

**Q20. The API has no authentication. How would you add it?**

Add OAuth2 with password flow using FastAPI's built-in security utilities. Issue a JWT on login and require a valid `Authorization: Bearer <token>` header on protected routes:

```python
from fastapi.security import OAuth2PasswordBearer
from jose import jwt

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")

@app.get("/api/users")
def list_users(token: str = Depends(oauth2_scheme)):
    payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
    # proceed with the request
```

A `POST /auth/token` route would verify the submitted password against the stored PBKDF2 hash and return a short-lived JWT.
