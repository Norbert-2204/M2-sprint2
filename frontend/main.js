let currentUser = null;

/**
 * Wyświetla komunikat w obszarze #message.
 * @param {string} text Treść komunikatu.
 * @param {string} type Typ komunikatu ('info', 'success', 'error').
 */
function showMessage(text, type = "info") {
  const messageDiv = document.getElementById("message");
  messageDiv.innerText = text;
  messageDiv.className = type;
  setTimeout(() => {
    messageDiv.innerText = "";
    messageDiv.className = "";
  }, 5000);
}

/**
 * Wyświetla powiadomienie w obszarze #notification.
 * @param {string} text Treść powiadomienia.
 */
function showNotification(text) {
  const notifDiv = document.getElementById("notification");
  notifDiv.innerText = text;
  setTimeout(() => {
    notifDiv.innerText = "";
  }, 5000);
}

/**
 * Aktualizuje widoczność pozycji w menu oraz informację o zalogowanym użytkowniku.
 */
function renderNav() {
  if (currentUser) {
    document.getElementById("nav-profile").style.display = "inline";
    document.getElementById("nav-cars").style.display = "inline";
    document.getElementById("nav-buy").style.display = "inline";
    document.getElementById("nav-logout").style.display = "inline";
    document.getElementById("nav-login").style.display = "none";
    document.getElementById("nav-register").style.display = "none";

    if (currentUser.role === "admin") {
      document.getElementById("nav-admin").style.display = "inline";
    } else {
      document.getElementById("nav-admin").style.display = "none";
    }

    document.getElementById(
      "user-info"
    ).innerText = `Zalogowany jako: ${currentUser.username} | Rola: ${currentUser.role} | Saldo: ${currentUser.balance}`;
  } else {
    document.getElementById("nav-profile").style.display = "none";
    document.getElementById("nav-cars").style.display = "none";
    document.getElementById("nav-buy").style.display = "none";
    document.getElementById("nav-logout").style.display = "none";
    document.getElementById("nav-login").style.display = "inline";
    document.getElementById("nav-register").style.display = "inline";

    document.getElementById("user-info").innerText = "Nie jesteś zalogowany";
  }
}

/**
 * Sprawdza, czy użytkownik jest zalogowany poprzez wywołanie endpointu /users.
 * Dla zwykłych userów zwracany jest obiekt, a dla admina (ze względu na uprawnienia)
 * – tablica wszystkich użytkowników. W tym przypadku wybieramy obiekt admina.
 */
async function checkAuth() {
  try {
    const token = localStorage.getItem("token");
    const res = await fetch("http://localhost:3000/users", {
      headers: {
        Authorization: "Bearer " + token,
      },
    });
    if (res.status === 200) {
      const data = await res.json();
      if (Array.isArray(data)) {
        // Założenie: konto admina znajduje się wśród użytkowników i ma role 'admin'
        currentUser = data.find((u) => u.role === "admin") || null;
      } else {
        currentUser = data;
      }
    } else {
      currentUser = null;
    }
  } catch (err) {
    currentUser = null;
  }
  renderNav();
}

/**
 * Pokazuje wskazany widok (sekcję) i ukrywa pozostałe.
 * @param {string} viewId ID widoku do pokazania.
 */
function showView(viewId) {
  const views = document.querySelectorAll(".view");
  views.forEach((view) => {
    view.style.display = "none";
  });
  const activeView = document.getElementById(viewId);
  if (activeView) {
    activeView.style.display = "block";
  }
}

/**
 * Pokazuje wskazany widok (sekcję) i ukrywa pozostałe.
 * @param {string} viewId ID widoku do pokazania.
 */
function showView(viewId) {
  const views = document.querySelectorAll(".view");
  views.forEach((view) => {
    view.style.display = "none";
  });
  const activeView = document.getElementById(viewId);
  if (activeView) {
    activeView.style.display = "block";
  }
}

document
  .querySelector('a[href="#admin"]')
  .addEventListener("click", async () => {
    showView("admin-view");
    loadAdminPanel();
  });
/**
 * Ładuje dane profilu aktualnie zalogowanego użytkownika.
 */
async function loadProfile() {
  try {
    const res = await fetch("http://localhost:3000/users");
    if (res.status === 200) {
      const data = await res.json();
      let profile;
      if (Array.isArray(data)) {
        profile = data.find((u) => u.role === "admin") || null;
      } else {
        profile = data;
      }
      if (profile) {
        document.getElementById(
          "profile-info"
        ).innerText = `Username: ${profile.username}\nSaldo: ${profile.balance}`;
      }
    }
  } catch (err) {
    showMessage("Błąd przy pobieraniu profilu", "error");
  }
}

