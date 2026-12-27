// ==========================================
// 7. GEMINI-STYLE AI CHAT ENGINE
// ==========================================
let aiBtn;
let pressTimer; let isDragging = false; let wasDragging = false; let startX, startY, initialX, initialY;

function initAIButton() {
    aiBtn = document.getElementById('ai-floating-btn');
    if (aiBtn) {
        aiBtn.addEventListener('mousedown', startPress);
        aiBtn.addEventListener('touchstart', startPress, {passive: true});
        aiBtn.onclick = function(e) {
            if (wasDragging) {
                e.preventDefault();
                e.stopPropagation();
                wasDragging = false;
                return false;
            }
            openAIModal();
        };
    }
    document.addEventListener('mouseup', endPress);
    document.addEventListener('touchend', endPress);
    document.addEventListener('mousemove', drag);
    document.addEventListener('touchmove', drag, {passive: false});
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAIButton);
} else {
    initAIButton();
}

function startPress(e) {
    if (!aiBtn) return;
    if(e.type === 'touchstart') {
        initialX = e.touches[0].clientX - aiBtn.getBoundingClientRect().left;
        initialY = e.touches[0].clientY - aiBtn.getBoundingClientRect().top;
    } else {
        initialX = e.clientX - aiBtn.getBoundingClientRect().left;
        initialY = e.clientY - aiBtn.getBoundingClientRect().top;
    }
    isDragging = false;
    wasDragging = false;
    pressTimer = setTimeout(() => {
        isDragging = true;
        aiBtn.classList.add('draggable');
    }, 200);
}

function drag(e) {
    if (!isDragging || !aiBtn) return;
    e.preventDefault();
    wasDragging = true;
    let currentX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    let currentY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
    
    let newLeft = currentX - initialX;
    let newTop = currentY - initialY;
    if (newLeft < 0) newLeft = 0;
    if (newTop < 0) newTop = 0;
    if (newLeft > window.innerWidth - aiBtn.offsetWidth) newLeft = window.innerWidth - aiBtn.offsetWidth;
    if (newTop > window.innerHeight - aiBtn.offsetHeight) newTop = window.innerHeight - aiBtn.offsetHeight;
    
    aiBtn.style.left = newLeft + 'px';
    aiBtn.style.top = newTop + 'px';
    aiBtn.style.right = 'auto';
    aiBtn.style.bottom = 'auto';
}

function endPress() {
    clearTimeout(pressTimer);
    if (isDragging && aiBtn) {
        isDragging = false;
        aiBtn.classList.remove('draggable');
    }
}

let cropper = null; let aiChatHistory = []; let lastExtractedQuestion = null;
let pendingBase64Image = null; 

function autoExpandTextarea(field) {
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = Math.min(field.scrollHeight, 200) + 'px';
    if (field.scrollHeight > 200) {
        field.style.overflowY = 'auto';
    } else {
        field.style.overflowY = 'hidden';
    }
}

function toggleAttachMenu() {
    const menu = document.getElementById('ai-attach-menu');
    const fuzzyBox = document.getElementById('ai-fuzzy-box')
    if (!menu) return;
    const isOpening = window.getComputedStyle(menu).display === 'none';
    if (isOpening) {
        if (window.McqsPerf) window.McqsPerf.ensureCropper();
        if (fuzzyBox) fuzzyBox.style.display = 'none';
        menu.style.zIndex = '60';
        menu.style.bottom = 'calc(100% + 12px)';
        menu.style.display = 'block';
    } else {
        menu.style.display = 'none';
    }
}

if (!window._aiAttachOutsideClickBound) {
    window._aiAttachOutsideClickBound = true;
    document.addEventListener('click', function(e) {
        const menu = document.getElementById('ai-attach-menu');
        if (!menu || menu.style.display === 'none') return;
        if (!menu.contains(e.target) && !e.target.closest('button[onclick*="toggleAttachMenu"]')) {
            menu.style.display = 'none';
        }
    });
}

function handleAIPaste(e) {
    const items = (e.clipboardData || window.clipboardData).items;
    for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
            const file = items[i].getAsFile();
            if (!file) continue;
            e.preventDefault(); 
            
            const reader = new FileReader();
            reader.onload = async function(event) {
                document.getElementById('ai-idle-view').style.display = 'none';
                Array.from(document.getElementById('gemini-chat-history').children).forEach(child => {
                    if (child.id !== 'ai-idle-view' && child.id !== 'ai-cropper-view') {
                        child.style.display = 'none';
                    }
                });
                document.getElementById('ai-cropper-view').style.display = 'flex';
                
                const imgNode = document.getElementById('aiCropperImage'); 
                imgNode.src = event.target.result;
                if (cropper) { cropper.destroy(); cropper = null; }
                if (typeof Cropper === 'undefined' && window.McqsPerf) {
                    await window.McqsPerf.ensureCropper();
                }
                if (typeof Cropper !== 'undefined') {
                    cropper = new Cropper(imgNode, { viewMode: 1, autoCropArea: 0.85, background: false });
                }
            };
            reader.readAsDataURL(file);
            break; 
        }
    }
}

