# Webbläsartester för NEXTGEN PUTT 1.0

[Samlat testprotokoll](QA.md) · [Kör testerna för 1.0](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/docs/PUBLISHING.md) · [Testat spelbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/4dae8636c6b081751fbe25a00ec8b9f0a58db874)

En ren klon byggdes med bassökvägen `/NEXTGEN-PUTT/` och startades på en statisk HTTP-server. Varje rad länkar till sitt Playwright-test. Sviten kördes sekventiellt i vardera motorn med en testprocess och noll automatiska omförsök. Ett separat starttest användes även för rotbygget och den publicerade adressen.

| Vad provades? | Chromium 141 | WebKit 26 |
| --- | --- | --- |
| [Export och import av en spellista i rätt ordning, åtta platser och sex datornivåer](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/exchange.spec.ts#L8) | Godkänd | Godkänd |
| [Importerad bana under bro och genom låg tunnel fram till koppen](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/exchange.spec.ts#L71) | Godkänd | Godkänd |
| [Importerad green vid vattenytan med verifierad putt i editorn](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/exchange.spec.ts#L114) | Godkänd | Godkänd |
| [Import av ett 128-metershål, synlig start och flagga samt val av startplatta med pekskärm](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/framing.spec.ts#L33) | Godkänd | Godkänd |
| [Åtta spelare på samma hål, med jämförelse av workerns sex nivåer och bokförda slag](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/levels.spec.ts#L6) | Godkänd | Godkänd |
| [Två människoplatser och en Master över två omladdningar](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/match.spec.ts#L4) | Godkänd | Godkänd |
| [AI-provspel av användarens U-bana och lagrat bevis](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/match.spec.ts#L51) | Godkänd | Godkänd |
| [Skärmrotation, träffytor, menyer och reglage i båda riktningarna](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/matrix.spec.ts#L71) | Godkänd | Godkänd |
| [Piltangenter, avbruten laddning, ett giltigt släpp, tabbning och paus](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/matrix.spec.ts#L134) | Godkänd | Godkänd |
| [Två samtidiga pekpunkter och avbrott med DevTools-protokollet](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/matrix.spec.ts#L173) | Godkänd | Endast Chromium |
| [Svenskt pekflöde med pixeltäthet 3, rotation, putt, utkast och lyckat provspel](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/mobile.spec.ts#L45) | Godkänd | Godkänd |
| [Emulerad surfplatta i liggande läge med kamerabyte, riktning, återställning och putt](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/mobile.spec.ts#L133) | Godkänd | Godkänd |
| [Omladdning under särspel, båda scorekorten och revansch med hela gruppen](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/playoff.spec.ts#L4) | Godkänd | Godkänd |
| [Samtliga bollmönster, mus- och tangentbordsrotation i en WebGL-kontext](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/preview.spec.ts#L6) | Godkänd | Godkänd |
| [Snabbspel i Krabi, avbrutna drag, vatten, återställning, hopp och sänkt putt](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/putt.spec.ts#L4) | Godkänd | Godkänd |
| [Export från minnet vid blockerad lagring](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/recovery.spec.ts#L6) | Godkänd | Godkänd |
| [Felmeddelande och nytt försök utan WebGL 2](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/recovery.spec.ts#L36) | Godkänd | Godkänd |
| [Flikbyte under laddning, paus och återskapad WebGL-kontext](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/recovery.spec.ts#L53) | Godkänd | Godkänd |
| [Återgång till en giltig kopia i IndexedDB efter ett skadat sparförsök](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/recovery.spec.ts#L102) | Godkänd | Godkänd |
| [Kopia av Krabi på surfplatta, ny kopp, kvarn, vind, verifiering och lokal utmaning](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/remix.spec.ts#L7) | Godkänd | Godkänd |
| [Repris, favorit och turbyte i Slå det där! med oförändrat matchresultat](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/replay.spec.ts#L4) | Godkänd | Godkänd |
| [Åtta delade vinnare efter 27 hål, långa namn och tillgängliga knappar i sex format](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/scorecard.spec.ts#L35) | Godkänd | Godkänd |
| [Grafik, ljudsignal, volym, hjälp, eftertexter och lokala inställningar](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/settings.spec.ts#L6) | Godkänd | Godkänd |
| [Första laddning, omladdning, sökvägar, ljud, AI-worker och Course Studio](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/smoke.spec.ts#L4) | Godkänd | Godkänd |
| [Skapa, redigera, ångra, verifiera, återvända, exportera och importera](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/studio.spec.ts#L5) | Godkänd | Godkänd |
| [Alla originaldelar i en kopia, stående och liggande telefon](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/studio.spec.ts#L82) | Godkänd | Godkänd |
| [Hela världstouren i realtid med två människoplatser, en dator och två omladdningar](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/tour.spec.ts#L40) | Godkänd | Godkänd |
| [Tom editor till färdig U-bana, export, import och lyckat spel med Master](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/uturn.spec.ts#L6) | Godkänd | Godkänd |
| [En pågående match behåller sin version när nyare versioner sparas och återställs](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/tests/browser/versions.spec.ts#L5) | Godkänd | Godkänd |

Chromium använde programvarurendering med SwiftShader. Chromium-specifika pekpunkter skickades genom DevTools-protokollet som saknas i WebKit. Båda motorerna fick även vanliga tryck, drag, en andra pekarhändelse och avbrutna gester. Alla fall kördes på samma Mac. Telefon och surfplatta avser emulerade storlekar och inmatningssätt.

I tourtestet läser testföraren sparfilen och väljer ett slag för varje människoplats med hjälp av spelets planerare. Den drar för att sikta, ställer in kraften och trycker på slagknappen. Datorplatsen använder spelets ordinarie worker. De sparade slagserierna för parproven används i den separata fysiksviten.
