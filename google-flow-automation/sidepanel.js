let isRunning = false;
let shouldStop = false;

document.addEventListener('DOMContentLoaded', () => {
  const els = {
    prompt: document.getElementById('prompt'),
    promptCount: document.getElementById('promptCount'),
    delay: document.getElementById('delay'),
    imageCount: document.getElementById('imageCount'),
    autoDownload: document.getElementById('autoDownload'),
    runBtn: document.getElementById('runBtn'),
    stopBtn: document.getElementById('stopBtn'),
    downloadBtn: document.getElementById('downloadBtn'),
    status: document.getElementById('status'),
    progress: document.getElementById('progress'),
    progressText: document.getElementById('progressText'),
    progressPercent: document.getElementById('progressPercent'),
    progressFill: document.getElementById('progressFill'),
    log: document.getElementById('log'),
    clearLog: document.getElementById('clearLog')
  };

  // Load settings
  chrome.storage.local.get(['lastPrompt', 'autoDownload', 'delay', 'imageCount'], (r) => {
    if (r.lastPrompt) els.prompt.value = r.lastPrompt;
    if (r.autoDownload !== undefined) els.autoDownload.checked = r.autoDownload;
    if (r.delay) els.delay.value = r.delay;
    if (r.imageCount) els.imageCount.value = r.imageCount;
    updatePromptCount();
  });

  function updatePromptCount() {
    const count = els.prompt.value.split('\n').filter(p => p.trim()).length;
    els.promptCount.textContent = `${count} prompt`;
  }

  els.prompt.addEventListener('input', updatePromptCount);
  els.clearLog.addEventListener('click', () => els.log.innerHTML = '');

  function setStatus(msg, type) {
    els.status.textContent = msg;
    els.status.className = 'status ' + type;
  }

  function setProgress(text, percent) {
    els.progress.style.display = percent >= 0 ? 'block' : 'none';
    els.progressText.textContent = text;
    els.progressPercent.textContent = `${Math.round(percent)}%`;
    els.progressFill.style.width = `${percent}%`;
  }

  function addLog(msg, type = '') {
    const entry = document.createElement('div');
    entry.className = 'log-entry ' + type;
    const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    entry.innerHTML = `<span class="log-time">${time}</span>${msg}`;
    els.log.appendChild(entry);
    els.log.scrollTop = els.log.scrollHeight;
  }

  function setRunning(running) {
    isRunning = running;
    els.runBtn.style.display = running ? 'none' : 'flex';
    els.stopBtn.style.display = running ? 'flex' : 'none';
    els.downloadBtn.disabled = running;
    els.prompt.disabled = running;
  }

  // Stop button
  els.stopBtn.addEventListener('click', () => {
    shouldStop = true;
    setStatus('Stopping...', 'info');
    addLog('Stop requested...', 'info');
  });

  // Generate button
  els.runBtn.addEventListener('click', async () => {
    const promptText = els.prompt.value.trim();
    if (!promptText) { setStatus('Masukkan prompt!', 'error'); return; }

    const prompts = promptText.split('\n').map(p => p.trim()).filter(p => p);
    if (!prompts.length) { setStatus('Masukkan prompt!', 'error'); return; }

    const config = {
      delay: parseInt(els.delay.value) || 800,
      imageCount: parseInt(els.imageCount.value) || 2,
      autoDownload: els.autoDownload.checked
    };

    chrome.storage.local.set({ lastPrompt: promptText, ...config });

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab.url.includes('labs.google')) {
      setStatus('Buka Google Flow dulu!', 'error');
      return;
    }

    shouldStop = false;
    setRunning(true);
    els.log.innerHTML = '';
    addLog(`Starting ${prompts.length} prompt(s)...`, 'info');

    let success = 0, fail = 0;
    const total = prompts.length;

    for (let i = 0; i < prompts.length; i++) {
      if (shouldStop) { addLog('Stopped by user', 'error'); break; }

      const prompt = prompts[i];
      const short = prompt.length > 30 ? prompt.slice(0, 30) + '...' : prompt;
      
      setProgress(`Prompt ${i + 1}/${total}`, (i / total) * 100);
      addLog(`[${i + 1}/${total}] ${short}`);

      try {
        const [result] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: executeAutomation,
          args: [prompt, config]
        });

        if (result.result.success) {
          addLog(`✓ ${result.result.message}`, 'success');
          success++;
        } else {
          addLog(`✗ ${result.result.message}`, 'error');
          fail++;
        }
      } catch (e) {
        addLog(`✗ ${e.message}`, 'error');
        fail++;
      }

      setProgress(`Prompt ${i + 1}/${total}`, ((i + 1) / total) * 100);
      
      if (i < prompts.length - 1 && !shouldStop) {
        await new Promise(r => setTimeout(r, config.delay));
      }
    }

    setRunning(false);
    setProgress('', -1);
    
    if (shouldStop) {
      setStatus(`Stopped. ${success} done, ${fail} failed`, 'error');
    } else if (fail === 0) {
      setStatus(`✓ All ${success} prompts done!`, 'success');
    } else {
      setStatus(`${success} done, ${fail} failed`, 'error');
    }
  });

  // Download button
  els.downloadBtn.addEventListener('click', async () => {
    const config = {
      delay: parseInt(els.delay.value) || 800,
      imageCount: parseInt(els.imageCount.value) || 2
    };

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab.url.includes('labs.google')) {
      setStatus('Buka Google Flow dulu!', 'error');
      return;
    }

    setRunning(true);
    setStatus('Downloading...', 'info');
    addLog('Starting download...', 'info');

    try {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: executeDownload,
        args: [config]
      });

      if (result.result.success) {
        setStatus(`✓ ${result.result.message}`, 'success');
        addLog(result.result.message, 'success');
      } else {
        setStatus(`✗ ${result.result.message}`, 'error');
        addLog(result.result.message, 'error');
      }
    } catch (e) {
      setStatus(`✗ ${e.message}`, 'error');
      addLog(e.message, 'error');
    }

    setRunning(false);
  });
});