function openAIModal() {
    if (window.McqsPerf) window.McqsPerf.ensureMarked();
    document.body.classList.add('hide-bottom-bar');
    document.getElementById('aiModal').style.display = 'flex'; 
    document.getElementById('ai-idle-view').style.display = 'flex';
    document.getElementById('ai-cropper-view').style.display = 'none';
    
    const historyContainer = document.getElementById('gemini-chat-history');
    const children = Array.from(historyContainer.children);
    children.forEach(child => {
        if (child.id !== 'ai-idle-view' && child.id !== 'ai-cropper-view') {
            historyContainer.removeChild(child);
        }
    });

    const input = document.getElementById('aiTextInput');
    if (input) {
        input.value = '';
        autoExpandTextarea(input);
    }
    document.getElementById('ai-fuzzy-box').style.display = 'none'; 
    document.getElementById('ai-attach-menu').style.display = 'none';
    clearPendingImage();
    
    aiChatHistory = []; 
    lastExtractedQuestion = null;
}

function closeAIModal() {
    document.getElementById('aiModal').style.display = 'none';
    const routeType = window.McqsRouter
        ? window.McqsRouter.getRoute().type
        : window.location.hash.replace(/^#\/?/, '');
    const inActiveQuizUi = document.body.classList.contains('mcqs-quiz-screen-active');
    if (!inActiveQuizUi && routeType !== 'quiz' && routeType !== 'cbt' && routeType !== 'custom-setup' && routeType !== 'admin' && routeType !== 'admin-panel') {
        document.body.classList.remove('hide-bottom-bar');
    }
    if (cropper) { cropper.destroy(); cropper = null; }
}

function handleAIFuzzySuggestions() {
    const raw = document.getElementById('aiTextInput').value.trim().toLowerCase(); 
    const box = document.getElementById('ai-fuzzy-box');
    if(raw.length < 3) { box.style.display = 'none'; return; }
    const tokens = raw.split(/\s+/).filter(w => w.length > 2); let matches = [];
    function scanTree(obj, path=[]) {
        for(let k in obj) { 
            if (k === "Daily Quiz Challenge") continue;
            let full = [...path, k]; let kLower = k.toLowerCase(); 
            let hit = tokens.some(t => kLower.includes(t));
            if(hit) matches.push({ type: 'Topic', title: full.join(' > '), text: k });
            if(typeof obj[k] === 'object' && !Array.isArray(obj[k])) scanTree(obj[k], full);
        }
    }
    scanTree(appData);
    if(matches.length === 0) { 
        box.innerHTML = `<div class="ai-fuzzy-item" style="color:var(--text-muted); padding: 12px 16px; font-size: 13px;">No direct syllabus match found — AI will solve autonomously using NCERT references 🌐</div>`; 
    } else { 
        box.innerHTML = matches.slice(0, 5).map(m => `<div class="ai-fuzzy-item" onclick="insertAISuggestion('${m.text.replace(/'/g, "\\'")}')" style="padding: 12px 16px; border-bottom: 1px solid #2b2b36; cursor: pointer; display: flex; justify-content: space-between; color: #fff; font-size: 13px;"><span>📚 <b>${m.type}:</b>${m.title}</span><span style="color:var(--primary-yellow);">Use Topic &rarr;</span></div>`).join(''); 
    }
    box.style.display = 'block';
}

function insertAISuggestion(text) { 
    const input = document.getElementById('aiTextInput');
    input.value = text + ": "; 
    autoExpandTextarea(input);
    document.getElementById('ai-fuzzy-box').style.display = 'none'; 
    input.focus(); 
}

function handleAIImageUpload(e) {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = async function(event) {
        document.getElementById('ai-idle-view').style.display = 'none';
        
        Array.from(document.getElementById('gemini-chat-history').children).forEach(child => {
            if (child.id !== 'ai-idle-view' && child.id !== 'ai-cropper-view') {
                child.style.display = 'none';
            }
        });
        document.getElementById('ai-cropper-view').style.display = 'flex';
        
        const imgNode = document.getElementById('aiCropperImage'); 
        imgNode.src = event.target.result;
        if (cropper) { cropper.destroy(); cropper = null; }
        if (typeof Cropper === 'undefined' && window.McqsPerf) {
            await window.McqsPerf.ensureCropper();
        }
        if (typeof Cropper !== 'undefined') {
            cropper = new Cropper(imgNode, { viewMode: 1, autoCropArea: 0.85, background: false });
        }
    };
    reader.readAsDataURL(file);
}

function cancelCropper() { 
    if(cropper) { cropper.destroy(); cropper = null; } 
    document.getElementById('ai-cropper-view').style.display = 'none'; 
    
    Array.from(document.getElementById('gemini-chat-history').children).forEach(child => {
        if (child.id !== 'ai-idle-view' && child.id !== 'ai-cropper-view') {
            child.style.display = '';
        }
    });
    if (aiChatHistory.length === 0) document.getElementById('ai-idle-view').style.display = 'flex';
    
    document.getElementById('aiImageInput').value = ""; 
    document.getElementById('aiCameraInput').value = ""; 
}

function confirmCropAndSolve() {
    if(!cropper) return; 
    const canvas = cropper.getCroppedCanvas(); 
    pendingBase64Image = canvas.toDataURL('image/jpeg').split(',')[1]; 
    
    cancelCropper(); 
    
    document.getElementById('ai-input-image-preview').src = "data:image/jpeg;base64," + pendingBase64Image;
    document.getElementById('ai-image-preview-container').style.display = 'block';
    document.getElementById('aiTextInput').focus();
}

function clearPendingImage() {
    pendingBase64Image = null;
    const prevContainer = document.getElementById('ai-image-preview-container');
    if (prevContainer) prevContainer.style.display = 'none';
}

function editUserMessage(btn) {
    const rawText = btn.getAttribute('data-text');
    const inputEl = document.getElementById('aiTextInput');
    inputEl.value = rawText;
    autoExpandTextarea(inputEl);
    inputEl.focus();
}

function appendChatBubble(role, htmlContent, rawText = "") {
    const historyContainer = document.getElementById('gemini-chat-history');
    
    if (role === 'user') {
        const wrapper = document.createElement('div');
        wrapper.style.cssText = `align-self: flex-end; max-width: 85%; display: flex; align-items: flex-end; gap: 8px; margin-bottom: 5px;`;
        
        const editBtn = document.createElement('button');
        editBtn.innerHTML = '✏';
        editBtn.title = 'Edit';
        editBtn.setAttribute('data-text', rawText.replace(/"/g, '&quot;'));
        editBtn.style.cssText = `background: rgba(255,255,255,0.08); border: none; color: white; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; opacity: 0; transition: 0.2s; font-size: 12px;`;
        wrapper.onmouseover = () => editBtn.style.opacity = '1';
        wrapper.onmouseout = () => editBtn.style.opacity = '0';
        editBtn.onclick = () => editUserMessage(editBtn);

        const bubble = document.createElement('div');
        bubble.className = 'ai-chat-bubble';
        bubble.style.cssText = `background: #1c1c28; color: white; padding: 12px 16px; border-radius: 18px 18px 0 18px; font-size: 14px; border: 1px solid rgba(255,255,255,0.1);`;
        bubble.innerHTML = htmlContent;

        wrapper.appendChild(editBtn);
        wrapper.appendChild(bubble);
        historyContainer.appendChild(wrapper);
        
    } else if (role === 'loading') {
        const bubble = document.createElement('div');
        bubble.className = 'ai-chat-bubble';
        bubble.id = 'ai-typing-indicator';
        bubble.style.cssText = `background: transparent; color: var(--primary-yellow); padding: 8px 0; max-width: 85%; align-self: flex-start; font-size: 14px; display: flex; align-items: center; gap: 8px;`;
        bubble.innerHTML = `<span style="font-size: 18px; animation: pulse 1s infinite;">🤖</span> <i id="loading-text-msg">${htmlContent}</i>`;
        historyContainer.appendChild(bubble);
        
    } else {
        const bubble = document.createElement('div');
        bubble.className = 'ai-chat-bubble';
        bubble.style.cssText = `background: transparent; color: #e3e3e3; padding: 0; max-width: 100%; align-self: flex-start; font-size: 14px; line-height: 1.6; margin-bottom: 12px;`;
        bubble.innerHTML = htmlContent;
        historyContainer.appendChild(bubble);
        
        if (typeof renderMathInElement === 'function') {
            renderMathInElement(bubble, { 
                delimiters: [ {left: '$$', right: '$$', display: true}, {left: '$', right: '$', display: false}, {left: '\\(', right: '\\)', display: false}, {left: '\\[', right: '\\]', display: true} ], 
                throwOnError: false, 
                errorColor: "#fdb813" 
            });
        }
    }
    
    historyContainer.scrollTop = historyContainer.scrollHeight;
}

async function handleAISend() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || currentUser || window.currentUser;
    if (!activeUser) {
        showNotification("🔒 Please sign in with Google to use the AI Tutor.");
        if (typeof showAuthModal === 'function') showAuthModal();
        return;
    }

    const inputEl = document.getElementById('aiTextInput');
    let text = inputEl.value.trim();

    if (!text && !pendingBase64Image) return;
    if (!text && pendingBase64Image) text = "Please solve the question in this image.";

    inputEl.value = '';
    autoExpandTextarea(inputEl);
    document.getElementById('ai-fuzzy-box').style.display = 'none';
    document.getElementById('ai-idle-view').style.display = 'none';

    const safeUserTextHtml = window.escapeHtml ? window.escapeHtml(text).replace(/\n/g, '<br>') : text;
    let displayHtml = safeUserTextHtml;
    if (pendingBase64Image) {
        displayHtml = `<img src="data:image/jpeg;base64,${pendingBase64Image}" style="max-height:120px; border-radius:8px; margin-bottom:10px; display:block; border:1px solid #444;">` + safeUserTextHtml;
    }

    appendChatBubble('user', displayHtml, text);

    let isVision = !!pendingBase64Image;
    let currentImg = pendingBase64Image;
    clearPendingImage();

    if (aiChatHistory.length === 0 || isVision) {
        if (!isVision) {
            try {
                const cacheSnap = await db.collection("ai_doubt_diary")
                    .where("userId", "==", activeUser.uid)
                    .where("questionText", "==", text)
                    .limit(1)
                    .get();
                if (!cacheSnap.empty) {
                    const cachedData = cacheSnap.docs[0].data();
                    const syntheticPayload = { extractedQuestion: cachedData.questionText, subject: cachedData.subject, solution: cachedData.solution, searchKeywords: [] };
                    renderAISolution(syntheticPayload, true);
                    return;
                }
            } catch (e) {}
        }

        let payload = isVision ? { mode: 'solve', text: text, image: currentImg, mimeType: 'image/jpeg' } : { mode: 'solve', text: text };
        await callAIWorker(payload, 3, text);
    } else {
        aiChatHistory.push({ role: 'user', text: text });
        await callAIWorker({ mode: 'chat', text: text, conversationHistory: aiChatHistory.slice(0, -1) }, 3, text);
    }
}

async function callAIWorker(payload, retries = 3, originalUserText = "") {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || null;
    if (!activeUser) {
        showNotification("🔒 Session expired. Please sign in again.");
        if (typeof showAuthModal === 'function') showAuthModal();
        return;
    }

    appendChatBubble('loading', 'Analyzing your query...');

    const fetchToken = async (force = false) => {
        if (typeof window.getFreshFirebaseIdToken === 'function') {
            return window.getFreshFirebaseIdToken(force);
        }
        return activeUser.getIdToken(force);
    };

    let idToken = '';
    try {
        idToken = await fetchToken(false);
    } catch (tokenErr) {
        const indicator = document.getElementById('ai-typing-indicator');
        if (indicator) indicator.remove();
        showNotification("❌ Auth token error. Please refresh and sign in again.");
        return;
    }

    let didForceRefreshToken = false;

    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            if (attempt > 1) {
                const indicatorText = document.getElementById('loading-text-msg');
                if (indicatorText) indicatorText.innerHTML = `<span style="color:var(--wrong-red);">High demand, retrying... (${attempt}/${retries})</span>`;
            }

            const res = await fetch(AI_WORKER_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + idToken
                },
                body: JSON.stringify(payload)
            });

            // Auto-recover once on expired/stale token after long idle tab
            if (res.status === 401 && !didForceRefreshToken) {
                didForceRefreshToken = true;
                try {
                    idToken = await fetchToken(true);
                    if (idToken) {
                        attempt--;
                        continue;
                    }
                } catch (refreshErr) {}
            }

            if (res.status === 401) {
                throw new Error("Unauthorized: Please sign in with Google to use AI Tutor.");
            }
            if (res.status === 429) {
                throw new Error("Daily AI Tutor limit reached. Please try again tomorrow!");
            }

            const data = await res.json();
            if (!res.ok || data.error) throw new Error(data.error || `Request failed (${res.status})`);

            if (payload.mode === 'solve') {
                renderAISolution(data, false);
            } else {
                const indicator = document.getElementById('ai-typing-indicator');
                if (indicator) indicator.remove();

                aiChatHistory.push({ role: 'model', text: data.reply });

                let bubbleId = 'msg_' + Date.now();
                window.chatDoubts = window.chatDoubts || {};
                window.chatDoubts[bubbleId] = { q: originalUserText, a: data.reply };

                if (window.McqsPerf) await window.McqsPerf.ensureMarked();
                let parsedHTML = formatTextWithMath(data.reply);
                let saveBtnHTML = `<div style="margin-top:12px;"><button onclick="saveChatDoubt('${bubbleId}', this)" style="background:rgba(253, 184, 19, 0.1); color:var(--primary-yellow); padding: 7px 14px; border: 1px solid rgba(253,184,19,0.4); border-radius:20px; cursor:pointer; font-size:12px;">📔 Save Explanation to Diary</button></div>`;

                appendChatBubble('model', parsedHTML + saveBtnHTML);
            }
            return;
        } catch (e) {
            let errorMsg = (e.message || "").toLowerCase();
            let isHighDemand = errorMsg.includes("high demand") || errorMsg.includes("overloaded") || errorMsg.includes("503");

            if (isHighDemand && attempt < retries) {
                await new Promise(resolve => setTimeout(resolve, 2500));
            } else {
                const indicator = document.getElementById('ai-typing-indicator');
                if (indicator) indicator.remove();
                showNotification("❌ AI Error: " + e.message);
                appendChatBubble('model', `<div style="background: rgba(244, 67, 54, 0.1); border-left: 4px solid var(--wrong-red); padding: 10px; border-radius: 4px;"><span style="color:var(--wrong-red); font-size: 13px;">❌ AI Error: ${window.escapeHtml(e.message)}</span></div>`);
                return;
            }
        }
    }
}
async function renderAISolution(data, isCached = false) {
    const typingIndicator = document.getElementById('ai-typing-indicator');
    if (typingIndicator) typingIndicator.remove();
    
    lastExtractedQuestion = data; 
    aiChatHistory = [{ role: 'user', text: "Solve this: " + data.extractedQuestion }];
    
    let html = ``;
    
    if (isCached) {
        html += `<div style="border: 1px solid rgba(253, 184, 19, 0.3); background: rgba(253, 184, 19, 0.1); padding: 8px 12px; border-radius: 8px; margin-bottom: 12px; display: inline-block;"><div><b style="color:var(--primary-yellow); font-size:12px;">⚡ Instant Cache Match!</b></div></div><br>`;
    } else {
        const isFound = await checkDatabaseForQuestion(data.searchKeywords);
        if (isFound) { 
            html += `<div style="border: 1px solid rgba(76, 175, 80, 0.3); background: rgba(76, 175, 80, 0.1); padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; display: inline-block;"><div><b style="color:var(--correct-green); font-size:13px;">✅ Verified Match in MCQsPrep!</b><br><span style="font-size:12px; color:var(--text-light);">${isFound.path}</span></div><button onclick="closeAIModal(); jumpToSection(${JSON.stringify(isFound.path.split(' > ')).replace(/"/g, "'")}); window.location.hash='#/quiz';" style="margin-top:8px; background:var(--correct-green); border:none; padding:6px 12px; color:white; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px;">Go Practice 🚀</button></div><br>`; 
        } else { 
            html += `<div style="border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.04); padding: 8px 12px; border-radius: 8px; margin-bottom: 12px; font-size: 12px; color: #ccc; display: inline-block;">🌐 Solved autonomously using verified NCERT syllabus standards.</div><br>`; 
        }
    }
    
    let solutionMarkdown = `**Extracted Question:** ${data.extractedQuestion}\n\n**Core Concept:** ${data.solution.keyConcept}\n\n**Step-by-Step Explanation:**\n${data.solution.stepByStep}\n\n**Final Conclusion & Answer:** ${data.solution.finalAnswer}`;
    aiChatHistory.push({ role: 'model', text: solutionMarkdown }); 
    
    if (window.McqsPerf) await window.McqsPerf.ensureMarked();
    let parsedHTML = formatTextWithMath(solutionMarkdown);
    html += `<div style="margin-bottom: 12px;">${parsedHTML}</div>`;
    html += `<button onclick="saveToDoubtDiary()" style="background:rgba(253, 184, 19, 0.1); color:var(--primary-yellow); padding: 7px 14px; border: 1px solid rgba(253,184,19,0.4); border-radius:20px; cursor:pointer; font-size:12px;">📔 Save Explanation to Doubt Diary</button>`;

    appendChatBubble('model', html);
}

