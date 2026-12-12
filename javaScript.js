// Constanta svgns : contine namespace-ul svg, necesar pentru crearea elementelor svg si pentru utilizarea mai usoara in cod
const svgns = "http://www.w3.org/2000/svg";

//Numarul maxim de operatii care pot fi anulate
const NUMAR_MAXIM_OPERATII = 20;

//Cheia sub care desenul este salvat in localStorage
const CHEIE_SALVARE = "editorSvg_desen";

//Elementele paginii cu care lucram , editor si grupurile din el (prin id) si butoanele instrumentelor (prin clasa)
const editor = document.getElementById("editor");
const desen = document.getElementById("desen");
const puncteControl = document.getElementById("puncteControl");
const butoaneInstrumente = document.querySelectorAll(".buton-instrument");

//Controalele pentru culoarea si grosimea liniei
const inputCuloareLinie = document.getElementById("culoareLinie");
const inputGrosimeLinie = document.getElementById("grosimeLinie");
const textValoareGrosime = document.getElementById("valoareGrosime");

//Controalele pentru umplere
const inputUmplere = document.getElementById("areUmplere");
const inputCuloareUmplere = document.getElementById("culoareUmplere");

//Butoanele de actiuni si de salvare
const butonSterge = document.getElementById("butonSterge");
const butonAnuleaza = document.getElementById("butonAnuleaza");
const butonDesenNou = document.getElementById("butonDesenNou");
const selectFormatExport = document.getElementById("formatExport");
const butonExport = document.getElementById("butonExport");
const butonSalvareSvg = document.getElementById("butonSalvareSvg");

//Butonul de ajutor si panoul cu indicatii
const butonAjutor = document.getElementById("butonAjutor");
const panouIndicatii = document.getElementById("panouIndicatii");

//Variabilele modificabile, ele mentin starea editorului
let instrumentCurent = "linie";
let elementCurent = null; //forma desenata acum (linie, elipsa, dreptunghi); null daca nu se deseneaza
let xStart = 0; //punctul in care a fost apasat mouse-ul
let yStart = 0;

let caleCurenta = null; //calea desenata acum; null daca nu se deseneaza o cale
let elementSelectat = null; //forma selectata; null daca nu e nimic selectat
let seMuta = false; //true cat timp forma selectata este trasa cu mouse-ul
let ultimaPozitie = null; //ultima pozitie a mouse-ului in timpul mutarii
let indexPunctEditat = -1; //indexul punctului de cale tras cu mouse-ul; -1 daca nu se editeaza niciun punct

let istoric = []; //starile anterioare ale desenului, pentru anulare (undo)
let ultimaStare = ""; //starea desenului dupa ultima operatie



//FUNCTII

//Creeaza o forma noua, de dimensiune zero, in punctul (x, y)
//tip poate fi "linie", "elipsa", "dreptunghi" sau "cale"; returneaza forma creata
function creeazaElement(tip, x, y) {
    let element;

    //Alegem ce element SVG cream in functie de instrumentul ales
    switch (tip) {
        case "linie":
            element = document.createElementNS(svgns, "line");
            //La inceput ambele capete ale liniei sunt in acelasi punct
            element.setAttribute("x1", x);
            element.setAttribute("y1", y);
            element.setAttribute("x2", x);
            element.setAttribute("y2", y);
            break;

        case "elipsa":
            element = document.createElementNS(svgns, "ellipse");
            //Centrul in punctul apasat, razele pornesc de la zero
            element.setAttribute("cx", x);
            element.setAttribute("cy", y);
            element.setAttribute("rx", 0);
            element.setAttribute("ry", 0);
            break;

        case "dreptunghi":
            element = document.createElementNS(svgns, "rect");
            //Coltul stanga-sus in punctul apasat, latimea si inaltimea pornesc de la zero
            element.setAttribute("x", x);
            element.setAttribute("y", y);
            element.setAttribute("width", 0);
            element.setAttribute("height", 0);
            break;

        case "cale":
            element = document.createElementNS(svgns, "path");
            //Primul punct este fix, al doilea este punctul care urmareste mouse-ul
            scriePuncte(element, [{ x: x, y: y }, { x: x, y: y }]);
            break;
    }

    //Atribute comune tuturor formelor: culoarea si grosimea alese de utilizator
    element.setAttribute("stroke", inputCuloareLinie.value);
    element.setAttribute("stroke-width", inputGrosimeLinie.value);
    //Linia nu are interior, deci nu are umplere
    if (tip === "linie") {
        element.setAttribute("fill", "none");
    } else {
        element.setAttribute("fill", valoareUmplere());
    }

    return element;
}

