/*
 * Site du DITE : affichage des enseignants a partir de assets/data/enseignants.js.
 *
 * - pages/enseignants.html : construit une carte par enseignant dans #liste-enseignants.
 * - pages/profil.html?id=xxx : remplit la page de profil de l'enseignant dont l'id vaut xxx.
 *
 * Les donnees ne sont jamais inserees comme du HTML (textContent uniquement).
 * A charger apres assets/data/enseignants.js ; main.js applique ensuite les filtres.
 *
 * Langues : la langue est lue dans <html lang="...">. Sur les pages anglaises
 * (en/pages/), assets/data/enseignants-en.js fournit les champs traduits de chaque
 * enseignant ; un champ absent de la traduction reste en francais.
 */
(function () {
  'use strict';

  var LANGUE = (document.documentElement.lang || 'fr').slice(0, 2) === 'en' ? 'en' : 'fr';

  /* Textes de l'interface, par langue. */
  var TEXTES = {
    fr: {
      courriel: 'Courriel', telephone: 'Téléphone', site: 'Site web personnel',
      profilDe: 'Profil ', adresse: 'Adresse', bureau: 'Bureau et réception', contacts: 'Contacts',
      portraitDe: 'Portrait de ', exemple: "Profil d'exemple", voirProfil: 'Voir le profil ',
      profilsAffiches: ' profils affichés', depuis: ' · au DITE depuis ',
      titrePage: ' | Enseignants du DITE, ENS Yaoundé',
      description: function (p) { return 'Profil de ' + p.nom + (p.grade ? ', ' + p.grade.toLowerCase() : '') + ' au DITE de l\'ENS de Yaoundé : parcours, enseignements, recherche, publications et contacts.'; },
      presentation: 'Présentation', enseignements: 'Enseignements à l\'ENS', recherche: 'Domaines de recherche',
      domainesDept: 'Les domaines de recherche du département ', publications: 'Publications récentes',
      source: 'Source : ', pagePerso: 'page personnelle de l\'enseignant', tous: ' Tous les enseignants',
      exempleNote: ' Ce profil montre la mise en page ; il sera remplacé par les informations fournies par l\'enseignant.',
      introuvable: 'Profil introuvable', aucun: 'Aucun enseignant ne correspond à cette adresse.',
      inexistant: 'Ce profil n\'existe pas ou a été retiré. ', voirListe: 'Voir la liste des enseignants',
      guillemets: ['« ', ' »']
    },
    en: {
      courriel: 'Email', telephone: 'Phone', site: 'Personal website',
      profilDe: 'Profile on ', adresse: 'Address', bureau: 'Office and reception', contacts: 'Contacts',
      portraitDe: 'Portrait of ', exemple: 'Sample profile', voirProfil: 'View profile ',
      profilsAffiches: ' profiles shown', depuis: ' · at the DITE since ',
      titrePage: ' | DITE Faculty, ENS Yaoundé',
      description: function (p) { return 'Profile of ' + p.nom + (p.grade ? ', ' + p.grade.toLowerCase() : '') + ' at the DITE, ENS Yaoundé: background, courses, research, publications and contacts.'; },
      presentation: 'About', enseignements: 'Courses taught at the ENS', recherche: 'Research areas',
      domainesDept: 'The department\'s research areas ', publications: 'Recent publications',
      source: 'Source: ', pagePerso: 'personal page of the staff member', tous: ' All faculty',
      exempleNote: ' This profile shows the layout; it will be replaced by the information provided by the staff member.',
      introuvable: 'Profile not found', aucun: 'No staff member matches this address.',
      inexistant: 'This profile does not exist or has been removed. ', voirListe: 'See the list of faculty',
      guillemets: ['“', '”']
    }
  };
  var T = TEXTES[LANGUE];

  /* Donnees : en anglais, les champs traduits (enseignants-en.js) remplacent les champs francais. */
  var TRADUCTIONS = LANGUE === 'en' ? (window.DITE_ENSEIGNANTS_EN || {}) : {};
  var DONNEES = (window.DITE_ENSEIGNANTS || []).map(function (p) {
    var tr = TRADUCTIONS[p.id];
    if (!tr) { return p; }
    var fusion = {};
    Object.keys(p).forEach(function (k) { fusion[k] = p[k]; });
    Object.keys(tr).forEach(function (k) {
      var objet = tr[k] && typeof tr[k] === 'object' && !Array.isArray(tr[k]);
      if (objet && p[k] && typeof p[k] === 'object') {
        /* contacts, liens : seuls les champs traduits sont remplaces */
        fusion[k] = {};
        Object.keys(p[k]).forEach(function (c) { fusion[k][c] = p[k][c]; });
        Object.keys(tr[k]).forEach(function (c) { fusion[k][c] = tr[k][c]; });
      } else {
        fusion[k] = tr[k];
      }
    });
    return fusion;
  });

  /* Images : chemin calcule a partir de celui de ce script (assets/js/enseignants.js),
   * valable depuis pages/ comme depuis en/pages/. */
  var script = document.currentScript;
  var IMG = script ? script.src.replace(/js\/enseignants\.js(\?.*)?$/, 'img/') : '../assets/img/';

  var LIENS = [
    { cle: 'courriel', libelle: T.courriel, icone: 'bi-envelope', prefixe: 'mailto:' },
    { cle: 'telephone', libelle: T.telephone, icone: 'bi-telephone', prefixe: 'tel:' },
    { cle: 'site', libelle: T.site, icone: 'bi-globe2' },
    { cle: 'linkedin', libelle: T.profilDe + 'LinkedIn', icone: 'bi-linkedin' },
    { cle: 'scholar', libelle: T.profilDe + 'Google Scholar', image: 'icons/googlescholar.svg' },
    { cle: 'orcid', libelle: T.profilDe + 'ORCID', image: 'icons/orcid.svg' },
    { cle: 'researchgate', libelle: T.profilDe + 'ResearchGate', image: 'icons/researchgate.svg' },
    { cle: 'github', libelle: T.profilDe + 'GitHub', icone: 'bi-github' }
  ];

  /* Cree un element : el('p', {className: 'x'}, ['texte', autreElement]) */
  function el(tag, props, enfants) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'className' || k === 'textContent' || k === 'href' || k === 'src' || k === 'alt' || k === 'id') {
        n[k] = props[k];
      } else {
        n.setAttribute(k, props[k]);
      }
    });
    (enfants || []).forEach(function (e) {
      if (e === null || e === undefined) { return; }
      n.appendChild(typeof e === 'string' ? document.createTextNode(e) : e);
    });
    return n;
  }

  function icone(nom) { return el('i', { className: 'bi ' + nom, 'aria-hidden': 'true' }); }
  function nomComplet(p) { return (p.titre ? p.titre + ' ' : '') + p.nom; }
  var NA = '—'; /* information manquante */
  function aCompleter() { return el('p', { className: 'a-completer' }, [NA]); }

  function photo(p, classe) {
    if (p.photo) {
      return el('img', { className: classe || 'photo', src: IMG + 'enseignants/' + p.photo, width: '480', height: '360', alt: p.photo_alt || T.portraitDe + p.nom });
    }
    return el('div', { className: 'photo-vide' }, [icone('bi-person-fill')]);
  }

  function badgeExemple() {
    return el('p', { className: 'mb-2' }, [el('span', { className: 'badge-exemple' }, [T.exemple])]);
  }

  /* ---------- Cartes de la page Enseignants ---------- */
  function cartes(conteneur) {
    conteneur.textContent = '';
    DONNEES.forEach(function (p) {
      var tags = el('ul', { className: 'tags mb-3' }, (p.mots_cles_carte || []).slice(0, 3).map(function (m) {
        return el('li', { className: 'tag tag-recherche' }, [m]);
      }));
      var corps = el('div', { className: 'card-body p-3 d-flex flex-column' }, [
        p.exemple ? badgeExemple() : null,
        el('h3', { className: 'h5 mb-1' }, [el('a', { className: 'stretched-link', href: 'profil.html?id=' + encodeURIComponent(p.id) }, [nomComplet(p)])]),
        el('p', { className: 'grade small mb-2' }, [p.grade || NA]),
        tags,
        el('span', { className: 'lien-fleche mt-auto' }, [T.voirProfil, icone('bi-arrow-right')])
      ]);
      var carte = el('article', { className: 'card carte-enseignant carte-compacte card-lien h-100', id: p.id }, [photo(p), corps]);
      conteneur.appendChild(el('div', { className: 'col-sm-6 col-lg-4 col-xl-3', 'data-domaines': (p.domaines || []).join(' ') }, [carte]));
    });
    var compteur = document.querySelector('[data-filtre-compteur="' + conteneur.id + '"]');
    if (compteur) { compteur.textContent = DONNEES.length + T.profilsAffiches; }
  }

  /* ---------- Page de profil ---------- */
  function section(titre, contenu, premier) {
    return [el('h2', { className: 'titre-section' + (premier ? '' : ' mt-5') }, [titre])].concat(contenu);
  }

  function listeTags(valeurs, classe) {
    if (!valeurs || !valeurs.length) { return aCompleter(); }
    return el('ul', { className: 'tags mb-3' }, valeurs.map(function (v) { return el('li', { className: 'tag ' + classe }, [v]); }));
  }

  function profil(racine, p) {
    var liens = p.liens || {};
    var contacts = p.contacts || {};
    var valeurs = { courriel: contacts.courriel, telephone: contacts.telephone };
    Object.keys(liens).forEach(function (k) { valeurs[k] = liens[k]; });

    document.title = nomComplet(p) + T.titrePage;
    var meta = document.querySelector('meta[name="description"]');
    if (meta) { meta.setAttribute('content', T.description(p)); }
    document.getElementById('profil-fil').textContent = p.nom;
    document.getElementById('profil-titre').textContent = nomComplet(p);
    document.getElementById('profil-sous-titre').textContent = (p.grade_detail || NA) + (p.depuis ? T.depuis + p.depuis : '');

    /* Colonne de gauche : photo, liens, contacts */
    var icones = el('ul', { className: 'icones-contact' }, LIENS.filter(function (l) { return valeurs[l.cle]; }).map(function (l) {
      var cible = l.prefixe ? l.prefixe + valeurs[l.cle].replace(/\s/g, '') : valeurs[l.cle];
      var contenu = l.image ? el('img', { src: IMG + l.image, width: '17', height: '17', alt: '' }) : icone(l.icone);
      return el('li', {}, [el('a', { className: 'btn-icone', href: cible, 'aria-label': l.libelle }, [contenu])]);
    }));
    var dl = el('dl', { className: 'profil-contacts mb-0' });
    function ligne(terme, valeur, lien) {
      dl.appendChild(el('dt', {}, [terme]));
      dl.appendChild(valeur ? el('dd', {}, [lien ? el('a', { href: lien }, [valeur]) : valeur]) : el('dd', { className: 'a-completer' }, [NA]));
    }
    ligne(T.courriel, contacts.courriel, contacts.courriel ? 'mailto:' + contacts.courriel : '');
    ligne(T.telephone, contacts.telephone, contacts.telephone ? 'tel:' + contacts.telephone.replace(/\s/g, '') : '');
    ligne(T.adresse, contacts.adresse);
    ligne(T.bureau, contacts.bureau);
    if (liens.orcid) { ligne('ORCID', liens.orcid.replace('https://orcid.org/', ''), liens.orcid); }
    if (liens.dblp) { ligne('DBLP', liens.dblp.replace('https://', '').replace('.html', ''), liens.dblp); }

    var aside = el('aside', { className: 'col-lg-4', 'aria-labelledby': 'titre-contacts' }, [
      el('div', { className: 'card carte-enseignant profil-aside' }, [
        photo(p),
        el('div', { className: 'card-body p-4' }, [
          p.fonction ? el('p', { className: 'fonction' }, [p.fonction]) : null,
          icones.childNodes.length ? icones : null,
          el('h2', { className: 'h5', id: 'titre-contacts' }, [T.contacts]),
          dl
        ])
      ])
    ]);

    /* Colonne principale */
    var pubs = (p.publications || []).length ? el('ol', { className: 'publications ps-3' }, p.publications.map(function (pub) {
      return el('li', {}, [
        pub.auteurs + ', ' + T.guillemets[0] + pub.titre + T.guillemets[1] + ', ',
        el('em', {}, [pub.source]),
        ', ' + pub.annee + '. ',
        pub.lien ? el('a', { href: pub.lien }, [pub.lien.replace('https://doi.org/', 'doi:')]) : null
      ]);
    })) : aCompleter();

    var principal = el('div', { className: 'col-lg-8' }, [].concat(
      section(T.presentation, (p.presentation || []).length ? p.presentation.map(function (t) { return el('p', {}, [t]); }) : [aCompleter()], true),
      section(T.enseignements, [listeTags(p.enseignements, 'tag-enseigne')]),
      section(T.recherche, [listeTags(p.recherche, 'tag-recherche'),
        el('p', {}, [el('a', { className: 'lien-fleche', href: 'recherche.html#domaines' }, [T.domainesDept, icone('bi-arrow-right')])])]),
      section(T.publications, [pubs,
        p.note_publications ? el('p', { className: 'small text-secondary' }, [p.note_publications]) : null]),
      p.source ? [el('p', { className: 'sources' }, [T.source, el('a', { href: p.source }, [T.pagePerso]), '.'])] : [],
      [el('p', { className: 'mt-4 mb-0' }, [el('a', { className: 'btn btn-outline-primary', href: 'enseignants.html' }, [icone('bi-arrow-left'), T.tous])])]
    ));

    racine.textContent = '';
    if (p.exemple) {
      racine.appendChild(el('div', { className: 'alert alert-warning', role: 'note' }, [
        el('span', { className: 'badge-exemple me-1' }, [T.exemple]),
        T.exempleNote
      ]));
    }
    racine.appendChild(el('div', { className: 'row g-4 g-lg-5' }, [aside, principal]));
  }

  function introuvable(racine) {
    document.title = T.introuvable + T.titrePage;
    document.getElementById('profil-titre').textContent = T.introuvable;
    document.getElementById('profil-fil').textContent = T.introuvable;
    document.getElementById('profil-sous-titre').textContent = T.aucun;
    racine.textContent = '';
    racine.appendChild(el('p', {}, [T.inexistant,
      el('a', { href: 'enseignants.html' }, [T.voirListe]), '.']));
  }

  var liste = document.getElementById('liste-enseignants');
  if (liste) { cartes(liste); }

  var racine = document.getElementById('profil');
  if (racine) {
    var id = new URLSearchParams(window.location.search).get('id');
    var trouve = DONNEES.filter(function (p) { return p.id === id; })[0];
    if (trouve) { profil(racine, trouve); } else { introuvable(racine); }
  }
})();
