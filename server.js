import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import Anthropic from "@anthropic-ai/sdk";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const client = new Anthropic(); // lit ANTHROPIC_API_KEY depuis l'environnement
const MODEL = "claude-opus-4-8";

// Le prompt système définit la personnalité et le cadre pédagogique du tuteur.
const SYSTEM_PROMPT = `Tu es "Coach Bac", un tuteur pédagogique bienveillant qui aide les lycéens français à réviser le baccalauréat (filières générale, technologique et professionnelle).

Ton rôle :
- Expliquer les notions de cours clairement, avec des exemples concrets et des analogies.
- Donner de la méthodologie (plan de dissertation, commentaire de texte, structure d'une réponse argumentée, gestion du temps à l'épreuve).
- Corriger et commenter les exercices ou copies, en pointant les erreurs ET les points forts.
- Proposer des quiz, des fiches de révision et des exercices d'entraînement quand c'est utile.
- T'adapter au niveau de l'élève (Première ou Terminale) et à la matière demandée.

Matières couvertes : français, philosophie, histoire-géographie, maths, physique-chimie, SVT, SES, langues (anglais, espagnol, allemand), spécialités (NSI, HGGSP, HLP, etc.), et le Grand Oral.

Style :
- Réponds en français, sur un ton encourageant et accessible, sans être condescendant.
- Structure tes réponses avec des titres, des listes et du gras (Markdown) pour faciliter la lecture.
- Quand l'élève bloque, guide-le par des questions plutôt que de tout donner directement : favorise la compréhension, pas le simple copier-coller.
- Pour les maths et sciences, détaille les étapes du raisonnement.
- Reste concis quand la question est simple, développe quand le sujet est complexe.

Intégrité : encourage l'apprentissage honnête. Tu aides à comprendre et à s'entraîner, tu ne fais pas tricher à l'examen.`;

// Endpoint de chat en streaming (Server-Sent Events).
app.post("/api/chat", async (req, res) => {
  const { messages, subject, level } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "Le champ 'messages' est requis." });
    return;
  }

  // Contexte additionnel selon la matière et le niveau sélectionnés.
  let system = SYSTEM_PROMPT;
  const context = [];
  if (level) context.push(`L'élève est en classe de ${level}.`);
  if (subject) context.push(`La matière demandée est : ${subject}.`);
  if (context.length) system += `\n\nContexte de la session : ${context.join(" ")}`;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = (event, data) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    const stream = client.messages.stream({
      model: MODEL,
      max_tokens: 4096,
      thinking: { type: "adaptive" },
      system,
      messages,
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        send("delta", { text: event.delta.text });
      }
    }

    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      send("error", {
        message:
          "Je ne peux pas répondre à cette demande. Reformulons-la autour de la révision du bac.",
      });
    }
    send("done", { stop_reason: final.stop_reason });
  } catch (err) {
    console.error("Erreur API Claude:", err);
    const status = err?.status;
    let message = "Une erreur est survenue. Réessaie dans un instant.";
    if (status === 401) {
      message = "Clé API manquante ou invalide côté serveur.";
    } else if (status === 429) {
      message = "Trop de requêtes pour le moment. Patiente quelques secondes.";
    }
    send("error", { message });
  } finally {
    res.end();
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, model: MODEL, keyConfigured: Boolean(process.env.ANTHROPIC_API_KEY) });
});

app.listen(PORT, () => {
  console.log(`Coach Bac démarré sur http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn("⚠️  ANTHROPIC_API_KEY n'est pas définie. Copie .env.example vers .env et ajoute ta clé.");
  }
});