async function saveChatDoubt(bubbleId, btnEl) {
    if (!currentUser) { showAuthModal(); return; }
    let data = window.chatDoubts[bubbleId];
    if (!data) return;
    
    btnEl.innerText = "Saving..."; 
    btnEl.disabled = true;
    
    try {
        await db.collection("ai_doubt_diary").add({
            userId: currentUser.uid,
            questionText: data.q,
            subject: lastExtractedQuestion ? lastExtractedQuestion.subject : "Follow-up Doubt",
            solution: {
                keyConcept: "AI Chat Conversation",
                stepByStep: data.a,
                finalAnswer: "Review details above."
            },
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        btnEl.innerHTML = "✅ Saved to Diary";
        btnEl.style.background = "var(--correct-green)";
        btnEl.style.color = "white";
        btnEl.style.borderColor = "var(--correct-green)";
        showNotification("📔 Follow-up saved to your Doubt Diary!");
    } catch(e) {
        btnEl.innerText = "❌ Failed to Save";
        showNotification("❌ Error: " + e.message);
    }
}

async function checkDatabaseForQuestion(keywords) {
    if(!keywords || keywords.length === 0) return null;
    try {
        const snap = await db.collection("content").where("type", "==", "mcq").limit(100).get(); 
        let foundDoc = null;
        snap.forEach(doc => { 
            const qText = (doc.data().question || "").toLowerCase(); 
            let matchCount = 0; 
            keywords.forEach(k => { if (qText.includes(k.toLowerCase())) matchCount++; }); 
            if (matchCount >= Math.min(3, keywords.length)) foundDoc = doc.data(); 
        });
        return foundDoc;
    } catch(e) { return null; }
}

async function saveToDoubtDiary() {
    if (!currentUser) { showAuthModal(); return; } 
    if (!lastExtractedQuestion) return;
    try { 
        await db.collection("ai_doubt_diary").add({ userId: currentUser.uid, questionText: lastExtractedQuestion.extractedQuestion, subject: lastExtractedQuestion.subject, solution: lastExtractedQuestion.solution, timestamp: firebase.firestore.FieldValue.serverTimestamp() }); 
        showNotification("📔 Saved to your Doubt Diary!"); 
    } catch(e) { showNotification("❌ Failed to save: " + e.message); }
}

async function _renderDoubtDiary() {
    if (!currentUser) return document.getElementById('dynamic-content').innerHTML = `<div class="card page-transition" style="text-align:center;"><h2>⚠️ Sign In Required</h2><button class="btn-exam" onclick="goBack()" style="background:#333; border:none;">Back</button></div>`;
    document.getElementById('breadcrumb-text').innerText = "Home / Profile / Doubt Diary";
    const mc = document.getElementById('dynamic-content'); 
    mc.innerHTML = `<div class="card page-transition"><h2>📔 Loading Doubt Diary...</h2></div>`;
    try {
        const snap = await db.collection("ai_doubt_diary").where("userId", "==", currentUser.uid).limit(50).get();
        let items = [];
        snap.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
        items.sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));

        if(items.length === 0) { 
            mc.innerHTML = `<div class="card page-transition" style="text-align:center;"><h2>📔 Doubt Diary Empty</h2><p style="color:var(--text-muted);">Use the ✨ Ask AI feature to scan questions and save explanations here for rapid revision.</p><button class="btn-exam" onclick="goBack()" style="background:#333; border:none;">Back</button></div>`; 
            return; 
        }
        
        if (window.McqsPerf) await window.McqsPerf.ensureMarked();
        let html = `<div class="card page-transition"><h2 style="color:var(--primary-yellow);">📔 Your Saved Explanations</h2><p style="color:var(--text-muted); margin-bottom:18px;">Review your previously solved doubts here.</p>`;
        items.forEach(d => {
            let dateStr = d.timestamp ? new Date(d.timestamp.toMillis()).toLocaleDateString() : '';
            let sol = d.solution || {};
            let md = `**Core Concept:** ${sol.keyConcept || ''}\n\n**Step-by-Step:**\n${sol.stepByStep || ''}\n\n**Final Answer:** ${sol.finalAnswer || ''}`;
            html += `<div style="background:#13131a; border-left: 4px solid var(--primary-yellow); padding: 14px; border-radius: 6px; margin-bottom: 16px;"><div style="display:flex; justify-content:space-between; margin-bottom:8px;"><span class="badge-path">${d.subject || 'General'}</span><span style="font-size:11px; color:var(--text-muted);">${dateStr}</span></div><p style="font-weight:600; font-size:15px; margin: 0 0 10px 0;">Q: ${d.questionText}</p><button onclick="toggleViewAnswer('diary_sol_${d.id}')" style="background:#222; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; font-size:12px;">👁 Show Solution</button><div id="diary_sol_${d.id}" class="katex-render-target" style="display:none; margin-top:12px; padding-top:12px; border-top:1px solid #282834; line-height:1.6; font-size:14px;">${formatTextWithMath(md)}</div></div>`;
        });
        html += `<button class="btn-exam" onclick="goBack()" style="background:#333; border:none;">Back</button></div>`; 
        mc.innerHTML = html;
        
        if (typeof renderMathInElement === 'function') {
            document.querySelectorAll('.katex-render-target').forEach(el => {
                renderMathInElement(el, { delimiters: [ {left: '$$', right: '$$', display: true}, {left: '$', right: '$', display: false}, {left: '\\(', right: '\\)', display: false}, {left: '\\[', right: '\\]', display: true} ], throwOnError: false, errorColor: "#fdb813" });
            });
        }
    } catch(e) { mc.innerHTML = `<div class="card"><h2>Error</h2><p>${e.message}</p></div>`; }
}

