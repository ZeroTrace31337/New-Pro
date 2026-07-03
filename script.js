/**
 * NovaAI — Application Logic
 * ---------------------------------------------------------------------------
 * Sections:
 *   1. State & persistence (localStorage)
 *   2. DOM references
 *   3. Rendering (history list, messages, welcome screen)
 *   4. Conversation actions (new / select / delete / rename / clear all)
 *   5. Sending a message + getting an AI reply (real backend or mock)
 *   6. Typing / streaming text animation
 *   7. Theme toggle
 *   8. Mobile sidebar toggle
 *   9. Input UX (auto-resize, enter-to-send, suggestion cards)
 *   10. Init
 * ========================================================================== */

(function () {
  "use strict";

  /* ---------- 1. State & persistence ---------- */

  const STORAGE_KEY = "novaai_conversations";
  const THEME_KEY = "novaai_theme";

  /** @type {{id:string,title:string,messages:{role:'user'|'assistant',content:string,time:number}[],createdAt:number}[]} */
  let conversations = loadConversations();
  let activeId = conversations[0]?.id || null;
  let isGenerating = false;

  function loadConversations() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.warn("NovaAI: could not read saved conversations", err);
      return [];
    }
  }

  function saveConversations() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch (err) {
      console.warn("NovaAI: could not save conversations", err);
    }
  }

  function getActiveConversation() {
    return conversations.find((c) => c.id === activeId) || null;
  }

  /* ---------- 2. DOM references ---------- */

  const el = {
    app: document.getElementById("app"),
    sidebar: document.getElementById("sidebar"),
    sidebarOverlay: document.getElementById("sidebarOverlay"),
    menuBtn: document.getElementById("menuBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    newChatBtn: document.getElementById("newChatBtn"),
    historyList: document.getElementById("historyList"),
    historyEmpty: document.getElementById("historyEmpty"),
    historySearch: document.getElementById("historySearch"),
    clearAllBtn: document.getElementById("clearAllBtn"),
    themeToggle: document.getElementById("themeToggle"),
    themeIcon: document.getElementById("themeIcon"),
    themeLabel: document.getElementById("themeLabel"),
    chatTitle: document.getElementById("chatTitle"),
    chatWindow: document.getElementById("chatWindow"),
    welcomeScreen: document.getElementById("welcomeScreen"),
    suggestions: document.getElementById("suggestions"),
    messages: document.getElementById("messages"),
    composerForm: document.getElementById("composerForm"),
    userInput: document.getElementById("userInput"),
    sendBtn: document.getElementById("sendBtn"),
  };

  /* ---------- 3. Rendering ---------- */

  function renderHistory(filter = "") {
    el.historyList.innerHTML = "";
    const list = [...conversations]
      .filter((c) => c.title.toLowerCase().includes(filter.toLowerCase()))
      .sort((a, b) => b.createdAt - a.createdAt);

    el.historyEmpty.style.display = list.length ? "none" : "block";

    list.forEach((conv) => {
      const li = document.createElement("li");
      li.className = "history-item" + (conv.id === activeId ? " active" : "");
      li.dataset.id = conv.id;

      const titleSpan = document.createElement("span");
      titleSpan.className = "title";
      titleSpan.textContent = conv.title || "New chat";

      const deleteBtn = document.createElement("button");
      deleteBtn.className = "delete-chat";
      deleteBtn.setAttribute("aria-label", "Delete conversation");
      deleteBtn.innerHTML =
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      deleteBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteConversation(conv.id);
      });

      li.appendChild(titleSpan);
      li.appendChild(deleteBtn);
      li.addEventListener("click", () => selectConversation(conv.id));
      el.historyList.appendChild(li);
    });
  }

  function renderMessages() {
    const conv = getActiveConversation();
    el.messages.innerHTML = "";

    if (!conv || conv.messages.length === 0) {
      el.welcomeScreen.style.display = "flex";
      el.welcomeScreen.style.flexDirection = "column";
      el.chatTitle.textContent = "New chat";
      return;
    }

    el.welcomeScreen.style.display = "none";
    el.chatTitle.textContent = conv.title;

    conv.messages.forEach((msg) => {
      el.messages.appendChild(buildMessageEl(msg.role, msg.content, msg.time));
    });

    scrollToBottom();
  }

  function buildMessageEl(role, content, time) {
    const wrap = document.createElement("div");
    wrap.className = `message ${role}`;

    const avatar = document.createElement("div");
    avatar.className = `msg-avatar ${role}`;
    if (role === "user") avatar.textContent = "You";

    const body = document.createElement("div");
    body.className = "msg-body";

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.innerHTML = formatContent(content);

    const timeEl = document.createElement("span");
    timeEl.className = "msg-time";
    timeEl.textContent = formatTime(time);

    body.appendChild(bubble);
    body.appendChild(timeEl);
    wrap.appendChild(avatar);
    wrap.appendChild(body);
    return wrap;
  }

  /** Minimal, safe formatting: escape HTML, then render ```code blocks``` and `inline code`. */
  function formatContent(raw) {
    const escaped = raw
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    return escaped
      .replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`)
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function scrollToBottom() {
    el.chatWindow.scrollTop = el.chatWindow.scrollHeight;
  }

  /* ---------- 4. Conversation actions ---------- */

  function createNewChat() {
    const conv = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      title: "New chat",
      messages: [],
      createdAt: Date.now(),
    };
    conversations.unshift(conv);
    activeId = conv.id;
    saveConversations();
    renderHistory(el.historySearch.value);
    renderMessages();
    closeSidebarOnMobile();
    el.userInput.focus();
  }

  function selectConversation(id) {
    activeId = id;
    renderHistory(el.historySearch.value);
    renderMessages();
    closeSidebarOnMobile();
  }

  function deleteConversation(id) {
    conversations = conversations.filter((c) => c.id !== id);
    if (activeId === id) {
      activeId = conversations[0]?.id || null;
    }
    saveConversations();
    renderHistory(el.historySearch.value);
    renderMessages();
  }

  function clearAllChats() {
    if (!conversations.length) return;
    const confirmed = confirm("Delete all conversations? This can't be undone.");
    if (!confirmed) return;
    conversations = [];
    activeId = null;
    saveConversations();
    renderHistory();
    renderMessages();
  }

  /** Derive a short chat title from the first user message. */
  function titleFromMessage(text) {
    const clean = text.trim().replace(/\s+/g, " ");
    return clean.length > 42 ? clean.slice(0, 42) + "…" : clean || "New chat";
  }

  /* ---------- 5. Sending a message + AI reply ---------- */

  async function handleSend(promptOverride) {
    const text = (promptOverride ?? el.userInput.value).trim();
    if (!text || isGenerating) return;

    // Ensure there is an active conversation to append to
    if (!getActiveConversation()) createNewChat();
    const conv = getActiveConversation();

    // Push the user's message
    conv.messages.push({ role: "user", content: text, time: Date.now() });
    if (conv.messages.length === 1) conv.title = titleFromMessage(text);
    saveConversations();

    el.userInput.value = "";
    autoResizeInput();
    updateSendButtonState();
    renderHistory(el.historySearch.value);
    renderMessages();

    // Show a typing indicator bubble while we wait for the reply
    isGenerating = true;
    updateSendButtonState();
    const typingEl = showTypingIndicator();

    try {
      const replyText = await getAIResponse(conv.messages);
      typingEl.remove();
      await streamAssistantReply(conv, replyText);
    } catch (err) {
      typingEl.remove();
      await streamAssistantReply(
        conv,
        "Sorry, something went wrong reaching the AI backend. Please try again."
      );
      console.error("NovaAI: AI response error", err);
    } finally {
      isGenerating = false;
      updateSendButtonState();
    }
  }

  function showTypingIndicator() {
    const wrap = document.createElement("div");
    wrap.className = "message assistant";
    wrap.innerHTML = `
      <div class="msg-avatar assistant"></div>
      <div class="msg-body">
        <div class="typing-indicator"><span></span><span></span><span></span></div>
      </div>`;
    el.messages.appendChild(wrap);
    scrollToBottom();
    return wrap;
  }

  /**
   * Calls the configured backend endpoint. Falls back to a local mock
   * responder if the backend is unreachable or FORCE_MOCK is set — this
   * keeps the UI fully functional even without a deployed AI backend.
   */
  async function getAIResponse(messageHistory) {
    if (NOVA_CONFIG.FORCE_MOCK) {
      return mockAIResponse(messageHistory);
    }

    try {
      const res = await fetch(NOVA_CONFIG.API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: NOVA_CONFIG.MODEL,
          messages: messageHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) throw new Error(`Backend responded with ${res.status}`);
      const data = await res.json();
      return data.reply || "I didn't get a valid response from the backend.";
    } catch (err) {
      console.warn("NovaAI: backend unreachable, falling back to mock response.", err);
      return mockAIResponse(messageHistory);
    }
  }

  /** Simple canned responder so the demo works with zero backend setup. */
  async function mockAIResponse(messageHistory) {
    await wait(500 + Math.random() * 600);
    const lastUserMsg = [...messageHistory].reverse().find((m) => m.role === "user")?.content || "";

    const openers = [
      `Here's a thought on "${lastUserMsg.slice(0, 60)}${lastUserMsg.length > 60 ? "…" : ""}":`,
      "Great question — here's how I'd approach it:",
      "Happy to help with that. Here's a starting point:",
    ];
    const opener = openers[Math.floor(Math.random() * openers.length)];

    return (
      `${opener}\n\n` +
      `This is a demo reply from NovaAI's built-in mock responder — no live model is connected yet. ` +
      `Wire up a real AI provider by editing \`netlify/functions/chat.js\` with your API key, then set ` +
      `\`FORCE_MOCK: false\` in \`js/config.js\`.\n\n` +
      `In the meantime, try the sidebar's "New chat" button, switch between light and dark mode, or ` +
      `resize the window to see the responsive layout in action.`
    );
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /* ---------- 6. Typing / streaming animation ---------- */

  async function streamAssistantReply(conv, fullText) {
    const wrap = document.createElement("div");
    wrap.className = "message assistant";
    wrap.innerHTML = `
      <div class="msg-avatar assistant"></div>
      <div class="msg-body">
        <div class="msg-bubble"><span class="stream-text"></span><span class="stream-cursor"></span></div>
        <span class="msg-time"></span>
      </div>`;
    el.messages.appendChild(wrap);
    scrollToBottom();

    const target = wrap.querySelector(".stream-text");
    const cursor = wrap.querySelector(".stream-cursor");
    const formatted = formatContent(fullText);

    // Reveal the formatted HTML progressively by growing a substring of the
    // raw text and re-formatting it — keeps code blocks/inline code intact.
    for (let i = 1; i <= fullText.length; i++) {
      target.innerHTML = formatContent(fullText.slice(0, i));
      if (i % 4 === 0) scrollToBottom();
      await wait(NOVA_CONFIG.TYPE_SPEED_MS);
    }
    target.innerHTML = formatted;
    cursor.remove();

    const timeEl = wrap.querySelector(".msg-time");
    const now = Date.now();
    timeEl.textContent = formatTime(now);

    conv.messages.push({ role: "assistant", content: fullText, time: now });
    saveConversations();
    renderHistory(el.historySearch.value);
    scrollToBottom();
  }

  /* ---------- 7. Theme toggle ---------- */

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    el.themeIcon.textContent = theme === "dark" ? "🌙" : "☀️";
    el.themeLabel.textContent = theme === "dark" ? "Dark mode" : "Light mode";
    localStorage.setItem(THEME_KEY, theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
    applyTheme(saved || (prefersLight ? "light" : "dark"));
  }

  /* ---------- 8. Mobile sidebar toggle ---------- */

  function openSidebar() {
    el.app.setAttribute("data-sidebar-open", "true");
  }
  function closeSidebar() {
    el.app.setAttribute("data-sidebar-open", "false");
  }
  function closeSidebarOnMobile() {
    if (window.innerWidth <= 720) closeSidebar();
  }

  /* ---------- 9. Input UX ---------- */

  function autoResizeInput() {
    el.userInput.style.height = "auto";
    el.userInput.style.height = Math.min(el.userInput.scrollHeight, 200) + "px";
  }

  function updateSendButtonState() {
    el.sendBtn.disabled = isGenerating || el.userInput.value.trim().length === 0;
  }

  /* ---------- 10. Init ---------- */

  function bindEvents() {
    el.newChatBtn.addEventListener("click", createNewChat);
    el.clearAllBtn.addEventListener("click", clearAllChats);
    el.themeToggle.addEventListener("click", toggleTheme);
    el.menuBtn.addEventListener("click", openSidebar);
    el.closeSidebarBtn.addEventListener("click", closeSidebar);
    el.sidebarOverlay.addEventListener("click", closeSidebar);

    el.historySearch.addEventListener("input", () => renderHistory(el.historySearch.value));

    el.composerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleSend();
    });

    el.userInput.addEventListener("input", () => {
      autoResizeInput();
      updateSendButtonState();
    });

    // Enter sends, Shift+Enter inserts a newline
    el.userInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });

    el.suggestions.addEventListener("click", (e) => {
      const card = e.target.closest(".suggestion-card");
      if (card) handleSend(card.dataset.prompt);
    });
  }

  function init() {
    initTheme();
    bindEvents();
    renderHistory();
    renderMessages();
    updateSendButtonState();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
