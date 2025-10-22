// script.js
import { db, auth } from "./firebase.js";

// ✅ Usar las importaciones desde el CDN de Firebase
import {
  collection,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  doc,
  updateDoc,
  onSnapshot,
  deleteDoc,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ======= TU CÓDIGO BASE =======
const loginForm = document.getElementById("login-form");
const loginSection = document.getElementById("login");
const appSection = document.getElementById("app");
const registroDiv = document.getElementById("registro");
const mostrarRegistroBtn = document.getElementById("mostrar-registro");
const registrarBtn = document.getElementById("registrar-btn");

let currentUser = null;
let isCioffi = false;
let currentChatUser = null;

mostrarRegistroBtn.addEventListener("click", () => {
  registroDiv.style.display = registroDiv.style.display === "none" ? "block" : "none";
});

// =======================
// 🔥 REGISTRO FIREBASE + SERVER NODE
// =======================
registrarBtn.addEventListener("click", async () => {
  const nuevoUsuario = document.getElementById("nuevo-usuario").value.trim();
  const nuevoPassword = document.getElementById("nuevo-password").value.trim();

  if (!nuevoUsuario || !nuevoPassword) return alert("Complete todos los campos.");

  try {
    // 1) primero registramos en el server Node (sqlite)
    const resNode = await fetch("http://localhost:3000/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usuario: nuevoUsuario, password: nuevoPassword }),
    });

    if (!resNode.ok) {
      const err = await resNode.json().catch(() => ({}));
      console.error("Error registro server:", err);
      return alert(err.error || "Error al registrar en el servidor (usuario puede ya existir).");
    }

    // 2) luego creamos el user en Firebase Auth
    try {
      await createUserWithEmailAndPassword(auth, `${nuevoUsuario}@ordle.com`, nuevoPassword);
    } catch (firebaseErr) {
      console.warn("Advertencia: no se pudo crear usuario en Firebase Auth:", firebaseErr);
    }

    // 3) guardamos también el documento en Firestore
    try {
      await setDoc(doc(db, "usuarios", nuevoUsuario), {
        usuario: nuevoUsuario,
        rol: "usuario",
        creado: new Date(),
      });
    } catch (e) {
      console.error("Error creando doc usuario en Firestore:", e);
    }

    alert("Registro exitoso. Ya puede iniciar sesión.");
    document.getElementById("nuevo-usuario").value = "";
    document.getElementById("nuevo-password").value = "";
    registroDiv.style.display = "none";
  } catch (e) {
    console.error(e);
    alert("Error al registrar usuario.");
  }
});

// =======================
// 🔥 LOGIN con preferencia al server Node (sqlite), fallback a Firebase Auth
// =======================
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const usuario = document.getElementById("usuario").value.trim();
  const password = document.getElementById("password").value.trim();

  console.log("Intentando login con", usuario, password);

  if (usuario === "Cioffi" && password === "1234") {
    isCioffi = true;
    currentUser = "Cioffi";
    document.body.classList.add("admin-view");
    loginSection.style.display = "none";
    appSection.style.display = "grid";
    inicializarChat();
    return;
  }

  try {
    const res = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usuario, password }),
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      isCioffi = false;
      currentUser = data.usuario || usuario;
      await registrarUsuario(currentUser);
      loginSection.style.display = "none";
      appSection.style.display = "grid";
      inicializarChat();
      return;
    } else {
      console.warn("Login server falló, intentando Firebase Auth como fallback.");
    }
  } catch (err) {
    console.warn("No se pudo conectar al servidor de auth (node). Probando Firebase Auth como fallback.", err);
  }

  try {
    await signInWithEmailAndPassword(auth, `${usuario}@ordle.com`, password);
    isCioffi = false;
    currentUser = usuario;
    await registrarUsuario(usuario);
  } catch (err) {
    console.error("Error login Firebase:", err);
    alert("Usuario o contraseña incorrectos.");
    return;
  }

  loginSection.style.display = "none";
  appSection.style.display = "grid";
  inicializarChat();
});

// ======= CALENDARIO =======
const calendarioDiv = document.getElementById("calendario");
let fechaActual = new Date();
let fechaSeleccionada = null;

