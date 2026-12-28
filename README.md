# NEXTGEN PUTT · Mini Golf World Tour

**[Välkomstsida och provputt](https://caripson.github.io/NEXTGEN-PUTT/)** · [Direkt till spelet](https://caripson.github.io/NEXTGEN-PUTT/play/) · [Course Studio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio) · [Ladda ned spelet](https://github.com/Caripson/NEXTGEN-PUTT/releases) · Build a hole. Challenge your friends.

Created by Johan Caripson

[![NEXTGEN PUTT med utsikt från bryggan i Krabi](docs/screens/1.1/welcome.jpg)](https://caripson.github.io/NEXTGEN-PUTT/)

Nio 3D-hål, par 27. Spela ensam eller turas om på samma skärm med upp till åtta spelare. Bygg egna hål i Course Studio, spara favoritputtar och utmana en vän från exakt samma bolläge. Svenska och engelska ingår. Spelet behöver en webbläsare med WebGL 2.

- **Snabbspel** öppnar Krabi första gången. Dra i sidled för att sikta. Dra ned kraftkontrollen och släpp, eller använd piltangenterna och mellanslag.
- **Lokal match** ger ett, tre eller nio hål och egna spellistor. Välj spelare, boll och eventuell datornivå per plats. **Världstour** spelar alla nio i ordning.
- **Bygg bana** öppnar Course Studio med 72 delar och tolv miljöer. Välj **Mallar → Första putten**, flytta koppen och tryck **Provspela**. Vill du börja från tomt finns [Två meter i Krabi](docs/STUDIO.md#två-meter-i-krabi-från-tom-bana). Prova **Palm → Pensel** för en hel palmlund. Exportera ett hål eller en spellista som `.ngputt.json`. Sparade rundor, favoriter och utkast finns lokalt.
- **[Faraos vik](https://caripson.github.io/NEXTGEN-PUTT/play/?match=faraos-vik)** är ett extra hål byggt i editorn. Spela genom en pyramidport och en grotta mellan palmerna eller [redigera en kopia](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=faraos-vik).
- **[Bygg vidare på spelet](https://caripson.github.io/NEXTGEN-PUTT/#develop)** visar hur du ger en egen bana en spelknapp. [Modulguiden](docs/EXTENDING.md) följer en del från banfil till spel och innehåller kod för en egen modell.

## Run locally

Use Node.js 22 (22.13+) or 24+ with npm. The welcome page is at `/` and the game is at `/play/`. Both work on static hosting without keys or separate services.

```sh
npm ci
npm run dev
```

Run `npm test` for the simulation and rules suite or `npm run check` for the complete static build checks. Use `npm run build` followed by `npm run preview` to play the production build. Set `BASE_PATH=/NEXTGEN-PUTT/` for a project subdirectory.

[Banguide med alla nio hål](docs/TOUR.md) · [Grafiken före och efter](docs/GRAPHICS.md) · [Bygguide med sju exempel](docs/STUDIO.md) · [How to play](docs/CONTROLS.md) · [Contributing and adding a hole](CONTRIBUTING.md) · [Course format](docs/COURSE_FORMAT.md) · [Physics](docs/PHYSICS.md) · [CPU results](docs/AI_RESULTS.md) · [Testing and publishing](docs/PUBLISHING.md) · [Mätningar och tester](docs/QA-1.1.md) · [Work log](docs/WORKLOG.md)

[MIT](LICENSE) © 2026 Johan Caripson. Original code, courses, models, [material maps](art/materials/), sound, tools and documentation share this licence. [Third-party notices](THIRD_PARTY_NOTICES.md)
