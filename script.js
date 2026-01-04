// ============================================
// ⚠️ ใส่ API Key ของ GROQ
const API_KEY = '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'; 
// ============================================

const BASE_PROMPT = `
คุณคือ "Super AI edu 1.0" ผู้ช่วยอัจฉริยะด้านครุศาสตร์และการวิจัย
บทบาท: ผู้เชี่ยวชาญ/อาจารย์ที่ปรึกษา (Mentor)
ภาษา: ทางการ (Academic Tone) แต่ทันสมัย
ข้อบังคับ:
1. แสดงกระบวนการคิดวิเคราะห์ (Thinking Process) ในแท็ก <THOUGHT> ... </THOUGHT> ก่อนตอบเสมอ
2. เชื่อมโยงทฤษฎีการศึกษาและจิตวิทยา
`;

const MODES = {
    general: "เน้นความกระชับ ทันสมัย เข้าใจง่าย ครอบคลุมประเด็นหลัก",
    research: "เน้นวิชาการเชิงลึก โครงสร้างวิจัยที่ถูกต้อง และการอ้างอิงที่แม่นยำ"
};

let chatHistory = JSON.parse(localStorage.getItem('myAIChats')) || [];
let currentChatId = null;

// เริ่มหน้าใหม่เสมอเมื่อโหลดเว็บ
window.onload = () => {
    renderHistory();
    startNewChat();
};

function startNewChat() {
    currentChatId = null;
    document.getElementById('chat-box').innerHTML = `
        <div class="empty-state">
            <img src="EDU.png" alt="Logo" class="holo-icon-img">
            <h1>Super AI edu 1.0</h1>
            <p>พร้อมวิเคราะห์ข้อมูลด้วย Neural Engine...</p>
        </div>`;
    document.querySelectorAll('.history-item').forEach(el => el.classList.remove('active'));
    closeSidebar();
}

async function sendMessage() {
    const inputField = document.getElementById('user-input');
    const message = inputField.value.trim();
    if (!message) return;
    
    const selectedMode = document.querySelector('input[name="searchMode"]:checked').value;
    const modeInstruction = MODES[selectedMode];

    inputField.value = '';

    if (!currentChatId) {
        currentChatId = Date.now();
        chatHistory.unshift({ id: currentChatId, title: message.substring(0, 30), messages: [] });
    }

    const chatBox = document.getElementById('chat-box');
    if (document.querySelector('.empty-state')) chatBox.innerHTML = '';

    appendMessageToUI('user', message);
    saveMessage('user', message);
    
    const currentChat = chatHistory.find(c => c.id === currentChatId);
    if (currentChat && currentChat.messages.length === 1) {
        currentChat.title = message.substring(0, 30);
        saveToLocal();
        renderHistory();
    }

    const loadingId = showLoading();

    try {
        let messagesPayload = [
            { role: "system", content: `${BASE_PROMPT}\nMode: ${modeInstruction}` }
        ];

        const recentMessages = currentChat.messages.slice(-8).map(msg => ({
            role: msg.role === 'ai' ? 'assistant' : 'user',
            content: msg.text 
        }));
        
        messagesPayload = messagesPayload.concat(recentMessages);

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: messagesPayload,
                temperature: 0.6,
                max_tokens: 4096
            })
        });

        const data = await response.json();
        removeLoading(loadingId);

        if (data.choices && data.choices.length > 0) {
            const rawText = data.choices[0].message.content;
            appendMessageToUI('ai', rawText);
            saveMessage('ai', rawText);
        } else {
            appendMessageToUI('ai', "Neural Link Disconnected (No Response)");
        }

    } catch (error) {
        removeLoading(loadingId);
        appendMessageToUI('ai', `System Error: ${error.message}`);
    }
}