function generarCalendario(mes, año) {
  const diasMes = new Date(año, mes + 1, 0).getDate();
  const primerDia = new Date(año, mes, 1).getDay();

 let tabla = `
    <div class="calendario-header" style="margin-bottom:8px;">
      <button class="boton-calendario" id="prev-year">&laquo;</button>
      <button class="boton-calendario" id="prev-month">&lt;</button>
      <span>${año} - ${new Date(año, mes).toLocaleString("es-ES", { month: "long" })}</span>
      <button class="boton-calendario" id="next-month">&gt;</button>
      <button class="boton-calendario" id="next-year">&raquo;</button>
    </div>
    <table>
      <tr><th>Dom</th><th>Lun</th><th>Mar</th><th>Mié</th><th>Jue</th><th>Vie</th><th>Sáb</th></tr>
      <tr>`;

  for (let i = 0; i < primerDia; i++) tabla += "<td></td>";

  for (let dia = 1; dia <= diasMes; dia++) {
    const fechaActualTmp = new Date(año, mes, dia);
    const fechaStr = fechaActualTmp.toDateString();
    const clase = fechaSeleccionada === fechaStr ? "seleccionado" : "";
    tabla += `<td class="${clase}" onclick="seleccionarDia('${fechaStr}')">${dia}</td>`;
    if ((dia + primerDia) % 7 === 0) tabla += "</tr><tr>";
  }

  tabla += "</tr></table>";
  calendarioDiv.innerHTML = tabla;

  // Controles
  document.getElementById("prev-month").onclick = () => cambiarMes(-1);
  document.getElementById("next-month").onclick = () => cambiarMes(1);
  document.getElementById("prev-year").onclick = () => cambiarAño(-1);
  document.getElementById("next-year").onclick = () => cambiarAño(1);
}

function cambiarMes(delta) {
  fechaActual.setMonth(fechaActual.getMonth() + delta);
  generarCalendario(fechaActual.getMonth(), fechaActual.getFullYear());
}

function cambiarAño(delta) {
  fechaActual.setFullYear(fechaActual.getFullYear() + delta);
  generarCalendario(fechaActual.getMonth(), fechaActual.getFullYear());
}

function seleccionarDia(fechaStr) {
  fechaSeleccionada = fechaStr;
  generarCalendario(fechaActual.getMonth(), fechaActual.getFullYear());
  mostrarCitas();
}

window.seleccionarDia = seleccionarDia;
generarCalendario(fechaActual.getMonth(), fechaActual.getFullYear());

// ======= CITAS FIRESTORE =======
const citasForm = document.getElementById("citas-form");
const citasLista = document.getElementById("citas-lista");
let citas = {};

citasForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!fechaSeleccionada) return alert("Seleccione un día primero.");

  const titulo = document.getElementById("titulo").value;
  const descripcion = document.getElementById("descripcion").value;

  try {
    await addDoc(collection(db, "citas"), {
      usuario: currentUser,
      fecha: fechaSeleccionada,
      titulo,
      descripcion,
      creado: new Date(),
    });
  } catch (e) {
    console.error("Error al guardar cita:", e);
  }

  document.getElementById("titulo").value = "";
  document.getElementById("descripcion").value = "";
  mostrarCitas();
});

async function mostrarCitas() {
  citasLista.innerHTML = "";
  const q = await getDocs(collection(db, "citas"));
  q.forEach((docu) => {
    const data = docu.data();
    if (data.usuario === currentUser && data.fecha === fechaSeleccionada) {
      const div = document.createElement("div");
      div.classList.add("cita");
      div.innerHTML = `
        <strong>${data.titulo}</strong><br>${data.descripcion}
      `;

      // Botón de borrar estilo uniforme y debajo
      const borrarBtn = document.createElement("button");
      borrarBtn.classList.add("btn"); // usa tu clase de botones principal
      borrarBtn.style.marginTop = "6px";
      borrarBtn.textContent = "Borrar trabajo";
      borrarBtn.onclick = async () => {
        try {
          await deleteDoc(doc(db, "citas", docu.id));
          mostrarCitas();
        } catch (err) {
          console.error("Error borrando cita:", err);
          alert("No se pudo borrar la cita.");
        }
      };

      div.appendChild(borrarBtn);
      citasLista.appendChild(div);
    }
  });
}

// ======= NOTAS FIRESTORE =======
const notaInput = document.getElementById("nota-input");
const notasDiv = document.getElementById("notas");
const agregarNotaBtn = document.getElementById("agregar-nota");

agregarNotaBtn.addEventListener("click", async () => {
  const texto = notaInput.value.trim();
  if (texto !== "") {
    const div = document.createElement("div");
    div.classList.add("nota");
    div.textContent = texto;
    notasDiv.appendChild(div);

    await addDoc(collection(db, "notas"), {
      usuario: currentUser,
      texto,
      creado: new Date(),
    });

    notaInput.value = "";
  }
});

// ======= CHAT FIRESTORE =======
const chatBox = document.getElementById("mensajes");
const mensajeInput = document.getElementById("mensaje-input");
const enviarBtn = document.getElementById("enviar-mensaje");
const chatAdminList = document.getElementById("chat-admin-list");

async function registrarUsuario(nombre) {
  const ref = doc(db, "usuarios", nombre);
  const docu = await getDoc(ref);
  if (!docu.exists()) {
    await setDoc(ref, { usuario: nombre, rol: "usuario" });
  }
}

function inicializarChat() {
  if (!isCioffi) {
    document.querySelectorAll(".panel").forEach((p) => {
      if (p.id !== "chat-panel") p.style.display = "none";
    });
  }

  if (isCioffi) {
    chatAdminList.classList.remove("hidden");
    cargarListaUsuarios();
  } else {
    currentChatUser = "Cioffi";
    chatAdminList.classList.add("hidden");
    cargarMensajes();
  }
}

