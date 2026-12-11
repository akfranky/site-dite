"""Uniformise les portraits des enseignants : detourage, cadrage identique, couleurs harmonisees, fond aux couleurs du site.

Usage (depuis le dossier du site) :
    python outils/uniformiser_portraits.py            # traite tous les portraits de la table SOURCES
    python outils/uniformiser_portraits.py kabo kwenti  # seulement ceux-la
    python outils/uniformiser_portraits.py --planche planche.jpg   # ecrit aussi une planche de controle

Pour chaque enseignant :
  1. le fond est supprime (rembg) ;
  2. le visage est detecte (OpenCV) puis la personne est mise a l'echelle et placee pour que
     tous les visages aient la meme taille et la meme position ;
  3. couleurs : balance des blancs, contraste et nettete corriges doucement ;
  4. la personne est posee sur un fond sable degrade, avec une ombre legere ;
  5. sortie WebP 720 x 540 (4:3, comme les attributs width/height 480 x 360 des balises) < 100 Ko.

Ajouter un enseignant : deposer la photo la plus grande possible dans outils/portraits-sources/
(ou google form/img/) et ajouter une ligne a SOURCES. Pour corriger un cadrage, regler
les valeurs facultatives "zoom" (taille du visage) et "dy" (decalage vertical, en part de la hauteur).

Necessite : pip install "rembg[cpu]" opencv-python-headless Pillow
(au premier lancement, rembg telecharge son modele, environ 170 Mo).
"""
import argparse
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from rembg import new_session, remove

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = os.path.join(RACINE, "assets", "img", "enseignants")

# id -> source (relative a la racine du site), reglages facultatifs
SOURCES = {
    "ebode-atangana": {"src": "google form/img/IMG_20251205_112832 - Desire Ebode.jpg"},
    "kabo": {"src": "google form/img/IMG_5502 - Alain Kabo.JPG"},
    "kameni": {"src": "google form/img/IMG-20261113-WA0134 - Kameni Eric Desiré.jpeg"},
    "kwenti": {"src": "google form/img/20261208_104748 - Professor Sir Michael N. Nkwenti.jpg"},
    "ngoumou": {"src": "outils/portraits-sources/ngoumou.png"},
    "fotso-fotue": {"src": "outils/portraits-sources/fotso-fotue.webp"},
    "fouda-ndjodo": {"src": "outils/portraits-sources/fouda-ndjodo.webp"},
    "ngnoulaye": {"src": "outils/portraits-sources/ngnoulaye.webp"},
    "tekouabou": {"src": "outils/portraits-sources/tekouabou.webp"},
}

L, H = 720, 540
ECART_YEUX = 0.155   # distance entre les yeux, en part de la hauteur de l'image
YEUX_Y = 0.40        # hauteur des yeux, en part de la hauteur
MODELE_VISAGE = os.path.join(RACINE, "outils", "portraits-sources", "face_detection_yunet_2023mar.onnx")
SABLE_CLAIR = (251, 248, 243)
SABLE_FONCE = (232, 220, 204)
MAX_KO = 100


def fond():
    """Degrade radial sable, plus clair derriere la tete."""
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    d = np.sqrt(((x - L / 2) / (L * 0.62)) ** 2 + ((y - H * 0.38) / (H * 0.85)) ** 2)
    t = np.clip(d, 0, 1)[..., None] ** 1.4
    c = np.array(SABLE_CLAIR, np.float32) * (1 - t) + np.array(SABLE_FONCE, np.float32) * t
    return Image.fromarray(c.astype(np.uint8), "RGB")


def visage(im):
    """Yeux du visage le plus grand : ((xg, yg), (xd, yd)) ou None (detecteur YuNet d'OpenCV)."""
    a = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)
    echelle = min(1.0, 1200 / max(a.shape[:2]))
    if echelle < 1:
        a = cv2.resize(a, None, fx=echelle, fy=echelle, interpolation=cv2.INTER_AREA)
    det = cv2.FaceDetectorYN.create(MODELE_VISAGE, "", (a.shape[1], a.shape[0]), 0.7)
    _, v = det.detect(a)
    if v is None or len(v) == 0:
        return None
    f = max(v, key=lambda r: r[2] * r[3])
    return (f[4] / echelle, f[5] / echelle), (f[6] / echelle, f[7] / echelle)


def couleurs(rgb, masque):
    """Balance des blancs (mondes gris limite) et contraste mesures sur la personne seulement."""
    a = np.asarray(rgb).astype(np.float32)
    m = np.asarray(masque) > 128
    pix = a[m]
    moy = pix.mean(axis=0)
    gain = np.clip(moy.mean() / moy, 0.92, 1.08)       # corrige les dominantes sans blanchir la peau
    gain = 1 + (gain - 1) * 0.6
    a = a * gain
    bas, haut = np.percentile(a[m], [0.7, 99.6])
    a = (a - bas) / max(haut - bas, 1) * 255
    a = np.clip(a, 0, 255).astype(np.uint8)
    out = Image.fromarray(a, "RGB")
    out = ImageEnhance.Color(out).enhance(1.06)
    return out


