# Editor SVG

Editor de grafică vectorială care rulează în browser, construit cu elementul **SVG**, în stilul Google Drawings.
Proiect realizat la disciplina **Multimedia** (ASE București), tema 6.

![Captură de ecran a editorului](media/captura.png)

## Funcționalități

- **Forme de bază:** linie, elipsă și dreptunghi, desenate prin tragere cu mouse-ul
- **Proprietăți:** culoarea și grosimea liniei, culoarea de umplere
- **Selecție:** click pe o formă pentru a o selecta, apoi poate fi modificată sau ștearsă
- **Mutare:** formele selectate se mută prin tragere cu mouse-ul
- **Căi:** desenare punct cu punct, cu editarea ulterioară a punctelor
- **Undo:** anularea ultimelor 20 de operații (butonul Anulează sau Ctrl+Z)
- **Export:** imagine PNG sau JPEG și fișier SVG
- **Salvare automată:** desenul este păstrat în `localStorage` și reîncărcat la pornire

## Tehnologii

HTML, CSS și JavaScript simplu, fără biblioteci externe.

## Cum se rulează

Descarcă proiectul și deschide fișierul `6_1078_Dorcea_Alesia_Maria.html` în browser.

## Utilizare

| Acțiune | Cum |
|---|---|
| Desenare formă | alege Linie, Elipsă sau Dreptunghi, apoi apasă pe suprafață și trage |
| Desenare cale | alege Cale, click pentru fiecare punct, dublu-click sau Enter pentru a termina |
| Selecție și mutare | alege Selecție, click pe o formă și trage |
| Editare puncte cale | selectează o cale și trage punctele albastre |
| Ștergere | Delete sau butonul Șterge |
| Anulare | Ctrl+Z sau butonul Anulează |

## Autor

Dorcea Alesia Maria