/**
 * Ładuje listę samochodów i wyświetla je w sekcji #cars-list.
 */
async function loadCars() {
  try {
    const res = await fetch("http://localhost:3000/cars");

    if (res.status === 200) {
      const cars = await res.json();
      let html = "";
      if (cars.length === 0) {
        html = "Brak samochodów.";
      } else {
        cars.forEach((car) => {
          html += `<div class="car-item">
                     <strong>ID:</strong> ${car.id} |
                     <strong>Model:</strong> ${car.model} |
                     <strong>Cena:</strong> ${car.price} zł |
                     <strong>Właściciel:</strong> ${
                       car.ownerId ? car.ownerId : "Brak właściciela"
                     }
                   </div>`;
        });
      }
      document.getElementById("cars-list").innerHTML = html;
    }
  } catch (err) {
    showMessage("Błąd przy pobieraniu samochodów", "error");
  }
}

/**
 * Ustawia wszystkie nasłuchiwacze zdarzeń dla formularzy oraz routingu.
 */
function setupEventListeners() {
  // Routing – zmiana widoku po zmianie fragmentu URL
  window.addEventListener("hashchange", route);
  route(); // inicjalizacja

  // Formularz logowania
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = document.getElementById("loginUsername").value;
      const password = document.getElementById("loginPassword").value;
      const res = await fetch("http://localhost:3000/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.status === 200) {
        localStorage.setItem("token", data.token);
        showMessage("Zalogowano pomyślnie", "success");
        await checkAuth();
        window.location.hash = "#home";
      } else {
        showMessage(data.error || "Błąd logowania", "error");
      }
    });
  }

  // Formularz rejestracji
  const registerForm = document.getElementById("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = document.getElementById("regUsername").value;
      const password = document.getElementById("regPassword").value;
      const res = await fetch("http://localhost:3000/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.status === 201) {
        showMessage(
          "Rejestracja powiodła się, możesz się zalogować",
          "success"
        );
        window.location.hash = "#login";
      } else {
        showMessage(data.error || "Błąd rejestracji", "error");
      }
    });
  }

  // Formularz aktualizacji profilu
  const profileForm = document.getElementById("profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const newUsername = document.getElementById("newUsername").value;
      const newPassword = document.getElementById("newPassword").value;
      const userId = currentUser.id;
      const token = localStorage.getItem("token");
      const res = await fetch(`http://localhost:3000/users/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ username: newUsername, password: newPassword }),
      });
      const data = await res.json();

      if (res.status === 200) {
        if (data.token) {
          localStorage.setItem("token", data.token);
        }
        showMessage("Profil zaktualizowany", "success");
        await checkAuth();
        loadProfile();
      } else {
        showMessage(data.error || "Błąd aktualizacji profilu", "error");
      }
    });
  }

  // Formularz dodawania samochodu
  const addCarForm = document.getElementById("addCarForm");
  if (addCarForm) {
    addCarForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const model = document.getElementById("carModel").value;
      const price = parseFloat(document.getElementById("carPrice").value);
      const res = await fetch("http://localhost:3000/cars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, price }),
      });

      const data = await res.json();
      if (res.status === 201) {
        showMessage("Samochód dodany", "success");
        loadCars();
      } else {
        showMessage(data.error || "Błąd dodawania samochodu", "error");
      }
    });
  }

  // Formularz zakupu samochodu
  const buyCarForm = document.getElementById("buyCarForm");
  if (buyCarForm) {
    buyCarForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const carId = document.getElementById("buyCarId").value;
      const token = localStorage.getItem("token");
      const res = await fetch(`http://localhost:3000/cars/${carId}/buy`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
      });
      const data = await res.json();
      if (res.status === 200) {
        showMessage("Samochód zakupiony", "success");
        loadCars();
        await checkAuth(); // aktualizacja salda
      } else {
        showMessage(data.error || "Błąd zakupu samochodu", "error");
      }
    });
  }
}

/**
 * Prosty router – na podstawie fragmentu adresu URL (hash) wyświetla odpowiedni widok.
 * Specjalnie obsługujemy #logout, aby "wylogować" użytkownika (symulacja).
 */
function route() {
  const hash = window.location.hash || "#home";
  const viewId = hash.substring(1) + "-view";

  if (hash === "#logout") {
    // "Wylogowanie" – resetujemy currentUser; w prawdziwej aplikacji warto by było mieć endpoint logout
    currentUser = null;
    renderNav();
    showMessage("Wylogowano");
    window.location.hash = "#home";
    return;
  }

  showView(viewId);
  if (viewId === "profile-view") {
    loadProfile();
  }
  if (viewId === "cars-view") {
    loadCars();
  }
}

