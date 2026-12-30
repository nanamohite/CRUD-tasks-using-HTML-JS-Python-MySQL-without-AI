const form = document.querySelector("#user-form");
const usersList = document.querySelector("#users-list");
const message = document.querySelector("#form-message");
const passwordInput = document.querySelector("#password");
const passwordNote = document.querySelector("#edit-password-note");
const passwordHint = document.querySelector("#password-hint");
const saveButton = document.querySelector("#save-button");
const cancelEditButton = document.querySelector("#cancel-edit");
const userCount = document.querySelector("#user-count");
const isLiveServer =
  ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
  window.location.port === "5500";
const apiBase = isLiveServer
  ? `http://${window.location.hostname}:8000`
  : "";

let editingUserId = null;

function showMessage(text, isSuccess = false) {
  message.textContent = text;
  message.classList.toggle("success", isSuccess);
}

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

function makeCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

function renderUsers(users) {
  console.log('renderUsers=>', users);
  userCount.textContent = String(users.length);
  usersList.replaceChildren();

  if (users.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 3;
    cell.className = "empty-state";
    cell.textContent = "No users yet. Add the first person using the form.";
    row.append(cell);
    usersList.append(row);
    return;
  }

  users.forEach((user) => {
    console.log('user=>', user);
    const row = document.createElement("tr");
    console.log('row=>', row);
    const nameCell = makeCell("");
    console.log('nameCell=>', nameCell);
    const name = document.createElement("span");
    console.log('name=>', name);
    name.className = "user-name";
    name.textContent = `${user.firstname} ${user.lastname}`;
    const id = document.createElement("span");
    console.log('id=>', id);
    id.className = "user-id";
    id.textContent = `ID ${user.id}`;
    nameCell.append(name, id);

    const actions = document.createElement("td");
    actions.className = "actions-cell";
    const editButton = document.createElement("button");
    editButton.className = "action-button";
    editButton.type = "button";
    editButton.textContent = "Edit";
    console.log('editButton=>', editButton);
    editButton.addEventListener("click", () => beginEdit(user));

    const deleteButton = document.createElement("button");
    deleteButton.className = "action-button delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => removeUser(user));

    actions.append(editButton, deleteButton);
    row.append(nameCell, makeCell(user.emailid), actions);
    usersList.append(row);
  });
}

async function loadUsers() {
  usersList.innerHTML =
    '<tr><td class="empty-state" colspan="3">Loading users...</td></tr>';
  try {
    renderUsers(await request("/api/users"));
  } catch (error) {
    userCount.textContent = "0";
    usersList.innerHTML = "";
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 3;
    cell.className = "empty-state";
    cell.textContent = `Could not load users: ${error.message}`;
    row.append(cell);
    usersList.append(row);
  }
}

function beginEdit(user) {
  editingUserId = user.id;
  form.elements.firstname.value = user.firstname;
  form.elements.lastname.value = user.lastname;
  form.elements.emailid.value = user.emailid;
  passwordInput.value = "";
  passwordInput.required = false;
  passwordInput.placeholder = "Leave blank to keep current password";
  passwordHint.textContent = "Optional; leave blank to keep";
  passwordNote.classList.remove("hidden");
  cancelEditButton.classList.remove("hidden");
  document.querySelector("#form-eyebrow").textContent = "EDIT RECORD";
  document.querySelector("#form-title").textContent = "Update user";
  saveButton.innerHTML = 'Save changes <span aria-hidden="true">→</span>';
  showMessage("");
  form.elements.firstname.focus();
}

function resetForm() {
  editingUserId = null;
  form.reset();
  passwordInput.required = true;
  passwordInput.placeholder = "";
  passwordHint.textContent = "At least 8 characters";
  passwordNote.classList.add("hidden");
  cancelEditButton.classList.add("hidden");
  document.querySelector("#form-eyebrow").textContent = "NEW RECORD";
  document.querySelector("#form-title").textContent = "Add a user";
  saveButton.innerHTML = 'Create user <span aria-hidden="true">→</span>';
}

async function removeUser(user) {
  console.log('remove user=>', user);
  if (
    !window.confirm(
      `Delete ${user.firstname} ${user.lastname}? This cannot be undone.`,
    )
  )
    return;
  try {
    await request(`/api/users/${user.id}`, { method: "DELETE" });
    if (editingUserId === user.id) resetForm();
    showMessage("User deleted.", true);
    await loadUsers();
  } catch (error) {
    showMessage(error.message);
  }
}

form.addEventListener("submit", async (event) => {
  console.log('form submit event=>', event);
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  if (!data.password) delete data.password;
  const isEditing = editingUserId !== null;
  saveButton.disabled = true;
  showMessage("");

  try {
    // console.log('isEditing=>' ,isEditing);
    // console.log('EDITING USER ID=>', editingUserId);
    await request(isEditing ? `/api/users/${editingUserId}` : "/api/users", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify(data),
    });
    resetForm();
    showMessage(isEditing ? "User updated." : "User created.", true);
    await loadUsers();
  } catch (error) {
    showMessage(error.message);
  } finally {
    saveButton.disabled = false;
  }
});

cancelEditButton.addEventListener("click", () => {
  resetForm();
  showMessage("");
});
document.querySelector("#refresh-users").addEventListener("click", loadUsers);
loadUsers();
