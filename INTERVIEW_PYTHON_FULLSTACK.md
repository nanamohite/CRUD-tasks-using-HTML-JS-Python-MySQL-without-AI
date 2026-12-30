# Interview Questions — Python Full Stack

Commonly asked questions across the Python full-stack spectrum: core language, web frameworks, REST API design, databases, frontend integration, security, and deployment.

---

## Python Core

**Q1. What is the difference between a list, a tuple, and a set in Python?**

| | List | Tuple | Set |
|---|---|---|---|
| Ordered | Yes | Yes | No |
| Mutable | Yes | No | Yes (elements must be immutable) |
| Duplicates | Allowed | Allowed | Not allowed |
| Syntax | `[1, 2]` | `(1, 2)` | `{1, 2}` |

Use a tuple when the data should not change (coordinates, RGB values). Use a set when membership testing matters and duplicates must be excluded.

---

**Q2. What are Python decorators and how do they work?**

A decorator is a function that takes another function as an argument, wraps it with additional behavior, and returns a new callable. FastAPI uses them for route registration:

```python
def log_calls(func):
    def wrapper(*args, **kwargs):
        print(f"Calling {func.__name__}")
        result = func(*args, **kwargs)
        print(f"Done {func.__name__}")
        return result
    return wrapper

@log_calls
def add(a, b):
    return a + b

# @log_calls is equivalent to: add = log_calls(add)
```

---

**Q3. What is a generator and when would you use one?**

A generator is a function that uses `yield` instead of `return`. It produces values one at a time and pauses between each, consuming almost no memory regardless of the total sequence size.

```python
def fibonacci():
    a, b = 0, 1
    while True:
        yield a
        a, b = b, a + b

gen = fibonacci()
print(next(gen))  # 0
print(next(gen))  # 1
print(next(gen))  # 1
```

Use generators for large file reading, streaming database results, or any sequence where loading everything into memory at once would be wasteful.

---

**Q4. Explain Python's GIL. Does it affect this project?**

The Global Interpreter Lock (GIL) is a mutex that allows only one thread to execute Python bytecode at a time in CPython. It limits true parallelism for CPU-bound multithreaded code. For this project it has no practical effect: FastAPI with Uvicorn uses an async event loop (or multiple worker processes), not threads sharing the GIL. I/O-bound work like database queries releases the GIL while waiting.

---

**Q5. What is the difference between `__str__` and `__repr__`?**

`__str__` returns a human-readable string, intended for display to end users. `__repr__` returns an unambiguous developer-facing string, ideally one that can recreate the object. When `__str__` is not defined, Python falls back to `__repr__`.

```python
class User:
    def __init__(self, name, email):
        self.name = name
        self.email = email

    def __str__(self):
        return f"{self.name} <{self.email}>"

    def __repr__(self):
        return f"User(name={self.name!r}, email={self.email!r})"
```

---

**Q6. What are `*args` and `**kwargs`?**

`*args` collects extra positional arguments into a tuple. `**kwargs` collects extra keyword arguments into a dict. They let functions accept variable numbers of arguments:

```python
def describe(*args, **kwargs):
    print(args)    # ('Alice', 30)
    print(kwargs)  # {'city': 'London', 'role': 'dev'}

describe('Alice', 30, city='London', role='dev')
```

---

**Q7. What is the difference between `is` and `==`?**

`==` checks value equality. `is` checks identity — whether two variables point to the exact same object in memory.

```python
a = [1, 2, 3]
b = [1, 2, 3]
print(a == b)   # True  — same values
print(a is b)   # False — different objects

c = a
print(a is c)   # True  — same object
```

Use `is` only for `None`, `True`, and `False` checks, where identity is the right comparison.

---

**Q8. How does Python manage memory?**

Python uses reference counting: every object tracks how many variables point to it. When the count drops to zero, the object is deallocated. A cyclic garbage collector supplements this for circular references that reference counting cannot resolve. CPython also uses a private heap and object-specific allocators (e.g. for small integers and strings, which are interned).

---