//Modifica dimensiunea formei in functie de pozitia curenta a mouse-ului (x, y)
function actualizeazaElement(element, tip, x, y) {
    switch (tip) {
        case "linie":
            //Primul capat ramane pe loc, al doilea urmareste mouse-ul
            element.setAttribute("x2", x);
            element.setAttribute("y2", y);
            break;

        case "elipsa":
            //Elipsa este incadrata intre punctul de start si mouse
            //Centrul este la mijloc, razele sunt jumatate din distanta
            element.setAttribute("cx", (xStart + x) / 2);
            element.setAttribute("cy", (yStart + y) / 2);
            element.setAttribute("rx", Math.abs(x - xStart) / 2);
            element.setAttribute("ry", Math.abs(y - yStart) / 2);
            break;

        case "dreptunghi":
            //Latimea si inaltimea nu pot fi negative
            //Math.min da coltul stanga-sus, Math.abs da distanta fara semn
            element.setAttribute("x", Math.min(xStart, x));
            element.setAttribute("y", Math.min(yStart, y));
            element.setAttribute("width", Math.abs(x - xStart));
            element.setAttribute("height", Math.abs(y - yStart));
            break;
    }
}

//Calculeaza pozitia mouse-ului fata de coltul stanga-sus al suprafetei de desen
//Primeste evenimentul de mouse si returneaza coordonatele x si y din SVG
function coordonateMouse(e) {
    //Pozitia si dimensiunea SVG-ului pe ecran
    const dreptunghiEditor = editor.getBoundingClientRect();

    //Scadem marginea SVG-ului din pozitia mouse-ului din fereastra
    return {
        x: e.clientX - dreptunghiEditor.left,
        y: e.clientY - dreptunghiEditor.top
    };
}

//Returneaza valoarea pentru atributul fill: culoarea aleasa daca e bifata umplerea, altfel "none"
function valoareUmplere() {
    if (inputUmplere.checked) {
        return inputCuloareUmplere.value;
    }
    return "none";
}



//FUNCTII PENTRU CAI

//Citeste punctele unei cai din atributul "d" (de forma "M x y L x y L x y ...")
//Returneaza un vector de obiecte {x, y}
function citestePuncte(cale) {
    //Inlocuim literele M si L cu spatii si impartim textul in numere
    const valori = cale.getAttribute("d").replace(/[ML]/g, " ").trim().split(/\s+/);

    const puncte = [];
    //Numerele vin in perechi: x, y
    for (let i = 0; i < valori.length; i += 2) {
        puncte.push({ x: Number(valori[i]), y: Number(valori[i + 1]) });
    }
    return puncte;
}

//Scrie punctele in atributul "d" al caii: primul punct cu M (muta), restul cu L (linie pana la)
function scriePuncte(cale, puncte) {
    let d = "";
    for (let i = 0; i < puncte.length; i++) {
        if (i === 0) {
            d = d + "M " + puncte[i].x + " " + puncte[i].y;
        } else {
            d = d + " L " + puncte[i].x + " " + puncte[i].y;
        }
    }
    cale.setAttribute("d", d);
}

//Termina desenarea caii curente
function finalizeazaCale() {
    if (caleCurenta === null) {
        return;
    }

    const puncte = citestePuncte(caleCurenta);
    //Scoatem ultimul punct, cel care urmarea mouse-ul
    puncte.pop();
    //La dublu-click ultimul punct este adaugat de doua ori; scoatem punctele repetate de la final
    while (puncte.length >= 2 &&
        puncte[puncte.length - 1].x === puncte[puncte.length - 2].x &&
        puncte[puncte.length - 1].y === puncte[puncte.length - 2].y) {
        puncte.pop();
    }

    //O cale are nevoie de cel putin doua puncte; altfel o stergem
    if (puncte.length < 2) {
        caleCurenta.remove();
    } else {
        scriePuncte(caleCurenta, puncte);
        inregistreazaOperatie();
    }

    caleCurenta = null;
}

