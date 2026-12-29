import hashlib
import hmac
import os
import re
import secrets
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator, Optional

import mysql.connector
from fastapi import FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
PASSWORD_ITERATIONS = 310_000
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

app = FastAPI(title="Simple User Manager", docs_url=None, redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5500",
        "http://127.0.0.1:5500",
    ],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class UserInput(BaseModel):
    firstname: str = Field(min_length=1, max_length=100)
    lastname: str = Field(min_length=1, max_length=100)
    emailid: str = Field(min_length=3, max_length=254)
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)

    @field_validator("emailid")
    @classmethod
    def validate_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not EMAIL_PATTERN.fullmatch(value):
            raise ValueError("Enter a valid email address.")
        return value


class UserCreate(UserInput):
    password: str = Field(min_length=8, max_length=128)


class UserPublic(BaseModel):
    id: int
    firstname: str
    lastname: str
    emailid: str


def get_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "crud-python"),
    )


@contextmanager
def database_cursor(dictionary: bool = False) -> Iterator:
    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=dictionary)
        yield connection, cursor
    except mysql.connector.Error as error:
        if error.errno == 1062:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this email address already exists.",
            ) from error
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database operation failed: {error}",
        ) from error
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${salt.hex()}${digest.hex()}"


def user_values(user: UserInput) -> tuple[str, str, str]:
    return user.firstname.strip(), user.lastname.strip(), user.emailid.strip().lower()


@app.get("/", include_in_schema=False)
def home():
    from fastapi.responses import FileResponse

    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/users", response_model=list[UserPublic])
def list_users():
    with database_cursor(dictionary=True) as (_, cursor):
        cursor.execute(
            "SELECT id, firstname, lastname, emailid FROM users ORDER BY id DESC"
        )
        return cursor.fetchall()


@app.post("/api/users", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
def create_user(user: UserCreate):
    firstname, lastname, emailid = user_values(user)
    if not firstname or not lastname:
        raise HTTPException(status_code=422, detail="First and last names are required.")

    with database_cursor(dictionary=True) as (connection, cursor):
        cursor.execute(
            "INSERT INTO users (firstname, lastname, emailid, password) "
            "VALUES (%s, %s, %s, %s)",
            (firstname, lastname, emailid, hash_password(user.password)),
        )
        user_id = cursor.lastrowid
        connection.commit()
        cursor.execute(
            "SELECT id, firstname, lastname, emailid FROM users WHERE id = %s",
            (user_id,),
        )
        return cursor.fetchone()


@app.put("/api/users/{user_id}", response_model=UserPublic)
def update_user(user_id: int, user: UserInput):
    firstname, lastname, emailid = user_values(user)
    if not firstname or not lastname:
        raise HTTPException(status_code=422, detail="First and last names are required.")

    with database_cursor(dictionary=True) as (connection, cursor):
        if user.password:
            cursor.execute(
                "UPDATE users SET firstname = %s, lastname = %s, emailid = %s, "
                "password = %s WHERE id = %s",
                (
                    firstname,
                    lastname,
                    emailid,
                    hash_password(user.password),
                    user_id,
                ),
            )
        else:
            cursor.execute(
                "UPDATE users SET firstname = %s, lastname = %s, emailid = %s "
                "WHERE id = %s",
                (firstname, lastname, emailid, user_id),
            )

        if cursor.rowcount == 0:
            cursor.execute("SELECT id FROM users WHERE id = %s", (user_id,))
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="User not found.")

        connection.commit()
        cursor.execute(
            "SELECT id, firstname, lastname, emailid FROM users WHERE id = %s",
            (user_id,),
        )
        return cursor.fetchone()


@app.delete("/api/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int):
    with database_cursor() as (connection, cursor):
        cursor.execute("DELETE FROM users WHERE id = %s", (user_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="User not found.")
        connection.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