**Q9. What are list comprehensions and when should you avoid them?**

List comprehensions create a list from an iterable in a single expression:

```python
squares = [x ** 2 for x in range(10) if x % 2 == 0]
# [0, 4, 16, 36, 64]
```

Avoid them when the logic is complex enough that it needs comments, when the result is consumed only once (use a generator expression instead), or when side effects are the goal (use an explicit `for` loop for clarity).

---

**Q10. What is the difference between shallow copy and deep copy?**

A shallow copy creates a new container but still references the same nested objects. A deep copy creates new copies of all nested objects recursively.

```python
import copy

original = [[1, 2], [3, 4]]
shallow  = copy.copy(original)
deep     = copy.deepcopy(original)

original[0][0] = 99
print(shallow[0][0])  # 99  — shared inner list
print(deep[0][0])     # 1   — independent copy
```

---

## FastAPI & Web Frameworks

**Q11. What makes FastAPI different from Flask and Django?**

| | Flask | Django | FastAPI |
|---|---|---|---|
| Type | Micro-framework | Full-stack | API-focused |
| Validation | Manual or third-party | Forms / DRF serializers | Pydantic (built-in) |
| Async | Needs Quart or extensions | Partial (Django 4+) | Native async/await |
| ORM | Not included | Built-in ORM | Not included |
| Docs | Manual or Flasgger | Manual or DRF | Auto OpenAPI/Swagger |
| Performance | Moderate | Moderate | High (Starlette base) |

Choose Django for projects that need an ORM, admin panel, and batteries-included approach. Choose Flask for simple apps where you want full control over every library. Choose FastAPI for high-performance APIs with strong validation requirements.

---

**Q12. What is ASGI and how does it differ from WSGI?**

WSGI (Web Server Gateway Interface) is the traditional Python web server interface. It is synchronous: one request occupies one thread until it completes.

ASGI (Asynchronous Server Gateway Interface) supports `async/await`, which lets a single thread handle thousands of concurrent connections by yielding control during I/O waits. FastAPI is built on Starlette, an ASGI framework. Uvicorn is an ASGI server.

---

**Q13. How does FastAPI's dependency injection system work?**

`Depends()` lets you declare that a route needs a value provided by another callable. FastAPI resolves and calls the dependency before the route handler runs:

```python
from fastapi import Depends, FastAPI

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.get("/users")
def list_users(db: Session = Depends(get_db)):
    return db.query(User).all()
```

Dependencies can themselves declare dependencies, forming a tree that FastAPI resolves automatically. This is how database sessions, auth checks, and configuration are typically injected.

---

**Q14. What is Pydantic and what does it do beyond validation?**

Pydantic uses Python type annotations to validate and coerce data. Beyond validation, it:
- Serializes objects to JSON-compatible dicts (`model.model_dump()`)
- Parses JSON into typed Python objects (`Model.model_validate(data)`)
- Generates JSON Schema from model definitions (which FastAPI uses for OpenAPI docs)
- Supports custom validators with `@field_validator` and `@model_validator`

---

**Q15. What is the difference between `async def` and `def` in a FastAPI route?**

`async def` routes run in the event loop and can use `await` for async I/O. `def` routes run in a thread pool so they do not block the event loop. Use `async def` with async database drivers (like `asyncpg` or `aiomysql`). Use `def` with synchronous drivers like `mysql-connector-python` — FastAPI handles the thread pool automatically, so you do not need to call `asyncio.to_thread` manually.

---

## REST API Design

**Q16. What are the principles of RESTful API design?**

1. **Uniform interface** — resources identified by URIs (`/api/users/42`), operations expressed through HTTP verbs.
2. **Stateless** — the server holds no client session state; each request carries all needed context.
3. **Client-server** — frontend and backend evolve independently.
4. **Cacheable** — responses can declare cacheability to reduce load.
5. **Layered system** — clients cannot tell whether they talk to the origin server or a cache/proxy.

---

**Q17. When would you use PUT vs PATCH for an update?**

