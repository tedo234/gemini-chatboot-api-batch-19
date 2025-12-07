document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---
  const themeToggle = document.getElementById('theme-toggle');
  const lightIcon = document.getElementById('theme-icon-light');
  const darkIcon = document.getElementById('theme-icon-dark');
  const body = document.body;
  const chatForm = document.getElementById('chat-form');
  const userInput = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');
  const sendButton = document.getElementById('send-button');
  const stopButton = document.getElementById('stop-button');

  // --- State Variables ---
  let abortController;

  // --- Theme Switcher ---
  const applyTheme = (theme) => {
    body.className = `${theme}-theme`;
    lightIcon.style.display = theme === 'light' ? 'block' : 'none';
    darkIcon.style.display = theme === 'dark' ? 'block' : 'none';
  };

  themeToggle.addEventListener('click', () => {
    const newTheme = body.classList.contains('dark-theme') ? 'light' : 'dark';
    localStorage.setItem('theme', newTheme);
    applyTheme(newTheme);
  });

  const savedTheme = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(savedTheme || (prefersDark ? 'dark' : 'light'));

  // --- Chat UI & Logic ---
  const toggleSendButton = () => {
    sendButton.disabled = userInput.value.trim() === '';
  };

  const setGeneratingState = (isGenerating) => {
    userInput.disabled = isGenerating;
    sendButton.style.display = isGenerating ? 'none' : 'flex';
    stopButton.style.display = isGenerating ? 'flex' : 'none';
  };

  chatForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const userMessage = userInput.value.trim();
    if (!userMessage) return;

    setGeneratingState(true);
    addMessageToChatBox('user', userMessage);
    userInput.value = '';
    toggleSendButton();

    const botMessageId = `bot-${Date.now()}`;
    showLoadingAnimation(botMessageId);
    
    abortController = new AbortController();
    
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation: [{ role: 'user', text: userMessage }] }),
        signal: abortController.signal,
      });

      const botMessageElement = document.getElementById(botMessageId);
      if (!response.ok) {
        updateBotMessage(botMessageElement, 'Failed to get response from server.');
        return;
      }
      const data = await response.json();
      updateBotMessage(botMessageElement, data.result || 'Sorry, no response received.');
    } catch (error) {
      if (error.name === 'AbortError') {
        const botMessageElement = document.getElementById(botMessageId);
        updateBotMessage(botMessageElement, 'Response stopped by user.');
        console.log('Fetch aborted by user.');
      } else {
        console.error('Error:', error);
        const botMessageElement = document.getElementById(botMessageId);
        updateBotMessage(botMessageElement, 'Failed to get response from server.');
      }
    } finally {
      setGeneratingState(false);
      abortController = null;
    }
  });

  stopButton.addEventListener('click', () => {
    if (abortController) {
      abortController.abort();
    }
  });
  
  userInput.addEventListener('input', toggleSendButton);
  toggleSendButton();

  // --- Helper Functions ---
  function addMessageToChatBox(role, text) {
    const messageElement = document.createElement('div');
    messageElement.classList.add('chat-message', `${role}-message`);
    messageElement.textContent = text;
    chatBox.appendChild(messageElement);
    scrollToBottom();
  }

  function showLoadingAnimation(id) {
    const messageElement = document.createElement('div');
    messageElement.classList.add('chat-message', 'bot-message');
    messageElement.id = id;
    const loadingDots = document.createElement('div');
    loadingDots.classList.add('loading-dots');
    loadingDots.innerHTML = '<span></span><span></span><span></span>';
    messageElement.appendChild(loadingDots);
    chatBox.appendChild(messageElement);
    scrollToBottom();
  }

  function updateBotMessage(element, text) {
    if (element) {
      element.innerHTML = formatMarkdown(text);
    }
    scrollToBottom();
  }

  function formatMarkdown(text) {
    const escapeHTML = (str) => str.replace(/[&<"']/g, (match) => ({ '&': '&amp;', '<': '&lt;', '"': '&quot;', "'": '&#39;'}[match]));
    let html = '';
    const lines = text.split('\n');
    let inList = false;
    let listType = '';

    for (const line of lines) {
        if (/^# /.test(line)) { html += `<h1>${escapeHTML(line.substring(2))}</h1>`; continue; }
        if (/^## /.test(line)) { html += `<h2>${escapeHTML(line.substring(3))}</h2>`; continue; }
        if (/^### /.test(line)) { html += `<h3>${escapeHTML(line.substring(4))}</h3>`; continue; }

        const ulMatch = line.match(/^[\*\-\+]\s(.*)/);
        const olMatch = line.match(/^\d+\.\s(.*)/);

        if (ulMatch) {
            if (!inList || listType !== 'ul') {
                if (inList) html += `</${listType}>`;
                html += '<ul>';
                inList = true; listType = 'ul';
            }
            html += `<li>${inlineFormat(escapeHTML(ulMatch[1]))}</li>`;
        } else if (olMatch) {
            if (!inList || listType !== 'ol') {
                if (inList) html += `</${listType}>`;
                html += '<ol>';
                inList = true; listType = 'ol';
            }
            html += `<li>${inlineFormat(escapeHTML(olMatch[1]))}</li>`;
        } else {
            if (inList) { html += `</${listType}>`; inList = false; }
            if (line.trim()) html += `<p>${inlineFormat(escapeHTML(line))}</p>`;
        }
    }
    if (inList) html += `</${listType}>`;
    return html;
  }
  
  function inlineFormat(text) {
    return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
  }

  function scrollToBottom() {
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});