// ============ INJECTED FUNCTIONS ============

function executeAutomation(prompt, config) {
  const { delay, imageCount, autoDownload } = config;
  
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  
  const hover = el => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    ['mouseenter', 'mouseover', 'mousemove'].forEach(t => {
      el.dispatchEvent(new MouseEvent(t, {
        bubbles: true, cancelable: true,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
        view: window
      }));
    });
  };

  const dismissToast = async () => {
    const toast = document.querySelector('[data-sonner-toast] button');
    if (toast) { toast.click(); await sleep(300); }
  };

  const waitForImages = async (count, timeout = 180000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      // Check for policy violation - look for specific violation text
      const allDXpkuj = document.querySelectorAll('.dXpkuj');
      let hasViolation = false;
      let hasProgress = false;
      
      allDXpkuj.forEach(el => {
        const text = el.innerText || '';
        if (text.includes('violate') || text.includes('policies')) {
          hasViolation = true;
        } else if (text.includes('%') || /^\d+%?$/.test(text.trim())) {
          // This is a progress indicator (percentage)
          hasProgress = true;
        }
      });
      
      if (hasViolation) {
        return { success: false, reason: 'policy_violation' };
      }
      
      const imgs = document.querySelectorAll('img[src*="storage.googleapis.com"]');
      if (!hasProgress && imgs.length >= count) {
        return { success: true };
      }
      
      await sleep(500);
    }
    return { success: false, reason: 'timeout' };
  };

  const waitForToast = async (timeout = 120000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const toast = document.querySelector('[data-sonner-toast][data-type="success"]');
      if (toast && (toast.innerText.includes('downloaded') || toast.innerText.includes('complete'))) {
        await dismissToast();
        return true;
      }
      await sleep(500);
    }
    return false;
  };

  const findDownloadBtn = (container, index) => {
    // Method 1: In container
    for (const btn of container.querySelectorAll('button')) {
      const icon = btn.querySelector('i');
      if (icon?.textContent.trim() === 'download') return btn;
    }
    
    // Method 2: In heotIU
    const heotIU = container.querySelector('.heotIU, .sc-6349d8ef-6');
    if (heotIU) {
      hover(heotIU);
      for (const btn of heotIU.querySelectorAll('button')) {
        const icon = btn.querySelector('i');
        if (icon?.textContent.trim() === 'download') return btn;
      }
    }
    
    // Method 3: All visible by position
    const btns = [];
    document.querySelectorAll('button').forEach(btn => {
      const icon = btn.querySelector('i');
      if (icon?.textContent.trim() === 'download') {
        const r = btn.getBoundingClientRect();
        if (r.width && r.height && r.top > 0) btns.push({ btn, top: r.top });
      }
    });
    btns.sort((a, b) => a.top - b.top);
    return btns[index]?.btn;
  };

  const download2K = async () => {
    let downloaded = 0;
    
    for (let i = 0; i < imageCount; i++) {
      await dismissToast();
      document.body.click();
      await sleep(300);

      const containers = document.querySelectorAll('.ggjysc, .sc-6349d8ef-5');
      if (i >= containers.length) break;

      const container = containers[i];
      const img = container.querySelector('img[src*="storage.googleapis.com"]');
      if (!img) continue;

      container.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await sleep(400);

      hover(container);
      await sleep(300);
      hover(container.querySelector('.HPraf, .sc-6349d8ef-7'));
      await sleep(300);
      hover(img);
      await sleep(400);

      const dlBtn = findDownloadBtn(container, i);
      if (!dlBtn) continue;

      dlBtn.click();
      await sleep(delay + 300);

      // Select 2K
      let found = false;
      for (const item of document.querySelectorAll('[role="menuitem"]')) {
        if (/2k|2048|upscale/i.test(item.textContent)) {
          item.click();
          found = true;
          break;
        }
      }

      if (!found) { document.body.click(); await sleep(200); continue; }

      if (await waitForToast()) downloaded++;
      await sleep(delay);
    }

    return downloaded;
  };

  return (async () => {
    try {
      // 1. Select Create Image
      const combo = document.querySelector('button[role="combobox"]');
      if (combo && !combo.textContent.includes('Create Image')) {
        combo.click();
        await sleep(delay);
        for (const opt of document.querySelectorAll('[role="option"]')) {
          if (opt.textContent.includes('Create Image')) {
            opt.click();
            await sleep(delay);
            break;
          }
        }
      }

      // 2. Fill prompt
      const textarea = document.getElementById('PINHOLE_TEXT_AREA_ELEMENT_ID');
      if (!textarea) return { success: false, message: 'Textarea not found' };

      textarea.focus();
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(textarea, prompt);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(delay);

      // 3. Submit
      let submitBtn;
      for (const btn of document.querySelectorAll('button')) {
        if (btn.querySelector('i')?.textContent.includes('arrow_forward')) {
          submitBtn = btn;
          break;
        }
      }
      if (!submitBtn || submitBtn.disabled) return { success: false, message: 'Submit button not ready' };

      submitBtn.click();
      await sleep(delay);

      // 4. Wait for images
      const waitResult = await waitForImages(imageCount);
      if (!waitResult.success) {
        if (waitResult.reason === 'policy_violation') {
          return { success: false, message: 'Policy violation - skipped' };
        }
        return { success: false, message: 'Timeout waiting for images' };
      }
      await sleep(delay);

      // 5. Download if enabled
      if (autoDownload) {
        const count = await download2K();
        return { success: true, message: `${count}/${imageCount} downloaded` };
      }

      return { success: true, message: 'Generated!' };
    } catch (e) {
      return { success: false, message: e.message };
    }
  })();
}