//Deseneaza cate un cerc pentru fiecare punct al caii selectate, ca punctele sa poata fi trase cu mouse-ul
function afiseazaPuncteControl() {
    //Stergem cercurile vechi
    puncteControl.replaceChildren();

    //Punctele apar doar daca forma selectata este o cale
    if (elementSelectat === null || elementSelectat.tagName !== "path") {
        return;
    }

    const puncte = citestePuncte(elementSelectat);
    for (let i = 0; i < puncte.length; i++) {
        const cerc = document.createElementNS(svgns, "circle");
        cerc.setAttribute("cx", puncte[i].x);
        cerc.setAttribute("cy", puncte[i].y);
        cerc.setAttribute("r", 5);
        cerc.classList.add("punct-control");
        //Retinem al catelea punct este, ca sa stim ce punct modificam cand e tras
        cerc.dataset.index = i;
        puncteControl.appendChild(cerc);
    }
}



//FUNCTII PENTRU SELECTIE, MODIFICARE, STERGERE SI MUTARE

//Selecteaza o forma si afiseaza proprietatile ei in controale
function selecteazaElement(element) {
    //Scoatem selectia de pe forma selectata anterior
    deselecteazaElement();

    elementSelectat = element;
    elementSelectat.classList.add("selectat");

    //Controalele arata culoarea si grosimea formei selectate
    inputCuloareLinie.value = element.getAttribute("stroke");
    inputGrosimeLinie.value = element.getAttribute("stroke-width");
    textValoareGrosime.textContent = inputGrosimeLinie.value + " px";

    //Controalele arata umplerea formei selectate
    const umplere = element.getAttribute("fill");
    if (umplere === "none") {
        inputUmplere.checked = false;
    } else {
        inputUmplere.checked = true;
        inputCuloareUmplere.value = umplere;
    }

    butonSterge.disabled = false;
    afiseazaPuncteControl();
}

//Anuleaza selectia curenta
function deselecteazaElement() {
    if (elementSelectat !== null) {
        //Formele nu au alta clasa, asa ca stergem tot atributul (classList.remove ar lasa class="")
        elementSelectat.removeAttribute("class");
        elementSelectat = null;
    }
    butonSterge.disabled = true;
    puncteControl.replaceChildren();
}

//Sterge forma selectata
function stergeElementSelectat() {
    if (elementSelectat === null) {
        return;
    }
    elementSelectat.remove();
    deselecteazaElement();
    inregistreazaOperatie();
}

//Muta o forma cu dx pixeli pe orizontala si dy pixeli pe verticala
//Fiecare tip de forma are alte atribute pentru pozitie
function mutaElement(element, dx, dy) {
    switch (element.tagName) {
        case "line":
            //Mutam ambele capete
            element.setAttribute("x1", Number(element.getAttribute("x1")) + dx);
            element.setAttribute("y1", Number(element.getAttribute("y1")) + dy);
            element.setAttribute("x2", Number(element.getAttribute("x2")) + dx);
            element.setAttribute("y2", Number(element.getAttribute("y2")) + dy);
            break;

        case "ellipse":
            //Mutam centrul
            element.setAttribute("cx", Number(element.getAttribute("cx")) + dx);
            element.setAttribute("cy", Number(element.getAttribute("cy")) + dy);
            break;

        case "rect":
            //Mutam coltul stanga-sus
            element.setAttribute("x", Number(element.getAttribute("x")) + dx);
            element.setAttribute("y", Number(element.getAttribute("y")) + dy);
            break;

        case "path":
            //Mutam fiecare punct al caii
            const puncte = citestePuncte(element);
            for (let i = 0; i < puncte.length; i++) {
                puncte[i].x = puncte[i].x + dx;
                puncte[i].y = puncte[i].y + dy;
            }
            scriePuncte(element, puncte);
            break;
    }
}



