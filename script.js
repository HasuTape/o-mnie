// Simple language switcher
// - toggles elements with [data-lang]
// - stores selection in localStorage under 'site-lang'
// - sets document.documentElement.lang

(function(){
  const LANG_KEY = 'site-lang';
  const switcher = document.querySelector('.lang-switch');
  const langButtons = switcher ? Array.from(switcher.querySelectorAll('button[data-lang]')) : [];
  const i18nElements = Array.from(document.querySelectorAll('[data-i18n]'));
  const content = document.querySelector('.content');

  function setButtons(lang){
    langButtons.forEach(btn => {
      const b = btn.getAttribute('data-lang');
      btn.setAttribute('aria-pressed', b === lang ? 'true' : 'false');
    });
  }

  function saveLang(lang){
    try{ localStorage.setItem(LANG_KEY, lang); }catch(e){}
  }

  function getQueryLang(){
    try{
      const p = new URLSearchParams(window.location.search);
      const q = p.get('lang');
      return q ? q.slice(0,2).toLowerCase() : null;
    }catch(e){ return null; }
  }

  function detectDefault(){
    // precedence: ?lang, saved pref, default 'en'
    const q = getQueryLang();
    if(q) return q;
    try{
      const saved = localStorage.getItem(LANG_KEY);
      if(saved) return saved;
    }catch(e){}
    return 'en';
  }

  async function loadTranslations(lang){
    const path = `./${lang}.json`;
    try{
      const res = await fetch(path, {cache: 'no-cache'});
      if(!res.ok) throw new Error('Fetch failed');
      return await res.json();
    }catch(e){
      console.error('Could not load translations for', lang, e);
      return null;
    }
  }

  function applyTranslations(data){
    if(!data) return;
    // link map: define safe labels and hrefs here
    const LINK_MAP = {
      github: { text: 'GitHub', href: 'https://github.com/HasuTape', external: true },
      site: { text: 'hasutapectf.getenjoyment.net', href: 'https://hasutapectf.getenjoyment.net', external: true }
    };

    function renderWithLinks(targetEl, text){
      // split by placeholders like {key}
      const parts = String(text).split(/(\{[^}]+\})/g);
      targetEl.innerHTML = ''; // clear

      // helper: replace known keywords inside plain text with links
      function linkifyAndAppend(parent, plainText){
        if(!plainText) return;
        let remaining = String(plainText);
        while(remaining.length){
          let earliestIdx = -1;
          let earliestKey = null;
          let earliestVariant = null;
          // find earliest occurrence of any variant
          Object.keys(LINK_MAP).forEach(key => {
            const info = LINK_MAP[key];
            const variants = info.variants || [info.text, key];
            variants.forEach(v => {
              const idx = remaining.indexOf(v);
              if(idx >= 0 && (earliestIdx === -1 || idx < earliestIdx)){
                earliestIdx = idx;
                earliestKey = key;
                earliestVariant = v;
              }
            });
          });

          if(earliestIdx === -1){
            // no more matches
            parent.appendChild(document.createTextNode(remaining));
            break;
          }

          // append text before match
          if(earliestIdx > 0){
            parent.appendChild(document.createTextNode(remaining.slice(0, earliestIdx)));
          }

          // append link for match
          const info = LINK_MAP[earliestKey];
          const a = document.createElement('a');
          a.textContent = info.text;
          a.href = info.href;
          if(info.external){ a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          a.className = 'i18n-link';
          parent.appendChild(a);

          // continue after match
          remaining = remaining.slice(earliestIdx + earliestVariant.length);
        }
      }

      parts.forEach(part => {
        const m = part.match(/^\{([^}]+)\}$/);
        if(m){
          const key = m[1];
          const info = LINK_MAP[key];
          if(info){
            const a = document.createElement('a');
            a.textContent = info.text;
            a.href = info.href;
            if(info.external) {
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
            }
            a.className = 'i18n-link';
            targetEl.appendChild(a);
            return;
          }
          // unknown placeholder -> render as text
          targetEl.appendChild(document.createTextNode(part));
        } else {
          // plain text: linkify known keywords like "GitHubie", "hasutapectf" etc.
          linkifyAndAppend(targetEl, part);
        }
      });
    }

    i18nElements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      if(!key) return;
      if(data[key] !== undefined){
        renderWithLinks(el, data[key]);
      }
    });
  }

  function setHtmlLang(lang){
    document.documentElement.lang = lang;
  }

  async function setLang(lang, options = {}){
    // fade out
    if(content){
      content.classList.remove('visible');
      content.classList.add('hidden');
      // wait for transition
      await new Promise(r => setTimeout(r, 280));
    }

    const translations = await loadTranslations(lang) || {};
    applyTranslations(translations);
    setButtons(lang);
    setHtmlLang(lang);
    saveLang(lang);

    // update URL (replace state) if requested
    if(options.updateURL){
      try{
        const u = new URL(window.location.href);
        u.searchParams.set('lang', lang);
        history.replaceState({}, '', u.toString());
      }catch(e){}
    }

    // fade in
    if(content){
      content.classList.remove('hidden');
      content.classList.add('visible');
    }
  }

  // attach click handlers to buttons
  langButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      setLang(lang, { updateURL: true });
    });
  });

  // also listen to clicks on links that include ?lang= in href (optional: set preference without reload)
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if(!a) return;
    try{
      const url = new URL(a.href, window.location.href);
      const q = url.searchParams.get('lang');
      if(q && url.pathname === window.location.pathname){
        // internal link with lang param — prevent navigation and switch language instead
        e.preventDefault();
        setLang(q, { updateURL: true });
      }
    }catch(e){}
  });

  // initial load
  document.addEventListener('DOMContentLoaded', async () => {
    // mark content initially hidden for smoother first paint
    if(content){
      content.classList.add('hidden');
    }
    const lang = detectDefault();
    await setLang(lang, { updateURL: false });
  });

})();