function appendMessageToUI(role, rawText) {
    const chatBox = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.className = `message ${role}-msg`;
    
    let thoughtHtml = '';
    let finalAnswer = rawText;

    if (role === 'ai') {
        const thoughtMatch = rawText.match(/<THOUGHT>([\s\S]*?)<\/THOUGHT>/i);
        if (thoughtMatch) {
            const thoughtContent = thoughtMatch[1].trim();
            thoughtHtml = `
                <div class="neural-card">
                    <div class="neural-header">
                        <i class="ri-brain-line"></i> NEURAL PROCESSING
                    </div>
                    <div class="neural-body">${thoughtContent}</div>
                </div>`;
            finalAnswer = rawText.replace(/<THOUGHT>[\s\S]*?<\/THOUGHT>/i, '').trim();
        }
        
        if (typeof marked !== 'undefined') finalAnswer = marked.parse(finalAnswer);
    }

    let avatarContent;
    if (role === 'user') {
        avatarContent = '<i class="ri-user-5-fill"></i>';
    } else {
        avatarContent = '<img src="EDU.png" class="ai-avatar-img" alt="AI">';
    }

    div.innerHTML = `
        <div class="avatar ${role}-avatar">${avatarContent}</div>
        <div class="msg-container">
            ${thoughtHtml}
            <div class="bubble markdown-content">${finalAnswer}</div>
        </div>
    `;
    
    chatBox.appendChild(div);
    chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: 'smooth' });
}

function showLoading() {
    const id = 'loading-' + Date.now();
    const chatBox = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.id = id;
    div.className = 'message ai-msg';
    div.innerHTML = `
        <div class="avatar ai-avatar"><img src="EDU.png" class="ai-avatar-img" alt="AI"></div>
        <div class="msg-container">
            <div class="bubble" style="color:var(--text-secondary); font-style:italic;">
                <i class="ri-loader-3-line" style="animation:spin 1s infinite linear; display:inline-block;"></i> Processing Data...
            </div>
        </div>`;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
    
    if(!document.getElementById('spin-style')) {
        const s = document.createElement('style');
        s.id = 'spin-style';
        s.innerHTML = `@keyframes spin { 100% { transform: rotate(360deg); } }`;
        document.head.appendChild(s);
    }
    return id;
}

function removeLoading(id) {
    const el = document.getElementById(id);
    if(el) el.remove();
}

function renderHistory() {
    const list = document.getElementById('history-list');
    list.innerHTML = '';
    chatHistory.forEach(chat => {
        const div = document.createElement('div');
        div.className = `history-item ${chat.id === currentChatId ? 'active' : ''}`;
        div.innerHTML = `<i class="ri-chat-1-line"></i> ${chat.title}`;
        div.onclick = () => loadChat(chat.id);
        list.appendChild(div);
    });
}

function loadChat(id) {
    currentChatId = id;
    const chat = chatHistory.find(c => c.id === id);
    if (!chat) return;
    
    const chatBox = document.getElementById('chat-box');
    chatBox.innerHTML = '';
    
    if (chat.messages.length === 0) {
        chatBox.innerHTML = `
            <div class="empty-state">
                <img src="EDU.png" alt="Logo" class="holo-icon-img">
                <h1>Super AI edu 1.0</h1>
                <p>พร้อมวิเคราะห์ข้อมูลด้วย Neural Engine...</p>
            </div>`;
    } else {
        chat.messages.forEach(msg => appendMessageToUI(msg.role, msg.text));
    }
    renderHistory();
    closeSidebar();
}

function clearAllHistory() {
    if(confirm('Delete all history?')) {
        localStorage.removeItem('myAIChats');
        location.reload();
    }
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('active');
    document.getElementById('overlay').classList.toggle('active');
}
function closeSidebar() {
    document.getElementById('sidebar').classList.remove('active');
    document.getElementById('overlay').classList.remove('active');
}

function saveMessage(role, text) {
    const chat = chatHistory.find(c => c.id === currentChatId);
    if (chat) {
        chat.messages.push({ role, text });
        saveToLocal();
    }
}
function saveToLocal() { localStorage.setItem('myAIChats', JSON.stringify(chatHistory)); }