//FUNCTII PENTRU ANULARE (UNDO) SI SALVARE AUTOMATA

//Returneaza continutul desenului ca text, fara marcajul de selectie
function continutDesen() {
    //Lucram pe o copie, ca forma selectata sa ramana selectata pe ecran
    const copie = desen.cloneNode(true);
    const selectate = copie.querySelectorAll(".selectat");
    for (let i = 0; i < selectate.length; i++) {
        selectate[i].removeAttribute("class");
    }
    return copie.innerHTML;
}

//Se apeleaza dupa fiecare operatie terminata (desenare, mutare, modificare, stergere)
//Retine starea dinainte in istoric si salveaza desenul in localStorage
function inregistreazaOperatie() {
    const stareNoua = continutDesen();
    //Daca desenul nu s-a schimbat, nu avem ce inregistra
    if (stareNoua === ultimaStare) {
        return;
    }

    istoric.push(ultimaStare);
    //Pastram doar ultimele NUMAR_MAXIM_OPERATII stari; shift scoate cea mai veche
    if (istoric.length > NUMAR_MAXIM_OPERATII) {
        istoric.shift();
    }
    ultimaStare = stareNoua;

    salveazaDesen();
    butonAnuleaza.disabled = false;
}

//Anuleaza ultima operatie: desenul revine la starea dinaintea ei
function anuleazaOperatie() {
    if (istoric.length === 0) {
        return;
    }

    deselecteazaElement();
    ultimaStare = istoric.pop();
    desen.innerHTML = ultimaStare;

    salveazaDesen();
    butonAnuleaza.disabled = istoric.length === 0;
}

//Salveaza desenul curent in localStorage
function salveazaDesen() {
    localStorage.setItem(CHEIE_SALVARE, ultimaStare);
}

//La pornire, reincarca desenul salvat (daca exista)
function incarcaDesen() {
    const desenSalvat = localStorage.getItem(CHEIE_SALVARE);
    if (desenSalvat !== null) {
        desen.innerHTML = desenSalvat;
    }
    ultimaStare = continutDesen();
}



//FUNCTII PENTRU EXPORT

//Construieste textul unui fisier SVG cu desenul curent, pe fundal alb
function creeazaTextSvg() {
    const latime = editor.getAttribute("width");
    const inaltime = editor.getAttribute("height");

    return '<svg xmlns="' + svgns + '" width="' + latime + '" height="' + inaltime + '">' +
        '<rect width="100%" height="100%" fill="white"/>' +
        continutDesen() +
        '</svg>';
}

//Transforma textul SVG intr-o adresa (data URL) care poate fi folosita ca src sau href
function adresaSvg() {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(creeazaTextSvg());
}

//Descarca un fisier: cream un link cu atributul download si simulam un click pe el
function descarcaFisier(adresa, numeFisier) {
    const a = document.createElement("a");
    a.href = adresa;
    a.download = numeFisier;
    a.click();
}

//Exporta desenul ca imagine PNG sau JPEG
function exportaImagine() {
    const format = selectFormatExport.value; //"png" sau "jpeg"

    //Incarcam desenul SVG intr-o imagine
    const imagine = new Image();
    imagine.addEventListener("load", function () {
        //Desenam imaginea pe un canvas de aceeasi dimensiune cu suprafata de desen
        const canvas = document.createElement("canvas");
        canvas.width = editor.getAttribute("width");
        canvas.height = editor.getAttribute("height");
        const context = canvas.getContext("2d");
        context.drawImage(imagine, 0, 0);

        //Canvas-ul transforma desenul in imaginea raster ceruta
        let extensie = "png";
        if (format === "jpeg") {
            extensie = "jpg";
        }
        descarcaFisier(canvas.toDataURL("image/" + format), "desen." + extensie);
    });
    imagine.src = adresaSvg();
}



//EVENIMENTE

