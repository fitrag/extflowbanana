document.addEventListener('DOMContentLoaded', () => {
  const promptInput = document.getElementById('prompt');
  const delayInput = document.getElementById('delay');
  const autoDownloadCheck = document.getElementById('autoDownload');
  const runBtn = document.getElementById('runBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const statusEl = document.getElementById('status');
  const logEl = document.getElementById('log');

  chrome.storage.local.get(['lastPrompt', 'autoDownload'], (result) => {
    if (result.lastPrompt) promptInput.value = result.lastPrompt;
    if (result.autoDownload !== undefined) autoDownloadCheck.checked = result.autoDownload;
  });

  function setStatus(message, type) {
    statusEl.textContent = message;
    statusEl.className = 'status ' + type;
  }

  function addLog(message) {
    logEl.classList.add('show');
    const p = document.createElement('p');
    p.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    logEl.appendChild(p);
    logEl.scrollTop = logEl.scrollHeight;
  }

  runBtn.addEventListener('click', async () => {
    const promptText = promptInput.value.trim();
    const delay = parseInt(delayInput.value) || 1000;
    const autoDownload = autoDownloadCheck.checked;

    if (!promptText) {
      setStatus('Masukkan prompt terlebih dahulu!', 'error');
      return;
    }

    // Parse multiple prompts (pisahkan dengan baris baru)
    const prompts = promptText.split('\n').map(p => p.trim()).filter(p => p.length > 0);
    
    if (prompts.length === 0) {
      setStatus('Masukkan prompt terlebih dahulu!', 'error');
      return;
    }

    chrome.storage.local.set({ lastPrompt: promptText, autoDownload });
    runBtn.disabled = true;
    downloadBtn.disabled = true;
    logEl.innerHTML = '';
    setStatus(`Memulai automasi (${prompts.length} prompt)...`, 'info');
    addLog(`Total ${prompts.length} prompt akan diproses`);

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('labs.google')) {
        setStatus('Buka halaman Google Flow terlebih dahulu!', 'error');
        runBtn.disabled = false;
        downloadBtn.disabled = false;
        return;
      }

      let successCount = 0;
      let failCount = 0;

      // Proses setiap prompt satu per satu
      for (let i = 0; i < prompts.length; i++) {
        const currentPrompt = prompts[i];
        addLog(`[${i + 1}/${prompts.length}] Memproses: "${currentPrompt.substring(0, 30)}..."`);
        setStatus(`Memproses prompt ${i + 1}/${prompts.length}...`, 'info');

        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: runGenerateAutomation,
          args: [currentPrompt, delay, autoDownload]
        });

        const result = results[0].result;
        if (result.success) {
          addLog(`✅ [${i + 1}/${prompts.length}] ${result.message}`);
          successCount++;
        } else {
          addLog(`❌ [${i + 1}/${prompts.length}] ${result.message}`);
          failCount++;
        }

        // Tunggu sebentar sebelum prompt berikutnya
        if (i < prompts.length - 1) {
          addLog(`Menunggu ${delay}ms sebelum prompt berikutnya...`);
          await new Promise(r => setTimeout(r, delay));
        }
      }

      // Summary
      if (failCount === 0) {
        setStatus(`✅ Selesai! ${successCount} prompt berhasil diproses`, 'success');
      } else {
        setStatus(`⚠️ Selesai! ${successCount} berhasil, ${failCount} gagal`, 'error');
      }
      addLog(`Selesai: ${successCount} berhasil, ${failCount} gagal`);

    } catch (error) {
      setStatus('Error: ' + error.message, 'error');
      addLog('Error: ' + error.message);
    }

    runBtn.disabled = false;
    downloadBtn.disabled = false;
  });

  downloadBtn.addEventListener('click', async () => {
    const delay = parseInt(delayInput.value) || 1000;
    runBtn.disabled = true;
    downloadBtn.disabled = true;
    logEl.innerHTML = '';
    setStatus('Memulai download 2K...', 'info');
    addLog('Mencari gambar untuk di-download');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('labs.google')) {
        setStatus('Buka halaman Google Flow terlebih dahulu!', 'error');
        runBtn.disabled = false;
        downloadBtn.disabled = false;
        return;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: runDownload2K,
        args: [delay]
      });

      const result = results[0].result;
      if (result.success) {
        setStatus('✅ ' + result.message, 'success');
        addLog(result.message);
      } else {
        setStatus('❌ ' + result.message, 'error');
        addLog('Error: ' + result.message);
      }
    } catch (error) {
      setStatus('Error: ' + error.message, 'error');
      addLog('Error: ' + error.message);
    }

    runBtn.disabled = false;
    downloadBtn.disabled = false;
  });
});


// ============ FUNCTIONS YANG DIJALANKAN DI HALAMAN TARGET ============

