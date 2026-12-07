# JavaScript kvíz ve VR (A-Frame + WebXR)

Ukázka, že obyčejná webová stránka (HTML + JavaScript) může běžet i ve virtuální realitě.

## Spuštění

WebXR funguje jen přes **HTTPS** nebo na **localhost**. Stačí libovolný statický server:

```bash
npx serve .
# nebo
python3 -m http.server 8000
```

Pak otevři `http://localhost:8000`.

### Na brýlích Meta Quest
- **Nejjednodušší cesta:** nahraj složku na GitHub Pages (nebo Netlify) a otevři adresu v Quest Browseru.
- **Lokálně přes USB:** `adb reverse tcp:8000 tcp:8000` a v brýlích otevři `http://localhost:8000`.

Pak klikni na tlačítko **VR** vpravo dole.

## Ovládání

| Zařízení | Rozhlížení / pohyb | Kliknutí |
|---|---|---|
| PC | táhnutí myší, WASD | levé tlačítko myši |
| Mobil | otáčení telefonem / tažení | dotyk |
| VR ovladače | pohyb hlavou | paprsek + spoušť (trigger) |
| VR ruce (Quest bez ovladačů) | pohyb hlavou | paprsek z ruky + štípnutí palce a ukazováčku, **nebo** tlačítko přímo zmáčknout špičkou ukazováčku |

### Výška pohledu ve VR
Ve VR je celý pohled posunutý o **40 cm níž** než skutečná výška brýlí. Upravit jde:
- tlačítky **▼ Níž / ▲ Výš** pod tabulí se skóre (po 10 cm, hodnota se pamatuje v prohlížeči),
- parametrem v URL, např. `?vyska=-0.6` (záporné = níž, `0` = skutečná výška).

## Struktura

```
index.html        – scéna: místnost, stůl, okno s otázkou, tabule se skóre
js/questions.js   – otázky (sem přidávej nové)
js/components.js  – vlastní A-Frame komponenty (text přes canvas, podlaha, knihovna…)
js/main.js        – logika: tlačítka, otevírání okna, skóre, zvuky
css/style.css     – 2D nápověda mimo VR
```

## Co si na tom ukázat
- **Každý 3D objekt je HTML prvek** (`<a-box>`, `<a-plane>`…) a funguje na něj `querySelector`, `addEventListener("click")` i `setAttribute`.
- **Komponenty** (`AFRAME.registerComponent`) jsou znovupoužitelné chování přidávané jako atributy.
- **Text s diakritikou** se kreslí do `<canvas>` a vkládá se jako textura, protože výchozí font A-Frame češtinu neumí.
- Tlačítka na stole se **generují v JS** z pole `QUIZ_TOPICS`. Nový okruh = nový objekt v poli.

## Přidání otázky

```js
{
  question: 'Co vypíše console.log(0.1 + 0.2 === 0.3)?',
  code: 'console.log(0.1 + 0.2 === 0.3);',   // nepovinné
  answer: 'false – desetinná čísla mají v plovoucí čárce nepřesnost.'
}
```
