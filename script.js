// ===== Utilities =====
const qs = (s, r = document) => r.querySelector(s);
const qsa = (s, r = document) => [...r.querySelectorAll(s)];
const fmtINR = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

const todayISO = () => new Date().toISOString().slice(0, 10);

// Password hashing (demo) using SubtleCrypto SHA-256
async function hash(str) {
  const enc = new TextEncoder().encode(str);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ===== Auth & Storage =====
const USERS_KEY = "et_users";
const CURR_KEY = "et_current_user";
const THEME_KEY = "et_theme";

function loadUsers() { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); }
function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
function setCurrentUser(email) { localStorage.setItem(CURR_KEY, email); }
function getCurrentUser() { return localStorage.getItem(CURR_KEY); }
function clearCurrentUser() { localStorage.removeItem(CURR_KEY); }

function txKey(email) { return `transactions_${email}`; }
function loadTx(email) { return JSON.parse(localStorage.getItem(txKey(email)) || "[]"); }
function saveTx(email, tx) { localStorage.setItem(txKey(email), JSON.stringify(tx)); }

// ===== Elements =====
const transactionForm = qs("#transaction-form");
const transactionList = qs("#transaction-list");
const totalIncome = qs("#total-income");
const totalExpense = qs("#total-expense");
const netBalance = qs("#net-balance");
const emptyState = qs("#empty-state");

const searchEl = qs("#search");
const filterType = qs("#filter-type");
const filterCategory = qs("#filter-category");
const filterStart = qs("#filter-start");
const filterEnd = qs("#filter-end");
const clearFilters = qs("#clear-filters");

const loginOpenBtn = qs("#login-open");
const logoutBtn = qs("#logout-btn");
const welcomeText = qs("#welcome-text");
const authModal = qs("#auth-modal");
const authClose = qs("#auth-close");
const tabBtns = qsa(".tab-btn");
const loginTab = qs("#login-tab");
const signupTab = qs("#signup-tab");
const loginForm = qs("#login-form");
const signupForm = qs("#signup-form");

const themeToggle = qs("#theme-toggle");

// ===== Theme =====
function applyTheme(t) {
  if (t === "light") {
    document.documentElement.classList.add("light");
  } else {
    document.documentElement.classList.remove("light");
  }
}
applyTheme(localStorage.getItem(THEME_KEY) || "dark");
themeToggle.addEventListener("click", () => {
  const now = document.documentElement.classList.contains("light") ? "dark" : "light";
  localStorage.setItem(THEME_KEY, now);
  applyTheme(now);
});

// ===== App State =====
let transactions = [];
let userEmail = getCurrentUser() || null;
let users = loadUsers();

// ===== Helpers =====
function requireAuth() {
  if (!userEmail) {
    openAuthModal();
    return false;
  }
  return true;
}

function setWelcome() {
  if (userEmail) {
    const user = users.find((u) => u.email === userEmail);
    welcomeText.textContent = `Hi, ${user?.name || "User"}`;
    loginOpenBtn.hidden = true;
    logoutBtn.hidden = false;
  } else {
    welcomeText.textContent = "";
    loginOpenBtn.hidden = false;
    logoutBtn.hidden = true;
  }
}

function openAuthModal() {
  tabTo("login-tab");
  if (typeof authModal.showModal === "function") {
    authModal.showModal();
  } else {
    authModal.setAttribute("open", "open");
  }
}
function closeAuthModal() {
  if (authModal.open) authModal.close();
}

function tabTo(id) {
  tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === id));
  [loginTab, signupTab].forEach((t) => {
    const isMatch = t.id === id;
    t.hidden = !isMatch;
    t.classList.toggle("active", isMatch);
  });
}

tabBtns.forEach((b) => b.addEventListener("click", () => tabTo(b.dataset.tab)));
authClose.addEventListener("click", closeAuthModal);
loginOpenBtn.addEventListener("click", openAuthModal);

// ===== Auth Handlers =====
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = qs("#login-email").value.trim().toLowerCase();
  const password = qs("#login-password").value;

  const u = users.find((x) => x.email === email);
  if (!u) return alert("No account found. Please sign up.");

  const passHash = await hash(password);
  if (u.password !== passHash) return alert("Incorrect password.");

  userEmail = email;
  setCurrentUser(email);
  transactions = loadTx(userEmail);
  setWelcome();
  render();
  closeAuthModal();
  transactionForm.reset();
});

signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = qs("#signup-name").value.trim();
  const email = qs("#signup-email").value.trim().toLowerCase();
  const password = qs("#signup-password").value;

  if (users.some((u) => u.email === email)) {
    return alert("Email already registered. Please log in.");
  }
  const passHash = await hash(password);
  users.push({ name, email, password: passHash, createdAt: Date.now() });
  saveUsers(users);

  userEmail = email;
  setCurrentUser(email);
  transactions = [];
  saveTx(userEmail, transactions);
  setWelcome();
  render();
  closeAuthModal();
  signupForm.reset();
});

logoutBtn.addEventListener("click", () => {
  if (confirm("Logout from this account?")) {
    clearCurrentUser();
    userEmail = null;
    transactions = [];
    setWelcome();
    render();
    openAuthModal();
  }
});