//Ataseaza fiecarui buton o functie care schimba instrumentul curent
for (let i = 0; i < butoaneInstrumente.length; i++) {
    butoaneInstrumente[i].addEventListener("click", function () {
        //Daca se desena o cale, o terminam inainte de schimbarea instrumentului
        finalizeazaCale();

        instrumentCurent = this.dataset.instrument;

        //Bucla va muta clasa activ pe butonul selectat
        for (let j = 0; j < butoaneInstrumente.length; j++) {
            butoaneInstrumente[j].classList.remove("activ");
        }
        this.classList.add("activ");

        //In modul selectie schimbam cursorul; la celelalte instrumente anulam selectia
        if (instrumentCurent === "selectie") {
            editor.classList.add("mod-selectie");
        } else {
            editor.classList.remove("mod-selectie");
            deselecteazaElement();
        }
    });
}

//Se apasa butonul mouse-ului pe suprafata de desen
editor.addEventListener("mousedown", function (e) {
    //Folosim doar butonul stang (0)
    if (e.button !== 0) {
        return;
    }
    //Oprim selectarea textului din pagina cand tragem cu mouse-ul
    e.preventDefault();

    const pozitie = coordonateMouse(e);

    //Modul selectie: editarea unui punct de cale, mutarea unei forme sau anularea selectiei
    if (instrumentCurent === "selectie") {
        if (e.target.classList.contains("punct-control")) {
            //Click pe un punct al caii selectate: incepem tragerea punctului
            indexPunctEditat = Number(e.target.dataset.index);
        } else if (e.target.parentNode === desen) {
            //Click pe o forma: o selectam si incepem mutarea
            selecteazaElement(e.target);
            seMuta = true;
            ultimaPozitie = pozitie;
        } else {
            //Click pe un loc gol: anulam selectia
            deselecteazaElement();
        }
        return;
    }

    //Instrumentul cale: fiecare click adauga un punct
    if (instrumentCurent === "cale") {
        if (caleCurenta === null) {
            //Primul click: cream calea
            caleCurenta = creeazaElement("cale", pozitie.x, pozitie.y);
            desen.appendChild(caleCurenta);
        } else {
            //Urmatoarele click-uri: punctul care urmarea mouse-ul ramane fix si adaugam unul nou
            const puncte = citestePuncte(caleCurenta);
            puncte.push({ x: pozitie.x, y: pozitie.y });
            scriePuncte(caleCurenta, puncte);
        }
        return;
    }

    //Linie, elipsa, dreptunghi: retinem punctul de start
    xStart = pozitie.x;
    yStart = pozitie.y;

    //Cream forma si o adaugam in SVG ca sa apara pe ecran
    elementCurent = creeazaElement(instrumentCurent, xStart, yStart);
    desen.appendChild(elementCurent);
});

//Se misca mouse-ul pe suprafata de desen
editor.addEventListener("mousemove", function (e) {
    const pozitie = coordonateMouse(e);

    //Se deseneaza o cale: ultimul punct urmareste mouse-ul
    if (caleCurenta !== null) {
        const puncte = citestePuncte(caleCurenta);
        puncte[puncte.length - 1] = { x: pozitie.x, y: pozitie.y };
        scriePuncte(caleCurenta, puncte);
        return;
    }

    //Se deseneaza o forma: isi schimba dimensiunea dupa mouse
    if (elementCurent !== null) {
        actualizeazaElement(elementCurent, instrumentCurent, pozitie.x, pozitie.y);
        return;
    }

    //Se trage un punct al caii selectate: punctul se muta la mouse
    if (indexPunctEditat !== -1) {
        const puncte = citestePuncte(elementSelectat);
        puncte[indexPunctEditat] = { x: pozitie.x, y: pozitie.y };
        scriePuncte(elementSelectat, puncte);
        afiseazaPuncteControl();
        return;
    }

    //Se muta forma selectata: o mutam cu distanta parcursa de mouse de la ultima miscare
    if (seMuta) {
        mutaElement(elementSelectat, pozitie.x - ultimaPozitie.x, pozitie.y - ultimaPozitie.y);
        ultimaPozitie = pozitie;
        afiseazaPuncteControl();
    }
});

