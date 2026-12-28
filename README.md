# NEXTGEN PUTT · Mini Golf World Tour

**[Välkomstsida och provputt](https://caripson.github.io/NEXTGEN-PUTT/)** · [Svensk genomgång, MP4](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.2.0/NEXTGEN-PUTT-sv.mp4) · [Direkt till spelet](https://caripson.github.io/NEXTGEN-PUTT/play/) · [Course Studio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio) · [Ladda ned spelet](https://github.com/Caripson/NEXTGEN-PUTT/releases) · Build a hole. Challenge your friends.

Created by Johan Caripson

[![NEXTGEN PUTT med utsikt från bryggan i Krabi](docs/screens/1.2/welcome.jpg)](https://caripson.github.io/NEXTGEN-PUTT/)

Nio 3D-hål från Tylösand till Krabi, par 27. Spela på svenska eller engelska i en webbläsare med WebGL 2.

- **Snabbspel** börjar i Krabi. [Dra bollen bakåt](docs/WORKSHOP.md#sikta-och-ladda-i-samma-drag) för att fylla prickarna. Håll kvar och dra åt vänster för att sikta åt höger, eller tvärtom. Släpp för att slå. För tillbaka bollen för att avbryta. Efter hålet går du vidare automatiskt. Välj **Stanna kvar** för att spela om.
- **Lokal match** samlar upp till åtta spelare på samma skärm. Välj människor och datorer, bollar och hål eller en egen spellista. I **Världstour** spelar ni alla nio i ordning. Prova **Slå det där!** från en repris.
- **[Bygg om Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=krabi)** direkt eller bläddra till en annan plats på välkomstsidan. Tryck på pennan för att öppna en egen kopia. [Prova samma putt före och efter en ändring](docs/REMIX.md).
- **[Bygg med guiden](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=learn)** eller börja med [Snabbbygge](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=build). Rita en väg, måla en strand och välj ett hinder. Course Studio har 89 delar, 17 byggsatser och 12 miljöer. Dela en länk eller exportera en `.ngputt.json`-fil. Dina sparfiler finns lokalt.
- **[Välj flera hål](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=examples)** och spela dem tillsammans. Ta vägen genom grottan i [Norrskensbukten](https://caripson.github.io/NEXTGEN-PUTT/play/?match=norrskensbukten), tajma [Pendelbron](https://caripson.github.io/NEXTGEN-PUTT/play/?match=pendelbron) eller [bygg om Lotusdammen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=lotusdammen).
- **[Bygg en runda](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=round)** med upp till 27 hål. Dra för att ändra ordningen. [Spela Kust till kust](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kust-till-kust) eller [ge sista hålet ett eget väder](docs/ROUND.md).
- **[Bygg vidare på spelet](https://caripson.github.io/NEXTGEN-PUTT/#develop)** visar hur du ger ett eget hål en spelknapp. [Modulguiden](docs/EXTENDING.md) följer en del från banfil till spel.

## Run locally

Use Node.js 22 (22.13+) or 24+ with npm. The welcome page is at `/` and the game is at `/play/`. Both work on static hosting without keys or separate services.

```sh
npm ci
npm run dev
```

Run `npm test` for the simulation and rules suite or `npm run check` for the complete static build checks. Use `npm run build` followed by `npm run preview` to play the production build. Set `BASE_PATH=/NEXTGEN-PUTT/` for a project subdirectory.

[Banguide med alla nio hål](docs/TOUR.md) · [Grafiken i 1.2](docs/GRAPHICS-1.2.md) · [Rita ditt första hål](docs/WORKSHOP.md) · [Tio exempel](docs/STUDIO.md#exempelfiler) · [How to play](docs/CONTROLS.md) · [Contributing and adding a hole](CONTRIBUTING.md) · [Course format](docs/COURSE_FORMAT.md) · [Physics](docs/PHYSICS.md) · [CPU results](docs/AI_RESULTS.md) · [Testing and publishing](docs/PUBLISHING.md) · [Mätningar och tester](docs/QA-1.2.md) · [Work log](docs/WORKLOG.md)

[MIT](LICENSE) © 2026 Johan Caripson. Original code, courses, models, [material maps](art/materials/), sound, tools and documentation share this licence. [Third-party notices](THIRD_PARTY_NOTICES.md)
