# NEXTGEN PUTT · Mini Golf World Tour

**[Spela NEXTGEN PUTT](https://caripson.github.io/NEXTGEN-PUTT/)** · [Ladda ned spelet](https://github.com/Caripson/NEXTGEN-PUTT/releases) · Build a hole. Challenge your friends.

Created by Johan Caripson

[![NEXTGEN PUTT med utsikt från bryggan i Krabi](docs/screens/krabi.jpg)](https://caripson.github.io/NEXTGEN-PUTT/)

Nio 3D-hål, par 27. Spela ensam eller turas om på samma skärm med upp till åtta spelare. Bygg egna hål i Course Studio, spara favoritputtar och utmana en vän från exakt samma bolläge. Svenska och engelska ingår. Spelet behöver en webbläsare med WebGL 2.

- **Snabbspel** öppnar Krabi första gången. Dra i sidled för att sikta. Dra ned kraftkontrollen och släpp, eller använd piltangenterna och mellanslag.
- **Lokal match** ger ett, tre eller nio hål och egna spellistor. Välj spelare, boll och eventuell datornivå per plats. **Världstour** spelar alla nio i ordning.
- **Bygg bana** öppnar Course Studio. Välj **Mallar → Första putten**, flytta koppen på greenen och tryck **Provspela**. Exportera din bana som `.ngputt.json` för att dela den. Rundor, favoriter och utkast sparas i den här webbläsaren.

## Run locally

Use Node.js 22 (22.13+) or 24+ with npm. No keys, separate services or private repositories are needed.

```sh
npm ci
npm run dev
```

Run `npm test` for the simulation and rules suite or `npm run check` for the complete static build checks. Use `npm run build` followed by `npm run preview` to play the production build. Set `BASE_PATH=/NEXTGEN-PUTT/` for a project subdirectory.

[Banguide med alla nio hål](docs/TOUR.md) · [Bygguide med tre exempel](docs/STUDIO.md) · [How to play](docs/CONTROLS.md) · [Contributing and adding a hole](CONTRIBUTING.md) · [Course format](docs/COURSE_FORMAT.md) · [Physics](docs/PHYSICS.md) · [CPU results](docs/AI_RESULTS.md) · [Testing and publishing](docs/PUBLISHING.md) · [Mätningar och tester](docs/QA.md) · [Work log](docs/WORKLOG.md)

[MIT](LICENSE) © 2026 Johan Caripson. All original code, courses, procedural art, sound, tools and documentation share this licence. [Third-party notices](THIRD_PARTY_NOTICES.md)
