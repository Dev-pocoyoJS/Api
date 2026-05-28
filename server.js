const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors());
app.use(express.json());

// Armazenamento em memória
const sessions = {};
const messages = {}; // jobId -> [mensagens]
const globalMessages = []; // chat global entre servidores
let messageIdCounter = 1;

function generateId() {
    return `msg_${Date.now()}_${messageIdCounter++}`;
}

// ─── INIT SESSION ────────────────────────────────────────────────────────────
app.post("/api/v1/chat/init", (req, res) => {
    const { userId, username, displayName, jobId, placeId } = req.body;
    if (!userId || !jobId) return res.json({ success: false, message: "Missing fields" });

    sessions[userId] = { userId, username, displayName, jobId, placeId, joinedAt: Date.now() };

    if (!messages[jobId]) messages[jobId] = [];

    res.json({ success: true, message: "Session initialized" });
});

// ─── SEND MESSAGE ────────────────────────────────────────────────────────────
app.post("/api/v1/chat/send", (req, res) => {
    const { userId, username, displayName, jobId, message, chatType } = req.body;
    if (!userId || !message || !jobId) return res.json({ success: false, message: "Missing fields" });

    if (message.length > 200) return res.json({ success: false, message: "Mensagem muito longa" });

    const msgData = {
        id: generateId(),
        userId,
        username,
        displayName,
        message,
        jobId,
        chatType: chatType || "general",
        timestamp: Date.now()
    };

    if (!messages[jobId]) messages[jobId] = [];
    messages[jobId].push(msgData);
    globalMessages.push(msgData);

    // Limitar histórico
    if (messages[jobId].length > 200) messages[jobId].shift();
    if (globalMessages.length > 500) globalMessages.shift();

    res.json({ success: true, message: "Mensagem enviada", messageData: msgData });
});

// ─── GET MESSAGES ────────────────────────────────────────────────────────────
app.get("/api/v1/chat/messages", (req, res) => {
    const { jobId, after, limit, chatType } = req.query;
    if (!jobId) return res.json({ success: false, message: "Missing jobId" });

    let msgs = messages[jobId] || [];

    if (after) {
        const afterTs = parseInt(after);
        msgs = msgs.filter(m => m.timestamp > afterTs);
    }

    const maxLimit = Math.min(parseInt(limit) || 50, 100);
    msgs = msgs.slice(-maxLimit);

    res.json({ success: true, messages: msgs });
});

// ─── HEALTH CHECK ────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
    res.json({ status: "ok", name: "PocoyoChat API", version: "1.0.0" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`PocoyoChat API rodando na porta ${PORT}`));
