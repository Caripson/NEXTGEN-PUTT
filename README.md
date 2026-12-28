# NEXTGEN PUTT · Bygg vidare på spelet

**En egen bana och en egen 3D-modell** · [Spela den ordinarie versionen](https://caripson.github.io/NEXTGEN-PUTT/) · [Källkod för 1.1.0](https://github.com/Caripson/NEXTGEN-PUTT/tree/v1.1.0)

Den här exempelgrenen visar hur ett hål från Course Studio dyker upp på välkomstsidan och hur du lägger till en del i byggaren. Du kan prova båda ändringarna lokalt. Spelet på GitHub Pages ligger kvar på 1.1.0 med 72 delar.

## Följ tre små ändringar

| Steg | Vad ändrades? | Vad kan du prova? |
| --- | --- | --- |
| [1. Över ån](https://github.com/Caripson/NEXTGEN-PUTT/commit/89d4750c0490480a93aa475c9113fc910e10cee6) | En [banfil](docs/examples/min-bana.ngputt.json) exporterad från byggaren. | Öppna hålet som match, ladda ned filen eller bygg om en kopia. |
| [2. Bilden](https://github.com/Caripson/NEXTGEN-PUTT/commit/2c8ea5997fc0c3512a8e67e65a6c0f1098d1597f) | En [förhandsbild](src/welcome/pictures/bonus-min-bana.webp) tagen med spelets kamera. | Den ersätter flaggsymbolen i galleriet. Spelet fungerar även utan bilden. |
| [3. Pollare](https://github.com/Caripson/NEXTGEN-PUTT/commit/73dcf8af05330a93ee78427af4c40c5ade76967a) | En ny del i kategorin Detaljer, med modell, färg, miniatyr, schema och texter på två språk. | Sök efter **Pollare** eller **Bollard**, ändra färg och placera flera med penseln. |

## Prova själv

Använd Node.js 22 från 22.13 eller Node.js 24 eller senare.

```sh
git clone --branch example/studio-1.1 --single-branch https://github.com/Caripson/NEXTGEN-PUTT.git NEXTGEN-PUTT-exempel
cd NEXTGEN-PUTT-exempel
npm ci
npm run dev
```

Öppna adressen som Vite skriver ut och gå till extrahålen under `/#bonus`. Välj **Redigera** på **Över ån**. Sök efter **Pollare** och tryck på vänster sida av träbryggan. För att få placeringen på bilden skriver du `-1.32` i X och `-1.77` i Z. Växla till **3D**, zooma in och tryck på delens namn för byggtipset. Välj **AI-test** eller **Provspela**.

Du kan också öppna `/play/?studio=min-bana&tool=bollard` direkt på din lokala server. Då är pollaren redan vald. Varje öppning skapar en ny kopia.

![Över ån i Course Studio. En träpollare med mässingskrage står mellan lyktan och grottan.](docs/screens/example-bollard.jpg)

**Om du delar hålet** fungerar den ursprungliga filen med 23 delar även i version 1.1.0. När du lägger till pollaren behöver mottagaren också ha stöd för den nya delen. Den ordinarie importören avvisar okända föremål.

## Kontrollera spelbarheten

Kör kommandona i projektmappen. Det första provar ett slag från tee. Det ska gå i kopp. [Webbläsartestet](tests/browser/example.spec.ts) återskapar placeringen, ändrar färg, ångrar, gör om och läser den exporterade kopian. Det provar samma slag före och efter ändringen och låter datorn spela sin egen väg.

```sh
npm run holecheck -- docs/examples/min-bana.ngputt.json --sv --seed 1 --shot -1.23 0.46 0
npm run check
npx playwright install webkit
npx playwright test example --project=webkit
```

Pollaren är dekor. Vill du att bollen ska studsa mot den behövs en kollisionsyta. I [modulguiden](docs/EXTENDING.md) kan du följa pyramidportens mått från banfilen till 3D-modellen och fysiken. Kör guiden från [version 1.1.0](https://github.com/Caripson/NEXTGEN-PUTT/tree/v1.1.0) om du vill skriva koden för pollaren själv.

[Bygg en bana](docs/STUDIO.md) · [Banformat](docs/COURSE_FORMAT.md) · [Fysik](docs/PHYSICS.md) · [Bidra](CONTRIBUTING.md) · [Beroenden](THIRD_PARTY_NOTICES.md)

Created by Johan Caripson · Build a hole. Challenge your friends. · [MIT](LICENSE) © 2026 Johan Caripson