def traiter(ident, conf, session):
    src = os.path.join(RACINE, conf["src"])
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    if max(im.size) > 2400:                             # inutile de detourer en 5000 px
        im.thumbnail((2400, 2400), Image.LANCZOS)

    yeux = visage(im)
    rgba = remove(im, session=session, post_process_mask=True)
    alpha = rgba.getchannel("A")
    if yeux is None:
        print(f"{ident} : aucun visage detecte, cadrage sur la silhouette")
        x0, y0, x1, y1 = alpha.getbbox()
        lg = (x1 - x0) * 0.12
        yeux = ((x0 + x1) / 2 - lg / 2, y0 + lg * 2.2), ((x0 + x1) / 2 + lg / 2, y0 + lg * 2.2)
    (xg, yg), (xd, yd) = yeux
    ecart = float(np.hypot(xd - xg, yd - yg))
    cx, cy = (xg + xd) / 2, (yg + yd) / 2

    rgb = couleurs(rgba.convert("RGB"), alpha)

    k = ECART_YEUX * conf.get("zoom", 1.0) * H / ecart
    nl, nh = round(im.width * k), round(im.height * k)
    rgb = rgb.resize((nl, nh), Image.LANCZOS)
    alpha = alpha.resize((nl, nh), Image.LANCZOS)
    if k > 1.2:                                         # source petite : un peu de nettete en plus
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2))
    else:
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=45, threshold=3))

    ox = round(L / 2 - cx * k + conf.get("dx", 0) * L)
    oy = round(H * (YEUX_Y + conf.get("dy", 0)) - cy * k)

    # La ou la photo d'origine coupe la personne (bas, cotes, ou bas du buste plus haut que
    # le cadre), on la fait disparaitre en fondu plutot que de laisser un bord net
    am = np.asarray(alpha).astype(np.float32)
    hf = round(0.14 * H)
    n = np.ones_like(am)
    lig, col = np.arange(nh)[:, None], np.arange(nl)[None, :]
    bas = alpha.getbbox()[3]
    if bas + oy < H or (am[-2:, :] > 128).mean() > 0.02:
        n *= np.clip((bas - lig) / hf, 0, 1)
    if (am[:, :2] > 128).mean() > 0.02 and ox > -hf:
        n *= np.clip(col / hf, 0, 1)
    if (am[:, -2:] > 128).mean() > 0.02 and ox + nl < L + hf:
        n *= np.clip((nl - 1 - col) / hf, 0, 1)
    alpha = Image.fromarray((am * n).astype(np.uint8), "L")

    toile = fond()
    calque_a = Image.new("L", (L, H), 0)
    calque_a.paste(alpha, (ox, oy))
    calque = Image.new("RGB", (L, H))
    calque.paste(rgb, (ox, oy))

    ombre = calque_a.filter(ImageFilter.GaussianBlur(14)).point(lambda p: p * 0.22)
    decale = Image.new("L", (L, H), 0)
    decale.paste(ombre, (6, 8))
    ombre = decale
    toile = Image.composite(Image.new("RGB", (L, H), (120, 95, 75)), toile, ombre)
    calque_a = calque_a.filter(ImageFilter.GaussianBlur(0.6))   # bords adoucis
    toile = Image.composite(calque, toile, calque_a)

    dest = os.path.join(SORTIE, ident + ".webp")
    q = 86
    while True:
        toile.save(dest, "WEBP", quality=q, method=6)
        ko = os.path.getsize(dest) / 1024
        if ko <= MAX_KO or q <= 50:
            break
        q -= 4
    print(f"{ident} : {dest} ({ko:.0f} Ko, qualite {q}, echelle x{k:.2f})")
    return toile


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("ids", nargs="*")
    p.add_argument("--planche")
    a = p.parse_args()
    ids = a.ids or list(SOURCES)
    inconnus = [i for i in ids if i not in SOURCES]
    if inconnus:
        print("Inconnus :", ", ".join(inconnus))
        return 1
    session = new_session("isnet-general-use")
    images = [traiter(i, SOURCES[i], session) for i in ids]
    if a.planche:
        n = 3
        pl = Image.new("RGB", (n * 360, ((len(images) + n - 1) // n) * 270), "white")
        for j, im in enumerate(images):
            pl.paste(im.resize((360, 270), Image.LANCZOS), ((j % n) * 360, (j // n) * 270))
        pl.save(a.planche, quality=90)
    return 0


if __name__ == "__main__":
    sys.exit(main())