`PUT` replaces the entire resource. The client sends all fields, even unchanged ones. `PATCH` applies a partial update — only the fields the client includes are changed. This project uses `PUT`, which is correct since the form always submits all four fields. A `PATCH` design would let callers send `{"firstname": "New"}` without supplying the other fields.

---

**Q18. How would you version a REST API?**

Three common strategies:

1. **URL path** — `/api/v1/users`, `/api/v2/users`. Simple and cache-friendly, but pollutes URIs.
2. **Query parameter** — `/api/users?version=2`. Easy to test in a browser, but non-standard.
3. **Accept header** — `Accept: application/vnd.myapi.v2+json`. Cleanest per REST theory, but harder to test manually.

URL path versioning is the most common choice in production because it is explicit and easy to route at the proxy layer.

---

**Q19. What is idempotency and which HTTP methods are idempotent?**

An operation is idempotent if calling it multiple times with the same input produces the same result as calling it once. `GET`, `PUT`, `DELETE`, and `HEAD` are idempotent. `POST` is not — posting the same user creation request twice creates two users.

Idempotency matters for retry logic: a client can safely retry a `DELETE` after a network timeout without risking duplicate effects.

---

**Q20. What is the difference between authentication and authorization?**

**Authentication** answers "who are you?" — verifying identity, usually via a password, token, or certificate.

**Authorization** answers "what are you allowed to do?" — checking whether the authenticated identity has permission for a specific action.

Example: logging in is authentication. Being allowed to delete another user's account (or not) is authorization.

---

## MySQL & Databases

**Q21. What is the difference between INNER JOIN, LEFT JOIN, and RIGHT JOIN?**

```sql
-- INNER JOIN: only rows with a match in both tables
SELECT u.name, o.amount
FROM users u INNER JOIN orders o ON u.id = o.user_id;

-- LEFT JOIN: all rows from the left table, matched or not
SELECT u.name, o.amount
FROM users u LEFT JOIN orders o ON u.id = o.user_id;
-- Users with no orders appear with NULL in o.amount

-- RIGHT JOIN: all rows from the right table, matched or not
-- Less commonly used; a RIGHT JOIN can always be rewritten as a LEFT JOIN
```

---

**Q22. What is an index and when should you add one?**

An index is a data structure (usually a B-tree) that lets MySQL find rows without scanning the entire table. This project has two indexes: the `PRIMARY KEY` on `id` and a `UNIQUE KEY` on `emailid`.

Add an index on a column when:
- It appears in `WHERE`, `JOIN ON`, or `ORDER BY` clauses frequently
- The table has many rows and query time is noticeable

Do not index every column — indexes slow down `INSERT`, `UPDATE`, and `DELETE` because they must be maintained alongside the data.

---

**Q23. What is a database transaction and what are ACID properties?**

A transaction groups multiple SQL statements so they either all succeed or all fail together. ACID stands for:

- **Atomicity** — all statements in a transaction commit or none do.
- **Consistency** — the database moves from one valid state to another.
- **Isolation** — concurrent transactions do not interfere with each other.
- **Durability** — once committed, the changes survive crashes.

In this project, `connection.commit()` is called after every write to persist the change.

---

**Q24. What is the N+1 query problem?**

It occurs when fetching a list of N items and then running one more query per item. For example, loading 100 users and then querying each user's profile separately makes 101 queries. The fix is a JOIN or an IN clause to load everything in one or two queries.

---

**Q25. What is the difference between `CHAR` and `VARCHAR`?**

`CHAR(n)` stores a fixed-length string, padding with spaces to length `n`. `VARCHAR(n)` stores a variable-length string, using only as much space as the value needs (plus 1-2 bytes for the length). Use `CHAR` for fixed-width values like country codes or status flags. Use `VARCHAR` for names, emails, and other variable-length text — as this project does.

---

## Security

**Q26. What is SQL injection and how do you prevent it?**

SQL injection is an attack where user-supplied input is interpreted as SQL commands. Example: a login form that concatenates the username into a query could be bypassed by supplying `' OR '1'='1`.