// ===== Transactions UI =====
function displayTransactions(list = transactions) {
  transactionList.innerHTML = "";
  if (!list.length) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  list.forEach((t, index) => {
    const tr = document.createElement("tr");

    const tdDate = document.createElement("td");
    tdDate.textContent = t.date;

    const tdDesc = document.createElement("td");
    tdDesc.textContent = t.description;

    const tdCat = document.createElement("td");
    tdCat.textContent = t.category;

    const tdType = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "badge " + (t.type === "expense" ? "expense" : "");
    badge.textContent = t.type.toUpperCase();
    tdType.appendChild(badge);

    const tdAmt = document.createElement("td");
    tdAmt.textContent = fmtINR(t.amount);

    const tdAct = document.createElement("td");
    const rowActions = document.createElement("div");
    rowActions.className = "row-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startEdit(index));

    const delBtn = document.createElement("button");
    delBtn.className = "btn danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => deleteTransaction(index));

    rowActions.appendChild(editBtn);
    rowActions.appendChild(delBtn);
    tdAct.appendChild(rowActions);

    tr.append(tdDate, tdDesc, tdCat, tdType, tdAmt, tdAct);

    // Responsive labels
    tr.querySelectorAll("td").forEach((td, i) => {
      const labels = ["Date", "Description", "Category", "Type", "Amount", "Action"];
      td.setAttribute("data-label", labels[i]);
    });

    transactionList.appendChild(tr);
  });
  updateSummary(list);
}

function updateSummary(list = transactions) {
  let income = 0, expense = 0;
  list.forEach((t) => (t.type === "income" ? (income += Number(t.amount)) : (expense += Number(t.amount))));
  totalIncome.textContent = fmtINR(income);
  totalExpense.textContent = fmtINR(expense);
  netBalance.textContent = fmtINR(income - expense);
}

function persist() {
  if (!userEmail) return;
  saveTx(userEmail, transactions);
}

function startEdit(index) {
  const t = transactions[index];
  qs("#edit-index").value = String(index);
  qs("#date").value = t.date;
  qs("#description").value = t.description;
  qs("#category").value = t.category;
  qs("#amount").value = t.amount;
  qs("#type").value = t.type;
  qs("#submit-btn").textContent = "Update Transaction";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Add / Update Transaction
transactionForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!requireAuth()) return;

  const date = qs("#date").value;
  const description = qs("#description").value.trim();
  const category = qs("#category").value;
  const amount = parseFloat(qs("#amount").value);
  const type = qs("#type").value;
  const editIndex = qs("#edit-index").value;

  if (!date || !description || !category || !amount || !type) {
    alert("Please fill all fields!");
    return;
  }

  const obj = { date, description, category, amount, type };

  if (editIndex !== "") {
    transactions[Number(editIndex)] = obj;
  } else {
    transactions.unshift(obj); // newest first
  }

  persist();
  transactionForm.reset();
  qs("#edit-index").value = "";
  qs("#submit-btn").textContent = "Add Transaction";
  render();
});

qs("#reset-btn").addEventListener("click", () => {
  transactionForm.reset();
  qs("#edit-index").value = "";
  qs("#submit-btn").textContent = "Add Transaction";
});

// Delete Transaction
function deleteTransaction(index) {
  if (!requireAuth()) return;
  const t = transactions[index];
  if (confirm(`Delete "${t.description}" of ${fmtINR(t.amount)}?`)) {
    transactions.splice(index, 1);
    persist();
    render();
  }
}

// ===== Filters =====
function applyFilters() {
  const q = searchEl.value.trim().toLowerCase();
  const ty = filterType.value;
  const cat = filterCategory.value;
  const start = filterStart.value ? new Date(filterStart.value) : null;
  const end = filterEnd.value ? new Date(filterEnd.value) : null;

  let list = [...transactions];

  if (q) list = list.filter((t) => t.description.toLowerCase().includes(q));
  if (ty) list = list.filter((t) => t.type === ty);
  if (cat) list = list.filter((t) => t.category === cat);
  if (start) list = list.filter((t) => new Date(t.date) >= start);
  if (end) list = list.filter((t) => new Date(t.date) <= end);

  displayTransactions(list);
}

[searchEl, filterType, filterCategory, filterStart, filterEnd].forEach((el) =>
  el.addEventListener("input", applyFilters)
);

clearFilters.addEventListener("click", () => {
  searchEl.value = "";
  filterType.value = "";
  filterCategory.value = "";
  filterStart.value = "";
  filterEnd.value = "";
  displayTransactions(transactions);
});

// ===== Init =====
function render() {
  if (!userEmail) {
    totalIncome.textContent = fmtINR(0);
    totalExpense.textContent = fmtINR(0);
    netBalance.textContent = fmtINR(0);
    transactionList.innerHTML = "";
    emptyState.hidden = false;
    return;
  }
  transactions = loadTx(userEmail);
  displayTransactions(transactions);
}

function bootstrap() {
  setWelcome();
  if (userEmail) {
    transactions = loadTx(userEmail);
  }
  // Set default date for convenience
  qs("#date").value = todayISO();
  render();
  // If no user, force modal
  if (!userEmail) openAuthModal();
}

bootstrap();