// ==========================================
// PHASE 6.1: 1-TAP "ASK AI WHY I GOT THIS WRONG" SURGICAL BRIDGE
// Reusable across Instant Learning Mode, Quiz Review & CBT Review (0 extra DB reads)
// ==========================================
function _aiStripHtmlKeepMath(dirtyStr) {
    if (!dirtyStr) return '';
    return String(dirtyStr)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
        .replace(/<td[^>]*>/gi, ' | ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
}

window.askAiAboutQuestion = async function(qObj, userAnswerVal = null, opts = {}) {
    if (!qObj || typeof qObj !== 'object') return;

    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || currentUser || window.currentUser;
    if (!activeUser) {
        if (typeof showNotification === 'function') {
            showNotification('🔒 Sign in with Google to ask the 24/7 AI Tutor why you missed this question.');
        }
        if (typeof showAuthModal === 'function') showAuthModal();
        return;
    }

    const qText = _aiStripHtmlKeepMath(qObj.rawQuestionText || qObj.question || 'Untitled Question');
    const isNumerical = qObj.questionType === 'numerical';
    const hasUserAns = userAnswerVal !== undefined && userAnswerVal !== null && String(userAnswerVal).trim() !== '';
    const isCorrect = typeof window.evaluateMcqsQuestionAnswer === 'function'
        ? (hasUserAns && window.evaluateMcqsQuestionAnswer(qObj, userAnswerVal))
        : Boolean(opts.isCorrect);

    let optionsBlock = '';
    let correctDisplay = '';
    let userPickDisplay = hasUserAns ? String(userAnswerVal).trim() : 'Skipped (Not Attempted)';

    if (isNumerical) {
        const tol = Number(qObj.numericalTolerance) || 0;
        correctDisplay = String(qObj.numericalAnswer ?? '') + (tol > 0 ? ` (±${tol})` : '');
        optionsBlock = '(Numerical / Integer Type Question)';
    } else {
        const optLines = [];
        ['A', 'B', 'C', 'D'].forEach(letter => {
            const rawOpt = qObj.options ? qObj.options[letter] : '';
            if (rawOpt) optLines.push(`${letter}) ${_aiStripHtmlKeepMath(rawOpt)}`);
        });
        optionsBlock = optLines.join('\n');

        const correctKeys = Array.isArray(qObj.correctAnswers) && qObj.correctAnswers.length
            ? qObj.correctAnswers
            : [qObj.correctAnswer || 'A'];
        correctDisplay = correctKeys.map(k => {
            const txt = qObj.options && qObj.options[k] ? _aiStripHtmlKeepMath(qObj.options[k]) : '';
            return txt ? `${k}) ${txt}` : k;
        }).join(' / ');

        if (hasUserAns) {
            const pickedKey = String(userAnswerVal).trim().toUpperCase();
            const pickedTxt = qObj.options && qObj.options[pickedKey] ? _aiStripHtmlKeepMath(qObj.options[pickedKey]) : '';
            userPickDisplay = pickedTxt ? `${pickedKey}) ${pickedTxt}` : pickedKey;
        }
    }

    const officialExp = _aiStripHtmlKeepMath(qObj.explanation || '');
    const pathMeta = String(qObj.path || opts.quizPath || '').trim();
    const tagsLine = [qObj.pyqTag ? `PYQ: ${qObj.pyqTag}` : '', qObj.ncertRef ? `NCERT: ${qObj.ncertRef}` : ''].filter(Boolean).join(' | ');

    let instructionBlock = '';
    if (hasUserAns && !isCorrect) {
        instructionBlock = [
            'Please diagnose my mistake concisely and clearly for exam preparation:',
            '1. **Why My Choice Is Wrong:** Pinpoint the exact conceptual trap or calculation error in my chosen answer.',
            '2. **Correct Step-by-Step Solution:** Walk through the cleanest NCERT-aligned reasoning (use LaTeX math where needed).',
            '3. **1-Line Exam Shortcut / Memory Hook:** Give one crisp takeaway so I never fall for this trap again.'
        ].join('\n');
    } else if (!hasUserAns) {
        instructionBlock = [
            'I skipped this question during practice. Please teach me how to solve it fast in an exam:',
            '1. **Core Concept / Formula:** State the exact NCERT rule or formula needed.',
            '2. **Step-by-Step Solution:** Walk through the solution clearly (with LaTeX math if applicable).',
            '3. **Quick Elimination / Memory Tip:** One line to recognize and solve this type quickly next time.'
        ].join('\n');
    } else {
        instructionBlock = [
            'I answered this correctly, but want deeper conceptual mastery:',
            '1. **Key Concept Breakdown:** Briefly confirm why the correct option works and why the main distractor fails.',
            '2. **Exam Twist to Watch For:** Mention one common variation examiners ask on this exact topic.'
        ].join('\n');
    }

    const surgicalPrompt = [
        pathMeta ? `Topic: ${pathMeta}` : '',
        tagsLine ? `Reference: ${tagsLine}` : '',
        `Question:\n${qText}`,
        optionsBlock ? `Options:\n${optionsBlock}` : '',
        `My Answer: ${userPickDisplay}`,
        `Official Correct Answer: ${correctDisplay}`,
        officialExp ? `Official Solution Note: ${officialExp}` : '',
        '',
        instructionBlock
    ].filter(Boolean).join('\n\n');

    // Open clean AI Modal without disturbing underlying Quiz/Review state
    openAIModal();
    const idleView = document.getElementById('ai-idle-view');
    if (idleView) idleView.style.display = 'none';

    const subjectLabel = pathMeta ? pathMeta.split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(0, 3).join(' › ') : 'Quiz Doubt';
    lastExtractedQuestion = {
        extractedQuestion: qText.slice(0, 260),
        subject: subjectLabel
    };

    const statusBadge = (hasUserAns && !isCorrect)
        ? `<span style="background:rgba(239,68,68,0.2); color:#fca5a5; border:1px solid rgba(239,68,68,0.45); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">❌ Wrong Pick — Diagnose Mistake</span>`
        : (!hasUserAns
            ? `<span style="background:rgba(253,184,19,0.2); color:#fde68a; border:1px solid rgba(253,184,19,0.45); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">⏭️ Skipped — Teach Solution</span>`
            : `<span style="background:rgba(16,185,129,0.2); color:#6ee7b7; border:1px solid rgba(16,185,129,0.45); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">✅ Deep Concept Check</span>`);

    const safeSnippet = window.escapeHtml ? window.escapeHtml(qText.slice(0, 175) + (qText.length > 175 ? '…' : '')) : qText.slice(0, 175);
    const safeUserPick = window.escapeHtml ? window.escapeHtml(userPickDisplay.slice(0, 90)) : userPickDisplay.slice(0, 90);
    const safeCorrect = window.escapeHtml ? window.escapeHtml(correctDisplay.slice(0, 90)) : correctDisplay.slice(0, 90);

    const compactCardHtml = `
        <div style="display:flex; flex-direction:column; gap:6px;">
            <div>${statusBadge}</div>
            <div style="font-weight:700; color:#fff; line-height:1.45;">${safeSnippet}</div>
            <div style="font-size:12px; color:#cbd5e1; border-top:1px solid rgba(255,255,255,0.12); padding-top:6px;">
                <div><b>Your Answer:</b> ${safeUserPick}</div>
                <div style="color:#6ee7b7; margin-top:2px;"><b>Correct:</b> ${safeCorrect}</div>
            </div>
        </div>
    `;

    appendChatBubble('user', compactCardHtml, qText);
    aiChatHistory = [{ role: 'user', text: surgicalPrompt }];

    await callAIWorker(
        { mode: 'chat', text: surgicalPrompt, conversationHistory: [] },
        3,
        qText.slice(0, 220)
    );
};