function runGenerateAutomation(prompt, delay, autoDownload) {
  return new Promise((resolve) => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    
    function triggerHover(element) {
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      ['mouseenter', 'mouseover', 'mousemove'].forEach(type => {
        element.dispatchEvent(new MouseEvent(type, {
          bubbles: true, cancelable: true, clientX: centerX, clientY: centerY, view: window
        }));
      });
    }

    async function doDownload2K() {
      // Tunggu gambar selesai
      let waitAttempts = 0;
      while (waitAttempts < 180) {
        const progress = document.querySelectorAll('.dXpkuj, .sc-20f356bf-1');
        const images = document.querySelectorAll('img.dpJPEl[src*="storage.googleapis.com"], img.sc-6349d8ef-8[src*="storage.googleapis.com"]');
        if (progress.length === 0 && images.length >= 2) break;
        await sleep(1000);
        waitAttempts++;
      }
      if (waitAttempts >= 180) return { success: false, message: 'Timeout menunggu gambar.' };

      await sleep(delay);

      const containers = document.querySelectorAll('.ggjysc, .sc-6349d8ef-5');
      if (containers.length === 0) return { success: false, message: 'Container gambar tidak ditemukan!' };

      let downloaded = 0;

      // Download gambar satu per satu
      for (let i = 0; i < containers.length; i++) {
        const container = containers[i];
        const img = container.querySelector('img[src*="storage.googleapis.com"]');
        if (!img) continue;

        // Reset state hover
        document.body.click();
        await sleep(300);

        // Scroll ke container
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await sleep(500);

        // Hover untuk munculkan tombol
        triggerHover(container);
        await sleep(600);
        
        const imgArea = container.querySelector('.HPraf, .sc-6349d8ef-7');
        if (imgArea) { triggerHover(imgArea); await sleep(600); }
        
        triggerHover(img);
        await sleep(600);

        // Cari tombol download
        let dlBtn = null;
        const btns = container.querySelectorAll('button');
        for (const btn of btns) {
          const icon = btn.querySelector('i');
          if (icon && icon.textContent.trim() === 'download') { dlBtn = btn; break; }
        }

        if (!dlBtn) {
          const heotIU = container.querySelector('.heotIU, .sc-6349d8ef-6');
          if (heotIU) {
            triggerHover(heotIU);
            await sleep(600);
            for (const btn of heotIU.querySelectorAll('button')) {
              const icon = btn.querySelector('i');
              if (icon && icon.textContent.trim() === 'download') { dlBtn = btn; break; }
            }
          }
        }

        if (!dlBtn) continue;

        dlBtn.click();
        await sleep(delay + 500);

        // Pilih 2K dari menu
        let found2K = false;
        for (const item of document.querySelectorAll('[role="menuitem"]')) {
          const text = item.textContent.toLowerCase();
          if (text.includes('2k') || text.includes('2048') || text.includes('upscale')) {
            item.click();
            found2K = true;
            break;
          }
        }

        if (!found2K) { document.body.click(); await sleep(300); continue; }

        // Tunggu upscaling selesai
        await sleep(1000);
        let upscaleWait = 0;
        while (upscaleWait < 120) {
          const progress = document.querySelectorAll('.dXpkuj, .sc-20f356bf-1');
          const bodyText = document.body.innerText;
          const processing = bodyText.includes('Upscaling') || bodyText.includes('Processing');
          if (progress.length === 0 && !processing) break;
          await sleep(1000);
          upscaleWait++;
        }

        await sleep(delay);
        downloaded++;
        console.log(`Downloaded image ${i + 1}/${containers.length}`);
      }

      return { success: true, message: `Berhasil download ${downloaded} gambar 2K!` };
    }

    async function execute() {
      try {
        // Step 1: Pilih Create Image
        const combobox = document.querySelector('button[role="combobox"]');
        if (combobox && !combobox.textContent.includes('Create Image')) {
          combobox.click();
          await sleep(delay);
          for (const opt of document.querySelectorAll('[role="option"], [data-radix-collection-item]')) {
            if (opt.textContent.includes('Create Image')) { opt.click(); await sleep(delay); break; }
          }
        }

        // Step 2: Isi prompt
        const textarea = document.getElementById('PINHOLE_TEXT_AREA_ELEMENT_ID');
        if (!textarea) return { success: false, message: 'Textarea tidak ditemukan!' };

        textarea.focus();
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        setter.call(textarea, prompt);
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        await sleep(delay);

        // Step 3: Klik submit
        let submitBtn = null;
        for (const btn of document.querySelectorAll('button')) {
          const icon = btn.querySelector('i');
          if (icon && icon.textContent.includes('arrow_forward')) { submitBtn = btn; break; }
        }
        if (!submitBtn) return { success: false, message: 'Tombol submit tidak ditemukan!' };
        if (submitBtn.disabled) return { success: false, message: 'Tombol submit disabled.' };
        
        submitBtn.click();
        await sleep(delay * 2);

        // Step 4: Tunggu gambar selesai
        let attempts = 0;
        while (attempts < 180) {
          const progress = document.querySelectorAll('.dXpkuj, .sc-20f356bf-1');
          const images = document.querySelectorAll('img.dpJPEl[src*="storage.googleapis.com"], img.sc-6349d8ef-8[src*="storage.googleapis.com"]');
          if (progress.length === 0 && images.length >= 2) { await sleep(delay); break; }
          await sleep(1000);
          attempts++;
        }
        if (attempts >= 180) return { success: false, message: 'Timeout menunggu gambar.' };

        // Step 5: Auto download
        if (autoDownload) {
          await sleep(delay);
          return await doDownload2K();
        }

        return { success: true, message: 'Image berhasil di-generate!' };
      } catch (error) {
        return { success: false, message: error.message };
      }
    }

    execute().then(resolve);
  });
}

