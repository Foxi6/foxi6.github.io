// Site d'Academy : la suite du téléchargement, et le lecteur des schémas animés.
{
  // Une fois le fichier demandé, la page montre comment l'ouvrir.
  for (const lien of document.querySelectorAll('[data-telecharger]')) {
    lien.addEventListener('click', () => {
      document.querySelector('.lance').textContent = 'Le téléchargement a commencé. Si votre navigateur hésite devant ce fichier peu connu, choisissez de le conserver.';
      setTimeout(() => document.querySelector('#installer').scrollIntoView(), 300);
    });
  }

  // Les schémas animés sont les fichiers de l'app (Lottie, écrits par tool/schemas/film.js) :
  // des formes et des textes qui bougent en ligne droite d'une image clé à la suivante.
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const creer = (nom, attributs, parent) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', nom);
    for (const [cle, valeur] of Object.entries(attributs)) {
      // La protection de la page (index.html) refuse un attribut « style » écrit en texte.
      if (cle === 'style') element.style.cssText = valeur;
      else element.setAttribute(cle, valeur);
    }
    parent?.append(element);
    return element;
  };
  const couleur = (c) => `rgb(${c.slice(0, 3).map((v) => Math.round(v * 255))})`;

  // Valeurs d'une propriété à l'image [t].
  const valeur = ({ a, k }, t) => {
    if (!a) return [k].flat();
    const n = k.findLastIndex((cle) => cle.t <= t), de = k[Math.max(n, 0)], vers = k[n + 1];
    if (n < 0 || !vers) return de.s;
    return de.s.map((v, i) => v + ((vers.s[i] - v) * (t - de.t)) / (vers.t - de.t));
  };
  const place = ({ p, r, s }, t) => `translate(${valeur(p, t).slice(0, 2)}) rotate(${valeur(r, t)}) scale(${valeur(s, t).slice(0, 2).map((v) => v / 100)})`;

  const contour = ({ v, i, o, c }) => {
    const vers = (a, b) => `C${v[a][0] + o[a][0]},${v[a][1] + o[a][1]} ${v[b][0] + i[b][0]},${v[b][1] + i[b][1]} ${v[b]}`;
    return `M${v[0]}${v.slice(1).map((_, n) => vers(n, n + 1)).join('')}${c ? `${vers(v.length - 1, 0)}Z` : ''}`;
  };

  // Un groupe de formes. Les traits qui se dessinent peu à peu sont notés dans [traits].
  const groupe = (contenu, parent, traits) => {
    const trouve = (type) => contenu.find((forme) => forme.ty === type);
    const g = creer('g', { transform: place(trouve('tr'), 0) }, parent), trait = trouve('st'), fond = trouve('fl'), dessin = trouve('tm');
    const style = { fill: fond ? couleur(fond.c.k) : 'none', 'fill-opacity': fond ? fond.o.k / 100 : 1 };
    if (trait) {
      Object.assign(style, { stroke: couleur(trait.c.k), 'stroke-opacity': trait.o.k / 100, 'stroke-width': trait.w.k, 'stroke-linecap': trait.lc === 2 ? 'round' : 'butt', 'stroke-linejoin': trait.lj === 2 ? 'round' : 'miter' });
      if (trait.d) Object.assign(style, { 'stroke-dasharray': `${trait.d[0].v.k} ${trait.d[1].v.k}`, 'stroke-dashoffset': trait.d[2]?.v.k ?? 0 });
    }
    // Lottie range les formes de la plus haute à la plus basse, SVG fait l'inverse.
    for (const forme of [...contenu].reverse()) {
      if (forme.ty === 'gr') groupe(forme.it, g, traits);
      else if (forme.ty === 'sh') {
        const e = creer('path', { d: contour(forme.ks.k), ...style, ...(dessin && { pathLength: 1 }) }, g);
        if (dessin) traits.push([e, dessin.e]);
      } else if (forme.ty === 'el') {
        const [[cx, cy], [l, h]] = [forme.p.k, forme.s.k];
        creer('ellipse', { cx, cy, rx: l / 2, ry: h / 2, ...style }, g);
      } else if (forme.ty === 'rc') {
        const [[cx, cy], [width, height]] = [forme.p.k, forme.s.k];
        creer('rect', { x: cx - width / 2, y: cy - height / 2, width, height, rx: forme.r.k, ...style }, g);
      }
    }
  };

  const ouvrir = async (cadre) => {
    const film = await (await fetch(cadre.dataset.film)).json();
    const dessin = creer('svg', { viewBox: `0 0 ${film.w} ${film.h}`, 'aria-hidden': true }), traits = [], couches = [];
    for (const { ks, shapes, t: texte } of [...film.layers].reverse()) {
      const g = creer('g', {}, dessin);
      couches.push([g, ks]);
      for (const forme of [...(shapes ?? [])].reverse()) groupe(forme.it, g, traits);
      if (texte) {
        const { t, f, s, j, tr, fc } = texte.d.k[0].s;
        creer('text', { fill: couleur(fc), 'text-anchor': ['start', 'end', 'middle'][j], style: `font:${s}px ${f.includes('Mono') ? '"Plex Mono",monospace' : '"Plex Sans",sans-serif'};letter-spacing:${tr / 1000}em` }, g).textContent = t;
      }
    }
    const montrer = (t) => {
      for (const [g, ks] of couches) {
        g.setAttribute('transform', place(ks, t));
        g.setAttribute('opacity', valeur(ks.o, t) / 100);
      }
      for (const [trait, fin] of traits) {
        const part = valeur(fin, t) / 100;
        trait.setAttribute('stroke-dasharray', `${part} 2`);
        trait.setAttribute('visibility', part ? 'visible' : 'hidden');
      }
      duree.style.transform = `scaleX(${t / film.op})`;
    };

    const barre = document.createElement('div');
    barre.className = 'commandes';
    barre.innerHTML = '<button type="button"><svg width="12" height="14" fill="currentColor" aria-hidden="true"><path/></svg></button><span class="duree"><i></i></span>';
    const [bouton, icone, duree] = ['button', 'path', 'i'].map((quoi) => barre.querySelector(quoi));

    // Il ne tourne que s'il est à l'écran, et s'arrête dès qu'on le demande.
    let image = calme ? film.op * 0.84 : 0, voulu = !calme, visible = false, avant = 0;
    const avancer = (maintenant) => {
      if (!voulu || !visible) return void (avant = 0);
      if (avant) image = (image + ((maintenant - avant) * film.fr) / 1000) % film.op;
      avant = maintenant;
      montrer(image);
      requestAnimationFrame(avancer);
    };
    const reprendre = () => { if (!avant) requestAnimationFrame(avancer); };
    const annoncer = () => {
      bouton.setAttribute('aria-label', voulu ? 'Mettre en pause' : 'Lire');
      icone.setAttribute('d', voulu ? 'M1 1h3.5v12H1zM7.5 1H11v12H7.5z' : 'M1 1l10 6-10 6z');
    };
    bouton.addEventListener('click', () => { voulu = !voulu; annoncer(); reprendre(); });
    new IntersectionObserver(([{ isIntersecting }]) => { visible = isIntersecting; reprendre(); }).observe(cadre);

    annoncer();
    montrer(image);
    cadre.append(dessin);
    cadre.after(barre);
  };

  for (const cadre of document.querySelectorAll('[data-film]')) ouvrir(cadre).catch(() => cadre.parentElement.remove());
}
