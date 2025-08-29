// app.js — version robuste (FR)
// ===============================

class WishlistApp {
  constructor() {
    // selectors (doivent correspondre à ton HTML)
    this.gridWrap    = document.querySelector('#gridWrap');
    this.filterInput = document.querySelector('#filterInput');
    this.sortSelect  = document.querySelector('#sortSelect');
    this.perRow      = document.querySelector('#perRow');
    this.countdownEl = document.querySelector('#countdown');

    // sécurité si un élément manquant
    if (this.filterInput) this.filterInput.addEventListener('input', ()=>this.renderDebounced());
    if (this.sortSelect)  this.sortSelect.addEventListener('change', ()=>this.renderDebounced());
    if (this.perRow)      this.perRow.addEventListener('change', ()=>this.renderDebounced());

    this.gifts = [];
    this._renderTimeout = null;
    this.fetchData();
    this.startCountdown();
  }

  async fetchData() {
    try {
      const res = await fetch('gifts.json');
      if (!res.ok) throw new Error('Impossible de charger gifts.json (status ' + res.status + ')');
      let data = await res.json();

      // accepte soit un array, soit { items: [...] }
      if (!Array.isArray(data) && Array.isArray(data.items)) data = data.items;
      if (!Array.isArray(data)) throw new Error('gifts.json doit contenir un tableau');

      // garantir un id et normaliser les clés
      data.forEach((g,i)=>{
        g.id = g.id || ('g' + (i+1));
        // si tes images utilisent une clé différente, normalise ici
        g._img = g.chemin_image_rel || g.image || g.src || g._img || '';
      });

      this.gifts = data;
      console.info('Gifts loaded:', this.gifts.length);
      this.renderDebounced();
    } catch (err) {
      console.error(err);
      if (this.gridWrap) this.gridWrap.innerHTML = '<p class="muted">Impossible de charger gifts.json — vérifie le serveur local et le fichier.</p>';
    }
  }

  getFilteredSorted() {
    if (!Array.isArray(this.gifts)) return [];
    const q = (this.filterInput && this.filterInput.value) ? this.filterInput.value.trim().toLowerCase() : '';
    let out = this.gifts.filter(g=>{
      if (!q) return true;
      const nom = (g.nom||'').toString().toLowerCase();
      const cat = (g.categorie||'').toString().toLowerCase();
      return nom.includes(q) || cat.includes(q);
    });

    const s = (this.sortSelect && this.sortSelect.value) ? this.sortSelect.value : 'importance_desc';
    if (s === 'importance_desc') {
      const rank = { 'Haute':3, 'Moyen':2, 'Faible':1 };
      out.sort((a,b)=>(rank[b.importance]||0) - (rank[a.importance]||0));
    } else if (s === 'prix_asc') {
      out.sort((a,b)=>(Number(a.prix_fcfa)||0) - (Number(b.prix_fcfa)||0));
    } else if (s === 'prix_desc') {
      out.sort((a,b)=>(Number(b.prix_fcfa)||0) - (Number(a.prix_fcfa)||0));
    } else if (s === 'categorie') {
      out.sort((a,b)=>(''+(a.categorie||'')).localeCompare(b.categorie||''));
    }
    return out;
  }

  // debounce simple pour éviter des rendus qui se chevauchent
  renderDebounced(delay = 80) {
    if (this._renderTimeout) clearTimeout(this._renderTimeout);
    this._renderTimeout = setTimeout(()=>{ this._renderTimeout = null; this.render(); }, delay);
  }

  clearAnimations(){
    if (window.ScrollTrigger && ScrollTrigger.getAll) {
      ScrollTrigger.getAll().forEach(st=>st.kill());
    }
    if (window.gsap && gsap.killTweensOf) {
      gsap.killTweensOf('*');
    }
  }

  render() {
    if (!this.gridWrap) return;
    const perRow = parseInt((this.perRow && this.perRow.value) || 5, 10) || 5;
    let items = this.getFilteredSorted();

    // retirer doublons par id (évite les "cards fantômes" si des doublons dans le JSON)
    const seen = new Set();
    items = items.filter(it => {
      if (!it.id) it.id = 'g_' + Math.random().toString(36).slice(2,9);
      if (seen.has(it.id)) return false;
      seen.add(it.id);
      return true;
    });

    // debug rapide → tu peux commenter
    console.debug('Render items (unique):', items.length, items.map(i=>i._img || i.chemin_image_rel || i.image).slice(0,10));

    this.gridWrap.innerHTML = '';
    this.clearAnimations();

    for (let i=0; i<items.length; i+=perRow) {
      const slice = items.slice(i, i+perRow);
      const row = document.createElement('div');
      row.className = 'row ' + (perRow === 5 ? 'cols-5' : 'cols-2');

      slice.forEach(item => row.appendChild(this.createCard(item)));
      this.gridWrap.appendChild(row);

      // scroll-linked horizontal shift si GSAP dispo
      if (window.gsap && window.ScrollTrigger) {
        const dir = (i/perRow) % 2 === 0 ? 1 : -1;
        gsap.to(row, {
          xPercent: dir * 10,
          scrollTrigger: {
            trigger: row,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true
          }
        });
      }
    }

    // apparition animation si GSAP présent
    if (window.gsap) {
      gsap.from(this.gridWrap.querySelectorAll('.card'), {
        y: 40,
        opacity: 0,
        stagger: 0.06,
        duration: 0.5,
        ease: "power2.out"
      });
    }
  }