function executeDownload(config) {
  const { delay, imageCount } = config;
  
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  
  const hover = el => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    ['mouseenter', 'mouseover', 'mousemove'].forEach(t => {
      el.dispatchEvent(new MouseEvent(t, {
        bubbles: true, cancelable: true,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
        view: window
      }));
    });
  };

  const dismissToast = async () => {
    const toast = document.querySelector('[data-sonner-toast] button');
    if (toast) { toast.click(); await sleep(300); }
  };

  const waitForToast = async (timeout = 120000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const toast = document.querySelector('[data-sonner-toast][data-type="success"]');
      if (toast && (toast.innerText.includes('downloaded') || toast.innerText.includes('complete'))) {
        await dismissToast();
        return true;
      }
      await sleep(500);
    }
    return false;
  };

  const findDownloadBtn = (container, index) => {
    for (const btn of container.querySelectorAll('button')) {
      const icon = btn.querySelector('i');
      if (icon?.textContent.trim() === 'download') return btn;
    }
    
    const heotIU = container.querySelector('.heotIU, .sc-6349d8ef-6');
    if (heotIU) {
      hover(heotIU);
      for (const btn of heotIU.querySelectorAll('button')) {
        const icon = btn.querySelector('i');
        if (icon?.textContent.trim() === 'download') return btn;
      }
    }
    
    const btns = [];
    document.querySelectorAll('button').forEach(btn => {
      const icon = btn.querySelector('i');
      if (icon?.textContent.trim() === 'download') {
        const r = btn.getBoundingClientRect();
        if (r.width && r.height && r.top > 0) btns.push({ btn, top: r.top });
      }
    });
    btns.sort((a, b) => a.top - b.top);
    return btns[index]?.btn;
  };

  return (async () => {
    try {
      // Check for policy violation
      const checkViolation = () => {
        const allDXpkuj = document.querySelectorAll('.dXpkuj');
        for (const el of allDXpkuj) {
          const text = el.innerText || '';
          if (text.includes('violate') || text.includes('policies')) {
            return true;
          }
        }
        return false;
      };
      
      if (checkViolation()) {
        return { success: false, message: 'Policy violation detected' };
      }
      
      // Wait for images
      let wait = 0;
      while (wait < 60) {
        if (checkViolation()) {
          return { success: false, message: 'Policy violation detected' };
        }
        
        const imgs = document.querySelectorAll('img[src*="storage.googleapis.com"]');
        if (imgs.length >= imageCount) break;
        await sleep(500);
        wait++;
      }

      let downloaded = 0;

      for (let i = 0; i < imageCount; i++) {
        await dismissToast();
        document.body.click();
        await sleep(300);

        const containers = document.querySelectorAll('.ggjysc, .sc-6349d8ef-5');
        if (i >= containers.length) break;

        const container = containers[i];
        const img = container.querySelector('img[src*="storage.googleapis.com"]');
        if (!img) continue;

        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await sleep(400);

        hover(container);
        await sleep(300);
        hover(container.querySelector('.HPraf, .sc-6349d8ef-7'));
        await sleep(300);
        hover(img);
        await sleep(400);

        const dlBtn = findDownloadBtn(container, i);
        if (!dlBtn) continue;

        dlBtn.click();
        await sleep(delay + 300);

        let found = false;
        for (const item of document.querySelectorAll('[role="menuitem"]')) {
          if (/2k|2048|upscale/i.test(item.textContent)) {
            item.click();
            found = true;
            break;
          }
        }

        if (!found) { document.body.click(); await sleep(200); continue; }

        if (await waitForToast()) downloaded++;
        await sleep(delay);
      }

      return { success: true, message: `${downloaded}/${imageCount} downloaded` };
    } catch (e) {
      return { success: false, message: e.message };
    }
  })();
}
