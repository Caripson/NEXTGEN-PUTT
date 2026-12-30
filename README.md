# NEXTGEN PUTT · Mini Golf World Tour

**[Välkomstsida och provputt](https://caripson.github.io/NEXTGEN-PUTT/)** · [Direkt till spelet](https://caripson.github.io/NEXTGEN-PUTT/play/) · [Spela alla 18](https://caripson.github.io/NEXTGEN-PUTT/play/?tour=grand-tour) · [Course Studio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio) · [Ladda ned spelet](https://github.com/Caripson/NEXTGEN-PUTT/releases)

Created by Johan Caripson · Build a hole. Challenge your friends.

[![Utslag i Lofoten med norrsken och en bro som korsar banan](src/welcome/pictures/aurora-pass.webp)](https://caripson.github.io/NEXTGEN-PUTT/play/?match=aurora-pass)

Spela 18 hål från Tylösand till Rio i en webbläsare med WebGL 2. Välj svenska eller engelska. På dator kan du klicka på fullskärmsknappen eller trycka Alt + Enter. På iPhone och iPad öppnar du **Dela → Lägg till på hemskärmen** i Safari.

- **Snabbspel** börjar i Krabi. Dra bollen bakåt och styr åt sidan i samma drag. Pilarna visar kraften. Välj **Pendel** under Styrning om du vill tajma slaget. Släpp för att slå eller för tillbaka bollen för att avbryta. Med tangentbord styr du med pilarna, finjusterar med Skift och slår med Enter. Nästa hål börjar automatiskt.
- **Lokal match** samlar upp till åtta personer och datorer på samma skärm. Välj [Världstour](docs/TOUR.md) för de första nio hålen, [Expedition](docs/EXPEDITION.md) för de nio svåra eller **Alla 18** för par 72. Välj ditt starthål i förhandsvisningen. Ge nästa spelare samma läge via **Slå det där!** i en repris.
- **[Bygg med guiden](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=learn)** eller börja med [Snabbbygge](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=build). Rita en väg, måla en strand, välj ett hinder och provspela. Course Studio har 101 delar, 17 byggsatser, 14 miljöpenslar och 18 miljöer. [Bygg om Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=krabi) eller [skapa en runda](docs/ROUND.md) med upp till 27 hål. Dela en länk eller exportera en `.ngputt.json`-fil.
- **Starta spelet** visar [First Flight](art/premiere/) medan Krabi laddas. Godkänn **Mina inställningar** under [Kakor](docs/STORAGE.md) för att se filmen automatiskt bara en gång. Visa den igen och välj upplösning upp till 4K under **Inställningar → Eftertexter**. Där finns även en frivillig PayPal-länk. [Musiken](art/audio/) växlar med miljön och du kan stänga av publikjublet under **Ljud**.
- **[Grafik och väder](docs/GRAPHICS-1.3.md)** visar hur du anpassar spelet för din skärm. Börja med **Auto** under **Inställningar → Spel → Grafik**. Öppna **Kamera, ljus och väder** för att sänka 3D-upplösningen, se om WebGPU används och välja effekter var för sig.
- **[Bygg vidare på spelet](https://caripson.github.io/NEXTGEN-PUTT/#develop)** visar hur du ger ett eget hål en spelknapp. [Modulguiden](docs/EXTENDING.md) följer en del från banfil till spel.

## Run locally

Use Node.js 22 (22.13+) or 24+ with npm. The welcome page is at `/` and the game is at `/play/`. Both run on static hosting without keys or separate services.

```sh
npm ci
npm run dev
```

Run `npm test` for the simulation and rules suite or `npm run check` for the complete static build checks. Use `npm run build` followed by `npm run preview` to play the production build. Set `BASE_PATH=/NEXTGEN-PUTT/` for a project subdirectory.

[How to play](docs/CONTROLS.md) · [Rita ditt första hål](docs/WORKSHOP.md) · [Tio exempel](docs/STUDIO.md#exempelfiler) · [Contributing and adding a hole](CONTRIBUTING.md) · [Course format](docs/COURSE_FORMAT.md) · [Physics](docs/PHYSICS.md) · [CPU results](docs/EXPEDITION_RESULTS.md) · [Testing and publishing](docs/PUBLISHING.md) · [Mätningar och tester](docs/QA-1.3.md) · [Work log](docs/WORKLOG.md)

[MIT](LICENSE) © 2026 Johan Caripson. Original code, courses, models, [material maps](art/materials/), sound, tools and documentation share this licence. [Third-party notices](THIRD_PARTY_NOTICES.md)