Prevention: always use parameterized queries (prepared statements). The database driver escapes the values so they cannot be interpreted as SQL:

```python
# Safe
cursor.execute("SELECT * FROM users WHERE emailid = %s", (emailid,))

# Dangerous
cursor.execute(f"SELECT * FROM users WHERE emailid = '{emailid}'")
```

---

**Q27. What is XSS and how does the frontend prevent it?**

Cross-site scripting (XSS) injects malicious scripts into a page viewed by other users. This project avoids it by setting `textContent` instead of `innerHTML` when rendering user data into the DOM:

```javascript
// Safe — treated as plain text
cell.textContent = user.firstname;

// Dangerous — parsed as HTML
cell.innerHTML = user.firstname;
```

If `user.firstname` contained `<script>alert('xss')</script>`, `textContent` would display it as literal text; `innerHTML` would execute it.

---

**Q28. What is CSRF and does this project need protection against it?**

Cross-site request forgery tricks a logged-in user's browser into sending a request to an API. This project has no session-based authentication, so CSRF is not currently a concern — there are no session cookies for an attacker to hijack. If you add cookie-based sessions, you must add CSRF protection (e.g. a synchronizer token or the `SameSite=Strict` cookie attribute).

---

**Q29. How should passwords be stored?**

Never in plain text, never with reversible encryption, never with fast hashes like MD5 or SHA-1. Use a slow, salted key-derivation function: bcrypt, scrypt, Argon2, or PBKDF2-SHA256 with a high iteration count. This project uses PBKDF2-SHA256 with 310,000 iterations and a unique 16-byte salt per password.

---

**Q30. What are environment variables and why use them for secrets?**

Environment variables are key-value pairs set in the operating system shell, outside the source code. Using them for database credentials, API keys, and passwords means:
- Secrets are not committed to version control
- Different environments (development, staging, production) use different values without code changes
- Secrets can be rotated without redeploying

---

## Frontend & JavaScript

**Q31. What is the difference between `null` and `undefined` in JavaScript?**

`undefined` means a variable has been declared but not assigned a value. `null` is an explicit assignment meaning "no value." In practice: JavaScript APIs return `undefined` for missing properties; you assign `null` to intentionally clear a variable.

---

**Q32. What is `async/await` and how does it relate to Promises?**

`async/await` is syntax sugar over Promises. An `async` function always returns a Promise. `await` pauses the function until the Promise resolves, without blocking the main thread:

```javascript
// Promise chain
fetch('/api/users')
  .then(r => r.json())
  .then(users => renderUsers(users))
  .catch(err => console.error(err));

// Equivalent with async/await
async function loadUsers() {
  try {
    const response = await fetch('/api/users');
    const users = await response.json();
    renderUsers(users);
  } catch (err) {
    console.error(err);
  }
}
```

---

**Q33. What is event delegation and why is it useful?**

Event delegation attaches a single event listener to a parent element instead of one listener per child. The event bubbles up from the child to the parent, and the handler checks `event.target` to determine which child was clicked.

This project creates individual listeners per row button for simplicity. Event delegation would be better if the table had thousands of rows, since it uses one listener total instead of two per row.

---

**Q34. What is the difference between `localStorage`, `sessionStorage`, and cookies?**

| | localStorage | sessionStorage | Cookies |
|---|---|---|---|
| Lifetime | Until explicitly cleared | Until tab is closed | Configurable (expires / session) |
| Scope | Same origin | Same tab + origin | Configurable (domain/path) |
| Sent with requests | No | No | Yes (automatically) |
| Size limit | ~5 MB | ~5 MB | ~4 KB |

Cookies are the right place for auth tokens that must be sent automatically with requests. `localStorage` suits preferences or draft data that should persist across sessions.

---

**Q35. What does `defer` do on a `<script>` tag?**

```html
<script src="/static/app.js" defer></script>
```