  createCard(item) {
    const card = document.createElement('div');
    card.className = 'card';
    card.tabIndex = 0;
    card.dataset.id = item.id;

    // IMG
    const imgWrap = document.createElement('div');
    imgWrap.className = 'img-wrap';
    const img = document.createElement('img');

    // résolution du chemin relatif vers une URL absolue (évite les erreurs de chemin)
    let imgSrc = (item._img || '').toString().trim();
    if (!imgSrc) imgSrc = 'images/placeholder.jpg';
    try {
      img.src = new URL(imgSrc, window.location.href).href;
    } catch (e) {
      img.src = imgSrc; // fallback brut
    }

    img.alt = this._escapeHtml(item.nom || 'Cadeau');
    img.loading = 'lazy';
    img.decoding = 'async';

    // onerror sécurisé — ne boucle pas
    img.addEventListener('error', function onErr() {
      img.removeEventListener('error', onErr);
      if (img.src && img.src.indexOf('placeholder.jpg') === -1) {
        img.src = 'images/placeholder.jpg';
      }
    });

    imgWrap.appendChild(img);
    card.appendChild(imgWrap);

    // INFO
    const info = document.createElement('div');
    info.className = 'info';

    const h3 = document.createElement('h3');
    h3.className = 'title';
    h3.innerText = item.nom || '';

    const pPrice = document.createElement('p');
    pPrice.className = 'price';
    pPrice.innerText = item.prix_fcfa ? Number(item.prix_fcfa).toLocaleString() + ' FCFA' : '';

    const pCat = document.createElement('p');
    pCat.className = 'cat';
    pCat.innerText = item.categorie || '';

    const a = document.createElement('a');
    a.className = 'btn';
    a.rel = 'noopener noreferrer';
    a.href = item.lien_produit || '';
    a.innerText = 'Voir';

    info.appendChild(h3);
    info.appendChild(pPrice);
    info.appendChild(pCat);
    card.appendChild(info);

    // hover animations (si GSAP dispo)
    card.addEventListener('mouseenter', ()=>{
      if (window.gsap) {
        gsap.to(card, {y:-8, scale:1.03, duration:0.28, ease:'power2.out'});
        const title = card.querySelector('.title');
        if (title) {
          title.classList.add('sheen');
          gsap.fromTo(title, {backgroundPositionX:'-200%'}, {backgroundPositionX:'200%', duration:1, ease:'power2.inOut'});
          gsap.fromTo(title, {opacity:0.85}, {opacity:1, duration:0.05, repeat:2, yoyo:true});
        }
      }
    });
    card.addEventListener('mouseleave', ()=>{
      if (window.gsap) gsap.to(card, {y:0, scale:1, duration:0.28, ease:'power2.out'});
    });

    return card;
  }

  _escapeHtml(str) {
    return (''+str).replace(/[&<>"']/g, function(m){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];
    });
  }

  startCountdown() {
    if (!this.countdownEl) return;
    const target = new Date(new Date().getFullYear(), 9, 20, 0,0,0); // 20 Oct
    const update = ()=>{
      const now = new Date();
      let diff = target - now;
      if (diff < 0) {
        this.countdownEl.textContent = "C'est le jour J 🎉";
        return;
      }
      const d = Math.floor(diff/(1000*60*60*24));
      const h = Math.floor((diff/(1000*60*60))%24);
      const m = Math.floor((diff/(1000*60))%60);
      const s = Math.floor((diff/1000)%60);
      this.countdownEl.innerHTML =
        `<span>${d}j</span> <span>${h}h</span> <span>${m}m</span> <span>${s}s</span>`;
    };
    update();
    if (this._countdownInterval) clearInterval(this._countdownInterval);
    this._countdownInterval = setInterval(update, 1000);
  }
}

// Lancer
document.addEventListener('DOMContentLoaded', ()=>{ window.app = new WishlistApp(); });

// accès clavier
document.addEventListener('keydown', (e)=>{
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const active = document.activeElement;
    if (active && active.classList && active.classList.contains('card')) {
      const cards = Array.from(document.querySelectorAll('.card'));
      const idx = cards.indexOf(active);
      if (idx !== -1) {
        const target = e.key === 'ArrowRight' ? cards[idx+1] : cards[idx-1];
        if (target) target.focus();
      }
    }
  }
});