function runDownload2K(delay) {
  return new Promise((resolve) => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    
    function triggerHover(element) {
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      ['mouseenter', 'mouseover', 'mousemove'].forEach(type => {
        element.dispatchEvent(new MouseEvent(type, {
          bubbles: true, cancelable: true, clientX: centerX, clientY: centerY, view: window
        }));
      });
    }

    async function execute() {
      try {
        // Tunggu gambar selesai
        let waitAttempts = 0;
        while (waitAttempts < 180) {
          const progress = document.querySelectorAll('.dXpkuj, .sc-20f356bf-1');
          const images = document.querySelectorAll('img.dpJPEl[src*="storage.googleapis.com"], img.sc-6349d8ef-8[src*="storage.googleapis.com"]');
          if (progress.length === 0 && images.length >= 2) break;
          await sleep(1000);
          waitAttempts++;
        }
        if (waitAttempts >= 180) return { success: false, message: 'Timeout menunggu gambar.' };

        await sleep(delay);

        const containers = document.querySelectorAll('.ggjysc, .sc-6349d8ef-5');
        if (containers.length === 0) return { success: false, message: 'Container gambar tidak ditemukan!' };

        let downloaded = 0;

        // Download gambar satu per satu dengan index
        for (let i = 0; i < containers.length; i++) {
          const container = containers[i];
          const img = container.querySelector('img[src*="storage.googleapis.com"]');
          if (!img) continue;

          // Reset: klik area kosong dulu untuk reset state hover
          document.body.click();
          await sleep(300);

          // Scroll ke container agar visible
          container.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await sleep(500);

          // Hover untuk munculkan tombol
          triggerHover(container);
          await sleep(600);
          
          const imgArea = container.querySelector('.HPraf, .sc-6349d8ef-7');
          if (imgArea) { triggerHover(imgArea); await sleep(600); }
          
          triggerHover(img);
          await sleep(600);

          // Cari tombol download di container ini
          let dlBtn = null;
          const btns = container.querySelectorAll('button');
          for (const btn of btns) {
            const icon = btn.querySelector('i');
            if (icon && icon.textContent.trim() === 'download') { dlBtn = btn; break; }
          }

          if (!dlBtn) {
            const heotIU = container.querySelector('.heotIU, .sc-6349d8ef-6');
            if (heotIU) {
              triggerHover(heotIU);
              await sleep(600);
              for (const btn of heotIU.querySelectorAll('button')) {
                const icon = btn.querySelector('i');
                if (icon && icon.textContent.trim() === 'download') { dlBtn = btn; break; }
              }
            }
          }

          if (!dlBtn) continue;

          // Klik tombol download
          dlBtn.click();
          await sleep(delay + 500);

          // Pilih 2K dari menu
          let found2K = false;
          const menuItems = document.querySelectorAll('[role="menuitem"]');
          for (const item of menuItems) {
            const text = item.textContent.toLowerCase();
            if (text.includes('2k') || text.includes('2048') || text.includes('upscale')) {
              item.click();
              found2K = true;
              break;
            }
          }

          if (!found2K) { 
            document.body.click(); 
            await sleep(300); 
            continue; 
          }

          // Tunggu upscaling selesai
          await sleep(1000); // Tunggu proses mulai
          let upscaleWait = 0;
          while (upscaleWait < 120) {
            const progress = document.querySelectorAll('.dXpkuj, .sc-20f356bf-1');
            const bodyText = document.body.innerText;
            const processing = bodyText.includes('Upscaling') || bodyText.includes('Processing');
            if (progress.length === 0 && !processing) break;
            await sleep(1000);
            upscaleWait++;
          }

          await sleep(delay);
          downloaded++;
          
          // Log progress
          console.log(`Downloaded image ${i + 1}/${containers.length}`);
        }

        return { success: true, message: `Berhasil download ${downloaded} gambar 2K!` };
      } catch (error) {
        return { success: false, message: error.message };
      }
    }

    execute().then(resolve);
  });
}
