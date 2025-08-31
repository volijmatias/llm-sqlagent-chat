const chatBox = document.getElementById("chat");
const questionInput = document.getElementById("question");
var conversation = [];

// app.js
const textarea = document.getElementById("question");

textarea.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault(); // prevent newline
    sendQuestion();
  }
});


function confirmDialog(message) {
  return new Promise((resolve) => {
    const overlay = document.getElementById("confirm-dialog");
    const msg = document.getElementById("confirm-message");
    const yesBtn = document.getElementById("confirm-yes");
    const noBtn = document.getElementById("confirm-no");

    msg.textContent = message;
    overlay.classList.add("show");

    const cleanup = () => {
      overlay.classList.remove("show");
      yesBtn.onclick = null;
      noBtn.onclick = null;
    };

    yesBtn.onclick = () => {
      cleanup();
      resolve(true);
    };
    noBtn.onclick = () => {
      cleanup();
      resolve(false);
    };
  });
}

async function deleteFile(filename) {
  const confirmed = await confirmDialog(`¿Seguro que deseas eliminar ${filename}?`);
  if (!confirmed) return;

  try {
    const response = await fetch("https://delete-file-service-5462055953.us-central1.run.app", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({ user_id: userId, filename: filename })
    });

    const data = await response.json();
    if (response.ok) {
      showToast(data.message, "success");
      fetchUserFiles();
    } else {
      showToast("Error: " + data.error, "error");
    }
  } catch (err) {
    showToast("Error al conectar con el servidor: " + err, "error");
  }
}



async function fetchUserFiles() {
    const response = await fetch("https://list-files-service-5462055953.us-central1.run.app", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ user_id: userId })
    });

    const data = await response.json();
    const fileList = document.getElementById("file-list");
    fileList.innerHTML = "";

    data.files.forEach(f => {
	    const div = document.createElement("div");
	    div.className = "file-item";

	    const icon = document.createElement("span");
	    icon.className = "file-icon";
	    icon.textContent = "📄";

	    const link = document.createElement("a");
	    link.href = f.url;
	    link.textContent = f.name;
	    link.className = "file-name";
	    link.target = "_blank";

	    const deleteBtn = document.createElement("button");
	    deleteBtn.textContent = "🗑️";
	    deleteBtn.style.marginLeft = "auto";
	    deleteBtn.onclick = () => deleteFile(f.name);

	    div.appendChild(icon);
	    div.appendChild(link);
	    div.appendChild(deleteBtn);
	    fileList.appendChild(div);
	});


}


async function sendQuestion() {
    const question = questionInput.value.trim();
    if (!question) return;

    // Mostrar mensaje del usuario
    addMessage(question, "user");
    questionInput.value = "";

    // Mostrar mensaje temporal de "cargando"
    const loadingMsg = addMessage("Consultando...", "bot");

    try {
        const response = await fetch("https://poc-deepseek-app-5462055953.europe-west1.run.app", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                conversation: conversation,
                user_id: userId  // <-- add this line
            })
        });

        const data = await response.json();
        removeMessage(loadingMsg);

        if (data.answer) {
            let extraHTML = "";

            if (data.plot && data.plot !== null) {
                // Crear un div único para este gráfico
                const plotId = "plot-" + Date.now(); // id único
                extraHTML = `<div id="${plotId}" style="width:100%;height:400px;"></div>`;

                // Agregar el mensaje con el div
                const msgElement = addMessage(data.answer, "assistant", extraHTML);

                // Renderizar Plotly dentro del div
                Plotly.newPlot(plotId, data.plot.data, data.plot.layout);
            } else {
                addMessage(data.answer, "assistant");
            }
        }
    } catch (err) {
        removeMessage(loadingMsg);
        addMessage("Error al conectar con la API: " + err, "bot");
    }
}

// Función para agregar un mensaje
function addMessage(text, sender, extraHTML = "", save = true) {
    if (sender !== "bot" && save) {
        conversation.push({
            "role": sender,
            "content": text
        });
        localStorage.setItem("chatHistory", JSON.stringify(conversation));
    }

    const msg = document.createElement("div");
    msg.classList.add("message", sender);

    // Renderizar markdown
    msg.innerHTML = marked.parse(text) + extraHTML;
    chatBox.appendChild(msg);

    // Scroll automático (asegura que se ejecute tras el render)
    setTimeout(() => {
        chatBox.scrollTop = chatBox.scrollHeight;
    }, 50);

    return msg;
}


// Función para remover un mensaje (loading)
function removeMessage(msgElement) {
    chatBox.removeChild(msgElement);
}

// Función para eliminar los mensajes históricos del historial
function clearHistory() {
    localStorage.removeItem("chatHistory");     // borrar almacenamiento
    document.getElementById("chat").innerHTML = ""; // limpiar chat visual
    conversation = [];                          // resetear memoria en JS
}

// Restaurar conversación desde localStorage al cargar la página
window.onload = function () {
    const saved = localStorage.getItem("chatHistory");
    if (saved) {
        conversation = JSON.parse(saved);
        conversation.forEach(msg => {
            addMessage(msg.content, msg.role, "", false);
        });
    }
};


// --- Drag & Drop Upload ---
const dropArea = document.getElementById("drop-area");
const fileElem = document.getElementById("fileElem");
const uploadStatus = document.getElementById("upload-status");

// ===== User Identifier Cookie =====
function getOrCreateUserId() {
    const cookieName = "user_id";
    const match = document.cookie.match(new RegExp("(^| )" + cookieName + "=([^;]+)"));
    if (match) {
        return match[2]; // Return existing identifier
    } else {
        const newId = crypto.randomUUID(); // Generate unique identifier
        const expiration = new Date();
        expiration.setDate(expiration.getDate() + 90); // 90 days
        document.cookie = `${cookieName}=${newId}; expires=${expiration.toUTCString()}; path=/; Secure; SameSite=Strict`;
        return newId;
    }
}
const userId = getOrCreateUserId();
fetchUserFiles();

// ===== Drag Events =====
["dragenter", "dragover"].forEach(eventName => {
    dropArea.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropArea.classList.add("hover");
    }, false);
});

["dragleave", "drop"].forEach(eventName => {
    dropArea.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropArea.classList.remove("hover");
    }, false);
});

// ===== Drop Files =====
dropArea.addEventListener("drop", (e) => {
    const files = e.dataTransfer.files;
    handleFiles(files);
});

// ===== Click to Select Files =====
dropArea.addEventListener("click", () => fileElem.click());
fileElem.addEventListener("change", () => handleFiles(fileElem.files));

function handleFiles(files) {
    Array.from(files).forEach(uploadFile);
}

async function uploadFile(file) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("user_id", userId); // Attach user identifier

    //uploadStatus.textContent = `Subiendo ${file.name}...`;
    showToast(`Subiendo ${file.name}...`, "info");

    try {
        const response = await fetch("https://upload-file-system-5462055953.europe-west1.run.app", {
            method: "POST",
            body: formData
        });
        if(response.ok){
            //uploadStatus.textContent = `${file.name} subido correctamente.`;
	    showToast("Archivo subido con éxito ✅", "success");
	    fetchUserFiles();
        } else {
            //uploadStatus.textContent = `Error subiendo ${file.name}`;
	    showToast("Hubo un error al subir el archivo ❌", "error");

        }
    } catch (err) {
        uploadStatus.textContent = `Error: ${err}`;
    }
}

function showToast(message, type = "success", timeout = 3000) {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;

  container.appendChild(toast);

  // trigger animation
  setTimeout(() => toast.classList.add("show"), 50);

  // remove after timeout
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, timeout);
}

