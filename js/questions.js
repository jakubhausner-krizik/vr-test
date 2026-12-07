/*
 * Otázky do kvízu.
 * ------------------------------------------------------------
 * Každý okruh (topic) = jedno tlačítko na stole.
 * Přidání otázky = přidání objektu do pole `questions`.
 *
 *   question – text otázky (zalamuje se automaticky)
 *   code     – (nepovinné) ukázka kódu, řádky odděl pomocí \n
 *   answer   – správná odpověď / vysvětlení
 */
const QUIZ_TOPICS = [
  {
    id: 'promenne',
    name: 'Proměnné',
    color: '#f59e0b',
    questions: [
      {
        question: 'Jaký je rozdíl mezi let a const?',
        code: 'let a = 1;\nconst b = 2;\na = 3; // ?\nb = 4; // ?',
        answer: 'Proměnnou deklarovanou přes let lze znovu přiřadit, přes const ne (b = 4 vyhodí TypeError). Obě mají blokový rozsah platnosti.'
      },
      {
        question: 'Co vypíše tento kód?',
        code: 'console.log(typeof null);',
        answer: '"object" – jde o historickou chybu jazyka JavaScript, která už nejde opravit kvůli zpětné kompatibilitě.'
      },
      {
        question: 'Co vypíše tento kód a proč?',
        code: 'console.log(x);\nvar x = 5;',
        answer: 'undefined – deklarace var se „vyzvedne“ (hoisting) na začátek funkce, ale přiřazení hodnoty zůstane na svém místě.'
      }
    ]
  },
  {
    id: 'funkce',
    name: 'Funkce',
    color: '#3b82f6',
    questions: [
      {
        question: 'Co vrátí volání této funkce?',
        code: 'const secti = (a, b) => a + b;\nsecti(2, "3");',
        answer: '"23" – při sčítání čísla a řetězce se číslo převede na řetězec a dojde ke spojení (konkatenaci).'
      },
      {
        question: 'Co je to closure (uzávěr)?',
        code: 'function pocitadlo() {\n  let n = 0;\n  return () => ++n;\n}',
        answer: 'Funkce, která si „pamatuje“ proměnné z prostředí, kde vznikla. Vrácená šipková funkce má stále přístup k n, i když pocitadlo() už doběhla.'
      },
      {
        question: 'Jaký je hlavní rozdíl mezi klasickou a šipkovou funkcí?',
        answer: 'Šipková funkce nemá vlastní this ani arguments – přebírá je z okolního kontextu. Nelze ji také použít jako konstruktor (new).'
      }
    ]
  },
  {
    id: 'pole',
    name: 'Pole',
    color: '#10b981',
    questions: [
      {
        question: 'Co vrátí tento výraz?',
        code: '[1, 2, 3].map(x => x * 2);',
        answer: '[2, 4, 6] – metoda map vytvoří NOVÉ pole, kde je každý prvek výsledkem zadané funkce.'
      },
      {
        question: 'Jaký je rozdíl mezi metodami filter a find?',
        answer: 'filter vrací nové pole se VŠEMI prvky, které splní podmínku. find vrací jen PRVNÍ takový prvek (nebo undefined).'
      },
      {
        question: 'Co vypíše tento kód?',
        code: 'const pole = [1, 2, 3];\npole.length = 0;\nconsole.log(pole);',
        answer: '[] – nastavením length na 0 se pole vyprázdní. Funguje to i u const, protože neměníme referenci, jen obsah.'
      }
    ]
  },
  {
    id: 'objekty',
    name: 'Objekty',
    color: '#8b5cf6',
    questions: [
      {
        question: 'Co vypíše tento kód?',
        code: 'const a = { x: 1 };\nconst b = a;\nb.x = 2;\nconsole.log(a.x);',
        answer: '2 – objekty se předávají referencí. Proměnné a i b ukazují na STEJNÝ objekt v paměti.'
      },
      {
        question: 'Jak vytvoříš mělkou kopii objektu?',
        code: 'const puvodni = { jmeno: "Eva" };',
        answer: 'Pomocí spread operátoru { ...puvodni } nebo Object.assign({}, puvodni). Pro hlubokou kopii lze použít structuredClone(puvodni).'
      },
      {
        question: 'Co je destrukturalizace? Co bude v proměnné vek?',
        code: 'const { jmeno, vek = 18 } =\n  { jmeno: "Petr" };',
        answer: 'Destrukturalizace vybere vlastnosti objektu do proměnných. vek bude 18 – vlastnost chybí, takže se použije výchozí hodnota.'
      }
    ]
  },
  {
    id: 'async',
    name: 'Async',
    color: '#ef4444',
    questions: [
      {
        question: 'V jakém pořadí se vypíšou čísla?',
        code: 'console.log(1);\nsetTimeout(() => console.log(2), 0);\nPromise.resolve().then(() => console.log(3));\nconsole.log(4);',
        answer: '1, 4, 3, 2 – nejdřív synchronní kód, pak mikroúlohy (Promise), až potom makroúlohy (setTimeout).'
      },
      {
        question: 'Co dělá klíčové slovo await?',
        answer: 'Pozastaví běh async funkce, dokud se Promise nevyřeší, a vrátí jeho hodnotu. Ostatní kód stránky mezitím normálně běží – prohlížeč se nezablokuje.'
      },
      {
        question: 'Jak ošetříš chybu při použití await?',
        code: 'const res = await fetch(url);',
        answer: 'Obalením do bloku try { ... } catch (e) { ... }. Odmítnutý (rejected) Promise se při await chová jako vyhozená výjimka.'
      }
    ]
  },
  {
    id: 'dom',
    name: 'DOM',
    color: '#06b6d4',
    questions: [
      {
        question: 'Jaký je rozdíl mezi querySelector a querySelectorAll?',
        answer: 'querySelector vrátí PRVNÍ prvek odpovídající CSS selektoru (nebo null). querySelectorAll vrátí NodeList se všemi odpovídajícími prvky.'
      },
      {
        question: 'Proč je textContent bezpečnější než innerHTML?',
        code: 'el.innerHTML = vstupUzivatele;\nel.textContent = vstupUzivatele;',
        answer: 'innerHTML vstup interpretuje jako HTML, takže hrozí XSS útok. textContent vloží vstup jen jako obyčejný text.'
      },
      {
        question: 'Mimochodem – i tato VR scéna je DOM! Jak reaguješ na kliknutí?',
        code: 'tlacitko.addEventListener("click", () => {\n  /* ... */\n});',
        answer: 'Stejně jako na běžném webu: addEventListener("click", ...). A-Frame entity jsou HTML prvky, takže na ně funguje klasické DOM API.'
      }
    ]
  }
];