`defer` tells the browser to download the script in parallel with HTML parsing and execute it after the HTML is fully parsed, but before `DOMContentLoaded`. This avoids blocking page rendering and guarantees the DOM elements the script references exist by the time it runs — without needing `document.addEventListener('DOMContentLoaded', ...)` wrappers.

---

## Deployment & DevOps

**Q36. What is the difference between a process and a thread?**

A process is an independent program with its own memory space. A thread runs inside a process and shares memory with other threads in the same process. Starting multiple Uvicorn worker processes (`--workers 4`) gives true parallelism on a multi-core machine; threads within one process share the GIL.

---

**Q37. What does a reverse proxy do and why is it used in front of a Python app server?**

A reverse proxy (nginx, Caddy, Apache) sits in front of Uvicorn and handles:
- TLS termination (HTTPS certificates)
- Static file serving (faster than Python for large static assets)
- Load balancing across multiple Uvicorn workers
- Rate limiting and connection queuing
- Routing multiple applications on the same port

---

**Q38. What is Docker and what problem does it solve for Python applications?**

Docker packages an application and all its dependencies into an image that runs the same way on any machine. It solves "it works on my machine" problems and makes deployment reproducible. A minimal `Dockerfile` for this project:

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

---

**Q39. What is the purpose of a virtual environment in Python?**

A virtual environment creates an isolated directory containing a Python interpreter and installed packages. It prevents version conflicts between projects: project A can use `fastapi==0.110` while project B uses `fastapi==0.95` on the same machine, with no interference.

---

**Q40. What is CI/CD?**

Continuous Integration (CI) automatically runs tests and checks every time code is pushed to version control. Continuous Delivery/Deployment (CD) automatically deploys passing builds to staging or production. For a project like this, a basic CI pipeline would:

1. Install dependencies (`pip install -r requirements.txt`)
2. Run a linter (`ruff check .`)
3. Run tests (`pytest`)
4. Build a Docker image and push it to a registry
5. Deploy to the target environment

---

## System Design

**Q41. What is the difference between vertical and horizontal scaling?**

**Vertical scaling** (scaling up) means adding more CPU, RAM, or disk to an existing server. It is simple but has a physical ceiling.

**Horizontal scaling** (scaling out) means adding more servers and distributing traffic between them. It has no hard ceiling but requires stateless application design — sessions must be stored externally (Redis, database) rather than in server memory.

---

**Q42. What is caching and what are common caching strategies?**

Caching stores the result of an expensive operation so future requests return it instantly. Common strategies:

- **Cache-aside** (lazy): the app checks the cache; on a miss, it queries the DB, stores the result, and returns it.
- **Write-through**: every DB write also updates the cache.
- **Write-behind** (write-back): writes go to the cache first, the DB is updated asynchronously.
- **TTL-based expiry**: cached entries automatically expire after a set time.

Redis and Memcached are the most common in-memory cache stores for Python web apps.

---

**Q43. How would you handle file uploads in a FastAPI application?**

Use FastAPI's `UploadFile` type with the `File` dependency:

```python
from fastapi import FastAPI, File, UploadFile

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    contents = await file.read()
    # save to disk, S3, etc.
    return {"filename": file.filename, "size": len(contents)}
```

For large files, read in chunks with `file.read(chunk_size)` to avoid loading the entire file into memory.

---

**Q44. What is the difference between synchronous and asynchronous programming?**

Synchronous code executes line by line. Each line must finish before the next starts. If a line performs slow I/O (database query, HTTP request), the thread waits.

Asynchronous code uses `async/await` to register a callback and release the thread while waiting. The event loop runs other tasks during the wait and resumes this one when the I/O completes. This lets one thread handle thousands of concurrent connections.

---

**Q45. What tools would you use to debug a slow Python API?**

- **`cProfile` / `py-spy`** — CPU profiling to find hot functions
- **`EXPLAIN`** in MySQL — shows the query execution plan to identify missing indexes
- **Logging with timestamps** — trace which part of a request takes the most time
- **`time.perf_counter()`** — inline measurement of specific blocks
- **APM tools** (Datadog, New Relic, Sentry) — distributed tracing in production