//Se elibereaza butonul mouse-ului
//Ascultam pe tot documentul ca sa mearga si daca mouse-ul iese din SVG
document.addEventListener("mouseup", function (e) {
    //Sfarsitul desenarii unei forme
    if (elementCurent !== null) {
        //Daca a fost doar un click fara tragere, forma are dimensiune zero si o stergem
        const pozitie = coordonateMouse(e);
        if (Math.abs(pozitie.x - xStart) < 2 && Math.abs(pozitie.y - yStart) < 2) {
            elementCurent.remove();
        } else {
            inregistreazaOperatie();
        }
        //Nu mai desenam nimic
        elementCurent = null;
    }

    //Sfarsitul mutarii unei forme
    if (seMuta) {
        seMuta = false;
        inregistreazaOperatie();
    }

    //Sfarsitul tragerii unui punct de cale
    if (indexPunctEditat !== -1) {
        indexPunctEditat = -1;
        inregistreazaOperatie();
    }
});

//Dublu-click: termina desenarea caii
editor.addEventListener("dblclick", function () {
    if (instrumentCurent === "cale") {
        finalizeazaCale();
    }
});

//Tastele: Delete sterge, Enter/Escape termina calea, Ctrl+Z anuleaza
document.addEventListener("keydown", function (e) {
    if (e.key === "Delete") {
        stergeElementSelectat();
    } else if (e.key === "Enter" || e.key === "Escape") {
        finalizeazaCale();
    } else if (e.ctrlKey && (e.key === "z" || e.key === "Z")) {
        //Oprim anularea proprie a browserului
        e.preventDefault();
        anuleazaOperatie();
    }
});

//Culoarea liniei: in timp ce se alege, se aplica pe forma selectata
inputCuloareLinie.addEventListener("input", function () {
    if (elementSelectat !== null) {
        elementSelectat.setAttribute("stroke", this.value);
    }
});

//Cand se misca slider-ul, afisam noua grosime langa el si o aplicam pe forma selectata
inputGrosimeLinie.addEventListener("input", function () {
    textValoareGrosime.textContent = this.value + " px";
    if (elementSelectat !== null) {
        elementSelectat.setAttribute("stroke-width", this.value);
    }
});

//Bifarea sau debifarea umplerii se aplica pe forma selectata (liniile nu au umplere)
inputUmplere.addEventListener("change", function () {
    if (elementSelectat !== null && elementSelectat.tagName !== "line") {
        elementSelectat.setAttribute("fill", valoareUmplere());
    }
    inregistreazaOperatie();
});

//Culoarea de umplere: alegerea unei culori bifeaza automat umplerea si se aplica pe forma selectata
inputCuloareUmplere.addEventListener("input", function () {
    inputUmplere.checked = true;
    if (elementSelectat !== null && elementSelectat.tagName !== "line") {
        elementSelectat.setAttribute("fill", valoareUmplere());
    }
});

//Evenimentul change apare cand utilizatorul a terminat de ales valoarea; atunci inregistram operatia o singura data
inputCuloareLinie.addEventListener("change", inregistreazaOperatie);
inputGrosimeLinie.addEventListener("change", inregistreazaOperatie);
inputCuloareUmplere.addEventListener("change", inregistreazaOperatie);

//Butoanele de actiuni
butonSterge.addEventListener("click", stergeElementSelectat);
butonAnuleaza.addEventListener("click", anuleazaOperatie);

//Desen nou: stergem toate formele (operatia poate fi anulata)
butonDesenNou.addEventListener("click", function () {
    finalizeazaCale();
    deselecteazaElement();
    desen.replaceChildren();
    inregistreazaOperatie();
});

//Butoanele de salvare
butonExport.addEventListener("click", exportaImagine);
butonSalvareSvg.addEventListener("click", function () {
    descarcaFisier(adresaSvg(), "desen.svg");
});



//Butonul Ajutor: afiseaza sau ascunde panoul cu indicatii
butonAjutor.addEventListener("click", function () {
    //toggle adauga clasa "ascuns" daca lipseste si o scoate daca exista
    panouIndicatii.classList.toggle("ascuns");

    //Schimbam textul butonului in functie de starea panoului
    if (panouIndicatii.classList.contains("ascuns")) {
        this.textContent = "Ajutor";
    } else {
        this.textContent = "Ascunde ajutorul";
    }
});



//PORNIRE: reincarcam desenul salvat automat
incarcaDesen();