async function cargarListaUsuarios() {
  chatAdminList.innerHTML = "<strong>Chats activos:</strong>";
  const snapshot = await getDocs(collection(db, "usuarios"));

  snapshot.forEach((docu) => {
    const u = docu.data().usuario;
    if (u !== "Cioffi") {
      const div = document.createElement("div");
      div.classList.add("chat-user");
      div.style.display = "flex";
      div.style.justifyContent = "space-between";
      div.style.alignItems = "center";
      div.style.padding = "5px 8px";
      div.style.borderBottom = "1px solid #ddd";

      const nombreSpan = document.createElement("span");
      nombreSpan.textContent = u;
      nombreSpan.style.cursor = "pointer";
      nombreSpan.style.fontWeight = "500";
      nombreSpan.onclick = () => {
        currentChatUser = u;
        cargarMensajes();
      };

      const borrarBtn = document.createElement("span");
      borrarBtn.textContent = "×";
      borrarBtn.style.cursor = "pointer";
      borrarBtn.style.color = "black";
      borrarBtn.style.fontSize = "18px";
      borrarBtn.style.marginLeft = "8px";
      borrarBtn.style.userSelect = "none";
      borrarBtn.title = "Borrar chat";
      borrarBtn.onclick = async (e) => {
        e.stopPropagation();
        await eliminarChat(u);
      };

      div.appendChild(nombreSpan);
      div.appendChild(borrarBtn);
      chatAdminList.appendChild(div);
    }
  });
}

async function eliminarChat(usuario) {
  const confirmar = confirm(`¿Seguro que deseas eliminar el chat con "${usuario}"?`);
  if (!confirmar) return;

  const chatKey = generarChatKey("Cioffi", usuario);
  const snapshot = await getDocs(collection(db, "chats"));
  snapshot.forEach(async (d) => {
    if (d.data().chatKey === chatKey) {
      await deleteDoc(doc(db, "chats", d.id));
    }
  });

  alert(`Chat con "${usuario}" eliminado correctamente.`);
}

// ===== Enviar mensaje con click y Enter =====
enviarBtn.addEventListener("click", enviarMensaje);

mensajeInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    e.preventDefault(); // evita salto de línea
    enviarMensaje();
  }
});

async function enviarMensaje() {
  const texto = mensajeInput.value.trim();
  if (!texto) return;

  const chatKey = generarChatKey(currentUser, currentChatUser);
  await addDoc(collection(db, "chats"), {
    chatKey,
    remitente: currentUser,
    texto,
    hora: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    timestamp: new Date(),
  });

  mensajeInput.value = "";
  cargarMensajes();
}

function generarChatKey(u1, u2) {
  return [u1, u2].sort().join("_chat_");
}

// ======= CARGAR MENSAJES FIRESTORE =======
async function cargarMensajes() {
  if (!currentChatUser) return;
  chatBox.innerHTML = "";

  const chatKey = generarChatKey(currentUser, currentChatUser);
  const q = collection(db, "chats");

  onSnapshot(q, (snapshot) => {
    chatBox.innerHTML = ""; // Limpiar chat
    const mensajes = [];

    snapshot.forEach((d) => {
      const data = d.data();
      if (data.chatKey === chatKey) mensajes.push({ ...data, id: d.id });
    });

    mensajes.sort((a, b) => a.timestamp - b.timestamp);

    mensajes.forEach((m) => {
      const div = document.createElement("div");
      div.classList.add("mensaje");
      div.classList.add(m.remitente === currentUser ? "enviado" : "recibido");

      // Contenido del mensaje
      div.innerHTML = `<strong>${m.remitente}</strong>: ${m.texto}
        <span style="font-size:0.8em; color:#555; float:right;">${m.hora}</span>`;

      // Botón de borrar solo para mensajes propios
      if (m.remitente === currentUser) {
        const borrarBtn = document.createElement("span");
        borrarBtn.textContent = "×";
        borrarBtn.style.cursor = "pointer";
        borrarBtn.style.color = "#ffffffff";
        borrarBtn.style.fontWeight = "bold";
        borrarBtn.style.marginLeft = "5px";
        borrarBtn.title = "Borrar mensaje";

        borrarBtn.onclick = async () => {
          const snapshot = await getDocs(collection(db, "chats"));
          snapshot.forEach(async (d) => {
            const data = d.data();
            if (
              data.chatKey === generarChatKey(currentUser, currentChatUser) &&
              data.remitente === currentUser &&
              data.texto === m.texto &&
              data.hora === m.hora
            ) {
              await deleteDoc(doc(db, "chats", d.id));
            }
          });
        };

        div.appendChild(borrarBtn);
      }

      chatBox.appendChild(div);
    });

    chatBox.scrollTop = chatBox.scrollHeight;
  });
}
