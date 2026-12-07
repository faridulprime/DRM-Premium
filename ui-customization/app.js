(() => {
  const root = document.getElementById('drmSettings');
  if (!root) return;
  const navButtons = [...root.querySelectorAll('.setting-link')];
  const pages = [...root.querySelectorAll('.settings-page')];
  const breadcrumb = document.getElementById('breadcrumbCurrent');
  const toast = document.getElementById('toast');
  const footerMessage = document.getElementById('footerMessage');
  const pageScroll = document.getElementById('pageScroll');
  const saveButton = document.getElementById('saveButton');
  const resetButton = document.getElementById('resetButton');
  const cancelButton = document.getElementById('cancelButton');
  const settingsEndpoint = '/api/admin/ui-customization';
  let activePage = 'appearance';
  let toastTimer;
  let savedConfig = null;

  function notify(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
  function showPage(id) {
    const page = pages.find(p => p.dataset.page === id);
    if (!page) return;
    activePage = id;
    pages.forEach(p => p.classList.toggle('active', p === page));
    navButtons.forEach(b => b.classList.toggle('active', b.dataset.section === id));
    breadcrumb.textContent = navButtons.find(b => b.dataset.section === id)?.textContent.trim() || 'Settings';
    pageScroll.scrollTop = 0;
  }
  function selectOne(selector, attr, value) {
    root.querySelectorAll(selector).forEach(el => {
      const selected = el.getAttribute(attr) === value;
      el.classList.toggle('selected', selected);
      el.classList.toggle('chosen', selected);
      const mark = el.querySelector('em');
      if (mark) mark.remove();
      if (selected) {
        const label = el.querySelector('span');
        if (label && !label.querySelector('em')) {
          const em = document.createElement('em'); em.textContent = '✓'; label.appendChild(em);
        }
      }
    });
  }
  function captureConfig() {
    const pageStates = {};
    for (const page of pages) {
      pageStates[page.dataset.page] = {
        switches: [...page.querySelectorAll('.switch input[type="checkbox"]')].map(input => input.checked),
        selects: [...page.querySelectorAll('select.select-control')].map(select => select.value),
        choices: [...page.querySelectorAll('.choice-pills')].map(group => [...group.querySelectorAll('button')].findIndex(button => button.classList.contains('chosen'))),
        texts: [...page.querySelectorAll('input.text-control')].map(input => input.value.slice(0, 500))
      };
    }
    return {
      version: 1,
      theme: root.querySelector('.theme-card.selected')?.dataset.theme || 'system',
      density: root.querySelector('.density-card.selected')?.dataset.density || 'comfortable',
      pages: pageStates
    };
  }
  function validConfig(config) {
    return !!config && config.version === 1 && ['system', 'dark', 'light'].includes(config.theme) &&
      ['comfortable', 'compact', 'spacious'].includes(config.density) && config.pages && typeof config.pages === 'object' && !Array.isArray(config.pages);
  }
  function applyConfig(config) {
    if (!validConfig(config)) return false;
    selectOne('.theme-card', 'data-theme', config.theme);
    selectOne('.density-card', 'data-density', config.density);
    for (const page of pages) {
      const state = config.pages[page.dataset.page];
      if (!state) continue;
      const switches = [...page.querySelectorAll('.switch input[type="checkbox"]')];
      (state.switches || []).forEach((value, index) => { if (switches[index]) switches[index].checked = Boolean(value); });
      const selects = [...page.querySelectorAll('select.select-control')];
      (state.selects || []).forEach((value, index) => { if (selects[index] && [...selects[index].options].some(option => option.value === value)) selects[index].value = value; });
      const groups = [...page.querySelectorAll('.choice-pills')];
      (state.choices || []).forEach((selectedIndex, index) => groups[index]?.querySelectorAll('button').forEach((button, buttonIndex) => button.classList.toggle('chosen', buttonIndex === selectedIndex)));
      const textInputs = [...page.querySelectorAll('input.text-control')];
      (state.texts || []).forEach((value, index) => { if (textInputs[index] && typeof value === 'string') textInputs[index].value = value; });
    }
    return true;
  }
  function setFooter(message) {
    if (footerMessage) footerMessage.textContent = message;
  }
  function markChanged(message = 'Preview updated · Save to keep changes') {
    setFooter(message);
  }
  function parseResponse(response) {
    return response.json().catch(() => ({}));
  }

  navButtons.forEach(button => button.addEventListener('click', () => showPage(button.dataset.section)));
  root.querySelectorAll('[data-jump]').forEach(button => button.addEventListener('click', () => showPage(button.dataset.jump)));
  root.querySelectorAll('.rail-button[data-section]').forEach(button => button.addEventListener('click', () => showPage(button.dataset.section)));

  document.getElementById('settingsSearch').addEventListener('input', e => {
    const query = e.target.value.toLowerCase().trim();
    navButtons.forEach(button => button.hidden = !button.textContent.toLowerCase().includes(query));
    root.querySelectorAll('.nav-group-label').forEach(label => {
      let next = label.nextElementSibling, visible = false;
      while (next && !next.classList.contains('nav-group-label')) {
        if (next.classList.contains('setting-link') && !next.hidden) visible = true;
        next = next.nextElementSibling;
      }
      label.hidden = !visible;
    });
  });

  root.querySelectorAll('.theme-card').forEach(card => card.addEventListener('click', () => {
    selectOne('.theme-card', 'data-theme', card.dataset.theme);
    markChanged();
    notify(`${card.dataset.theme[0].toUpperCase()+card.dataset.theme.slice(1)} theme selected`);
  }));
  root.querySelectorAll('.density-card').forEach(card => card.addEventListener('click', () => {
    selectOne('.density-card', 'data-density', card.dataset.density);
    markChanged();
    notify(`${card.dataset.density[0].toUpperCase()+card.dataset.density.slice(1)} layout selected`);
  }));
  root.querySelectorAll('.choice-pills').forEach(group => group.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    group.querySelectorAll('button').forEach(b => b.classList.toggle('chosen', b === button));
    markChanged();
  })));
  root.querySelectorAll('input[type="checkbox"], select.select-control, input.text-control').forEach(input => {
    input.addEventListener(input.matches('input.text-control') ? 'input' : 'change', () => markChanged());
  });

  const defaultConfig = captureConfig();
  let loadPromise;
  async function loadSavedConfig() {
    pageScroll.inert = true;
    saveButton.disabled = true;
    resetButton.disabled = true;
    cancelButton.disabled = true;
    setFooter('Loading saved settings…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(settingsEndpoint, {credentials: 'same-origin', cache: 'no-store', headers: {Accept: 'application/json'}, signal: controller.signal});
      const data = await parseResponse(response);
      if (!response.ok) throw new Error(data.error || `Could not load settings (${response.status})`);
      if (data.config && !validConfig(data.config)) throw new Error('Saved settings are not in a supported format.');
      savedConfig = data.config ? JSON.parse(JSON.stringify(data.config)) : JSON.parse(JSON.stringify(defaultConfig));
      if (data.config) {
        applyConfig(data.config);
        setFooter('Saved settings loaded from your Owner account');
      } else {
        setFooter('Changes preview live · Save to keep them');
      }
    } catch (error) {
      savedConfig = JSON.parse(JSON.stringify(defaultConfig));
      setFooter(`Could not load saved settings · ${String(error.message || 'Please retry').slice(0, 90)}`);
    } finally {
      clearTimeout(timeout);
      pageScroll.inert = false;
      saveButton.disabled = false;
      resetButton.disabled = false;
      cancelButton.disabled = false;
    }
  }
  loadPromise = loadSavedConfig();

  saveButton.addEventListener('click', async () => {
    await loadPromise;
    const label = saveButton.textContent;
    saveButton.disabled = true;
    saveButton.setAttribute('aria-busy', 'true');
    saveButton.textContent = 'Saving…';
    setFooter('Saving settings to your Owner account…');
    try {
      const config = captureConfig();
      const response = await fetch(settingsEndpoint, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify({config})
      });
      const data = await parseResponse(response);
      if (!response.ok || data.ok !== true) throw new Error(data.error || `Could not save settings (${response.status})`);
      savedConfig = JSON.parse(JSON.stringify(config));
      setFooter('Settings saved to your Owner account');
      notify('Settings saved successfully.');
    } catch (error) {
      const message = String(error.message || 'Please try again').slice(0, 140);
      setFooter(`Save failed · ${message}`);
      notify(`Could not save settings: ${message}`);
    } finally {
      saveButton.textContent = label;
      saveButton.removeAttribute('aria-busy');
      saveButton.disabled = false;
    }
  });
  resetButton.addEventListener('click', () => {
    applyConfig(defaultConfig);
    markChanged('Defaults restored in preview · Save to keep them');
    notify('Settings reset to defaults in preview');
  });
  cancelButton.addEventListener('click', () => {
    applyConfig(savedConfig || defaultConfig);
    setFooter(savedConfig ? 'Unsaved changes discarded' : 'Changes preview live · Save to keep them');
    notify('Unsaved changes discarded');
  });
  document.getElementById('closeSettings').addEventListener('click', () => {
    window.parent.postMessage({type: 'drm-ui-customization-close'}, window.location.origin);
  });
  showPage(activePage);
})();