/**
 * Ustawia nasłuchiwanie Server-Sent Events, które wyświetlają powiadomienia o zdarzeniach (np. zakupie samochodu).
 */
function setupSSE() {
  const evtSource = new EventSource("/sse");
  evtSource.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    showNotification(
      `SSE: ${msg.event} - Car ID: ${msg.carId}, Buyer ID: ${msg.buyerId}`
    );
  };
}

window.addEventListener("load", async () => {
  await checkAuth();
  setupEventListeners();
  setupSSE();
});

const deleteAccountBtn = document.getElementById("deleteAccountBtn");
if (deleteAccountBtn) {
  deleteAccountBtn.addEventListener("click", async () => {
    if (
      !confirm(
        "Na pewno chcesz usunąć swoje konto? Tej akcji nie da się cofnąć."
      )
    )
      return;

    const token = localStorage.getItem("token");
    const userId = currentUser.id;

    try {
      const res = await fetch(`http://localhost:3000/users/${userId}`, {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + token,
        },
      });

      const data = await res.json();

      if (res.status === 200) {
        showMessage("Konto zostało usunięte", "success");
        localStorage.removeItem("token");
        currentUser = null;
        renderNav();
        showView("home-view");
      } else {
        showMessage(data.error || "Błąd przy usuwaniu konta", "error");
      }
    } catch (err) {
      showMessage("Błąd połączenia z serwerem", "error");
    }
  });
}

async function loadAdminPanel() {
  try {
    const token = localStorage.getItem("token");
    const res = await fetch("http://localhost:3000/users", {
      headers: { Authorization: "Bearer " + token },
    });

    if (res.status === 200) {
      const users = await res.json();
      let html = "";

      users.forEach((user) => {
        html += `
          <div class="user-item">
            <strong>ID:</strong> ${user.id} |
            <strong>Username:</strong> ${user.username} |
            <strong>Rola:</strong> ${user.role} |
            <strong>Saldo:</strong> ${user.balance}
            <form class="editUserForm" data-userid="${user.id}">
              <input type="text" name="username" placeholder="Nowy username" />
              <input type="password" name="password" placeholder="Nowe hasło" />
              <button type="submit">Zapisz</button>
            </form>
            <button class="deleteUserBtn" data-userid="${user.id}">Usuń</button>
            <form class="fundUserForm" data-userid="${user.id}" style="display:inline-block; margin-left:10px;">
              <input type="number" name="amount" placeholder="Kwota" required style="width:80px"/>
              <button type="submit">Dodaj fundusze</button>
            </form>
          </div>
        `;
      });

      document.getElementById("admin-users-list").innerHTML = html;

      document.querySelectorAll(".editUserForm").forEach((form) => {
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const userId = form.dataset.userid;
          const username = form.username.value;
          const password = form.password.value;

          const updateRes = await fetch(
            `http://localhost:3000/users/${userId}`,
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + token,
              },
              body: JSON.stringify({ username, password }),
            }
          );
          const data = await updateRes.json();

          if (updateRes.status === 200) {
            showMessage(`Zaktualizowano użytkownika ${userId}`, "success");
            loadAdminPanel();
          } else {
            showMessage(data.error || "Błąd aktualizacji", "error");
          }
        });
      });

      document.querySelectorAll(".deleteUserBtn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const userId = btn.dataset.userid;
          const delRes = await fetch(`http://localhost:3000/users/${userId}`, {
            method: "DELETE",
            headers: { Authorization: "Bearer " + token },
          });
          const data = await delRes.json();
          if (delRes.status === 200) {
            showMessage(`Usunięto użytkownika ${userId}`, "success");
            loadAdminPanel();
          } else {
            showMessage(data.error || "Błąd usuwania", "error");
          }
        });
      });

      document.querySelectorAll(".fundUserForm").forEach((form) => {
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const userId = form.dataset.userid;
          const amount = parseFloat(form.amount.value);
          if (isNaN(amount) || amount <= 0) {
            showMessage("Podaj poprawną kwotę", "error");
            return;
          }

          const fundRes = await fetch(
            `http://localhost:3000/users/${userId}/fund`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + token,
              },
              body: JSON.stringify({ amount }),
            }
          );
          const data = await fundRes.json();

          if (fundRes.status === 200) {
            showMessage(`Dodano ${amount} do użytkownika ${userId}`, "success");
            loadAdminPanel();
          } else {
            showMessage(data.error || "Błąd dodawania funduszy", "error");
          }
        });
      });
    } else {
      showMessage("Błąd pobierania listy użytkowników", "error");
    }
  } catch (err) {
    showMessage("Błąd połączenia z serwerem", "error");
  }
}
