// Coach Bac — logique frontend : chat en streaming + rendu Markdown léger.

const messagesEl = document.getElementById("messages");
const form = document.getElementById("composer");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");
const levelEl = document.getElementById("level");
const subjectEl = document.getElementById("subject");
const newChatBtn = document.getElementById("new-chat");

// Historique conversationnel au format attendu par l'API (role/content).
let history = [];
let streaming = false;

// --- Rendu Markdown minimaliste (titres, gras, italique, listes, code) ---
function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderMarkdown(md) {
  let html = escapeHtml(md);

  // Blocs de code ```
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
    return `<pre><code>${code.replace(/\n$/, "")}</code></pre>`;
  });

  // Code en ligne `...`
  html = html.replace(/`([^`\n]+)`/g, "<code>$1</code>");

  // Titres
  html = html.replace(/^### (.*)$/gm, "<h3>$1</h3>");
  html = html.replace(/^## (.*)$/gm, "<h2>$1</h2>");
  html = html.replace(/^# (.*)$/gm, "<h2>$1</h2>");

  // Gras et italique
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

  // Listes
  html = html.replace(/^(?:\s*[-*] .*(?:\n|$))+/gm, (block) => {
    const items = block
      .trim()
      .split("\n")
      .map((l) => `<li>${l.replace(/^\s*[-*] /, "")}</li>`)
      .join("");
    return `<ul>${items}</ul>`;
  });
  html = html.replace(/^(?:\s*\d+\. .*(?:\n|$))+/gm, (block) => {
    const items = block
      .trim()
      .split("\n")
      .map((l) => `<li>${l.replace(/^\s*\d+\. /, "")}</li>`)
      .join("");
    return `<ol>${items}</ol>`;
  });

  // Paragraphes (lignes restantes séparées par double saut)
  html = html
    .split(/\n{2,}/)
    .map((block) =>
      /^\s*<(h\d|ul|ol|pre)/.test(block) ? block : `<p>${block.replace(/\n/g, "<br>")}</p>`
    )
    .join("");

  return html;
}

function clearWelcome() {
  const w = messagesEl.querySelector(".welcome");
  if (w) w.remove();
}

function addMessage(role, text) {
  clearWelcome();
  const el = document.createElement("div");
  el.className = `msg ${role}`;
  if (role === "assistant") {
    el.innerHTML = renderMarkdown(text);
  } else {
    el.textContent = text;
  }
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return el;
}

async function sendMessage(text) {
  if (streaming || !text.trim()) return;
  streaming = true;
  sendBtn.disabled = true;

  addMessage("user", text);
  history.push({ role: "user", content: text });

  const assistantEl = addMessage("assistant", "");
  assistantEl.classList.add("cursor");
  let full = "";

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: history,
        subject: subjectEl.value,
        level: levelEl.value,
      }),
    });

    if (!res.ok || !res.body) {
      throw new Error("Réponse serveur invalide");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // Découpe les événements SSE (séparés par double saut de ligne).
      const parts = buffer.split("\n\n");
      buffer = parts.pop();

      for (const part of parts) {
        const lines = part.split("\n");
        const event = lines.find((l) => l.startsWith("event: "))?.slice(7);
        const dataLine = lines.find((l) => l.startsWith("data: "))?.slice(6);
        if (!dataLine) continue;
        const data = JSON.parse(dataLine);

        if (event === "delta") {
          full += data.text;
          assistantEl.innerHTML = renderMarkdown(full);
          messagesEl.scrollTop = messagesEl.scrollHeight;
        } else if (event === "error") {
          full += `\n\n⚠️ ${data.message}`;
          assistantEl.innerHTML = renderMarkdown(full);
        }
      }
    }
  } catch (err) {
    console.error(err);
    full += "\n\n⚠️ Connexion interrompue. Réessaie.";
    assistantEl.innerHTML = renderMarkdown(full);
  } finally {
    assistantEl.classList.remove("cursor");
    if (full.trim()) history.push({ role: "assistant", content: full });
    streaming = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

// --- Événements UI ---
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value;
  input.value = "";
  input.style.height = "auto";
  sendMessage(text);
});

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});

// Auto-redimensionnement de la zone de texte.
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 200) + "px";
});

// Boutons d'exemples.
document.querySelectorAll(".chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    input.value = btn.dataset.prompt;
    input.focus();
    input.dispatchEvent(new Event("input"));
  });
});

newChatBtn.addEventListener("click", () => {
  if (streaming) return;
  history = [];
  messagesEl.innerHTML = `
    <div class="welcome">
      <h1>Nouvelle session 🎯</h1>
      <p>De quoi as-tu besoin aujourd'hui ? Une notion, une méthode, une correction ou un quiz ?</p>
    </div>`;
});

input.focus();
