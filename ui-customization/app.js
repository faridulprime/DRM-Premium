(() => {
  const root = document.getElementById('drmSettings');
  if (!root) return;
  const navButtons = [...root.querySelectorAll('.setting-link')];
  const pages = [...root.querySelectorAll('.settings-page')];
  const breadcrumb = document.getElementById('breadcrumbCurrent');
  const toast = document.getElementById('toast');
  const footerMessage = document.getElementById('footerMessage');
  let activePage = 'appearance';
  let toastTimer;

  function notify(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
  }
  function showPage(id) {
    const page = pages.find(p => p.dataset.page === id);
    if (!page) return;
    activePage = id;
    pages.forEach(p => p.classList.toggle('active', p === page));
    navButtons.forEach(b => b.classList.toggle('active', b.dataset.section === id));
    breadcrumb.textContent = navButtons.find(b => b.dataset.section === id)?.textContent.trim() || 'Settings';
    document.getElementById('pageScroll').scrollTop = 0;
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
  root.querySelectorAll('.theme-card').forEach(card => card.addEventListener('click', () => {
    selectOne('.theme-card', 'data-theme', card.dataset.theme);
    notify(`${card.dataset.theme[0].toUpperCase()+card.dataset.theme.slice(1)} theme selected for preview`);
  }));
  root.querySelectorAll('.density-card').forEach(card => card.addEventListener('click', () => {
    selectOne('.density-card', 'data-density', card.dataset.density);
    notify(`${card.dataset.density[0].toUpperCase()+card.dataset.density.slice(1)} layout selected for preview`);
  }));
  root.querySelectorAll('.choice-pills').forEach(group => group.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    group.querySelectorAll('button').forEach(b => b.classList.toggle('chosen', b === button));
  })));
  root.querySelectorAll('input[type="checkbox"]').forEach(input => input.addEventListener('change', () => {
    footerMessage.textContent = 'Preview updated · Save to keep changes';
  }));
  root.querySelectorAll('select').forEach(select => select.addEventListener('change', () => {
    footerMessage.textContent = 'Preview updated · Save to keep changes';
  }));

  document.getElementById('saveButton').addEventListener('click', () => {
    notify('UI demo only — connect your settings API to save changes.');
    footerMessage.textContent = 'Demo state · no settings were saved';
  });
  document.getElementById('resetButton').addEventListener('click', () => {
    root.querySelectorAll('.switch input').forEach((input, i) => input.checked = i < 7);
    root.querySelectorAll('select').forEach(select => select.selectedIndex = 0);
    selectOne('.theme-card', 'data-theme', 'system');
    selectOne('.density-card', 'data-density', 'comfortable');
    footerMessage.textContent = 'Demo controls reset · no server changes';
    notify('Demo controls reset');
  });
  document.getElementById('cancelButton').addEventListener('click', () => {
    notify('Preview dismissed — this demo does not persist settings.');
  });
  document.getElementById('closeSettings').addEventListener('click', () => {
    window.parent.postMessage({type:'drm-ui-customization-close'}, window.location.origin);
  });
  showPage(activePage);
})();