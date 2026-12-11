"""Recopie l'en-tete et le pied de page communs dans toutes les pages du site.

Usage (depuis le dossier du site) :
    python outils/synchroniser_gabarit.py

Outil FACULTATIF : le site fonctionne sans lui. Il evite seulement de recopier
a la main une modification du menu ou du pied de page dans les onze pages.

- Modeles : outils/gabarit/entete.html et outils/gabarit/pied.html
- Dans chaque page, le contenu situe entre les commentaires
  <!-- ENTETE --> ... <!-- /ENTETE --> et <!-- PIED --> ... <!-- /PIED -->
  est remplace par le modele.
- Deux langues : les pages francaises (index.html, 404.html, pages/) utilisent
  outils/gabarit/ ; les pages anglaises (en/index.html, en/pages/) utilisent
  outils/gabarit/en/.
- Dans le modele :
    {{racine}}     chemin vers la racine du site (assets/, lib/) ;
    {{langue}}     chemin vers l'accueil de la langue de la page (index.html) ;
    {{pages}}      chemin vers le dossier pages/ de cette langue ;
    {{traduction}} la meme page dans l'autre langue (accueil de l'autre langue
                   si elle n'existe pas, par exemple pour 404.html).
- La page active du menu est lue dans l'attribut data-page de <body>.
  Dans le modele, {{actif a b}} devient " active" et {{courant a b}} devient
  ' aria-current="page"' quand data-page vaut a ou b.
"""
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
GABARIT = RACINE / "outils" / "gabarit"


def remplir(modele: str, page: str, chemins: dict) -> str:
    def actif(m):
        return " active" if page in m.group(1).split() else ""

    def courant(m):
        return ' aria-current="page"' if page in m.group(1).split() else ""

    for cle, valeur in chemins.items():
        modele = modele.replace("{{" + cle + "}}", valeur)
    modele = re.sub(r"\{\{actif ([^}]+)\}\}", actif, modele)
    return re.sub(r"\{\{courant ([^}]+)\}\}", courant, modele)


def chemins(fichier: pathlib.Path) -> dict:
    """Chemins relatifs propres a une page (voir la documentation du module)."""
    rel = fichier.relative_to(RACINE).as_posix()
    anglais = rel.startswith("en/")
    dans_pages = fichier.parent.name == "pages"
    rel_langue = rel[3:] if anglais else rel          # ex. pages/cursus.html
    autre = rel_langue if anglais else "en/" + rel_langue
    if not (RACINE / autre).exists():
        autre = "index.html" if anglais else "en/index.html"
    profondeur = rel.count("/")
    vers_racine = "../" * profondeur
    return {
        "racine": vers_racine,
        "langue": "../" if dans_pages else "",
        "pages": "" if dans_pages else "pages/",
        "traduction": vers_racine + autre,
    }


def main() -> int:
    modeles = {}
    for langue, dossier in (("fr", GABARIT), ("en", GABARIT / "en")):
        modeles[langue] = (
            (dossier / "entete.html").read_text(encoding="utf-8").strip("\n"),
            (dossier / "pied.html").read_text(encoding="utf-8").strip("\n"),
        )
    fichiers = (sorted(RACINE.glob("*.html")) + sorted((RACINE / "pages").glob("*.html"))
                + sorted((RACINE / "en").glob("*.html")) + sorted((RACINE / "en" / "pages").glob("*.html")))
    modifiees = 0
    for fichier in fichiers:
        langue = "en" if fichier.relative_to(RACINE).as_posix().startswith("en/") else "fr"
        entete, pied = modeles[langue]
        texte = fichier.read_text(encoding="utf-8")
        m = re.search(r'<body[^>]*\sdata-page="([^"]+)"', texte)
        if not m:
            print(f"ignore (pas de data-page sur <body>) : {fichier.name}")
            continue
        page = m.group(1)
        valeurs = chemins(fichier)
        nouveau = texte
        for nom, modele in (("ENTETE", entete), ("PIED", pied)):
            motif = re.compile(rf"(<!-- {nom} -->)\r?\n.*?(<!-- /{nom} -->)", re.S)
            if not motif.search(nouveau):
                print(f"marqueurs {nom} absents : {fichier.name}")
                continue
            nouveau = motif.sub(
                lambda mm: mm.group(1) + "\n" + remplir(modele, page, valeurs) + "\n" + mm.group(2), nouveau)
        if nouveau != texte:
            fichier.write_text(nouveau, encoding="utf-8", newline="\n")
            modifiees += 1
            print(f"mise a jour : {fichier.relative_to(RACINE).as_posix()}")
    print(f"{modifiees} page(s) modifiee(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
