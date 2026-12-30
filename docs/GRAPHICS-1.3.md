# Grafik, väder och kamera

[Spela](https://caripson.github.io/NEXTGEN-PUTT/play/) · [Prova vädret i Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=krabi) · [Se mätningarna](QA-1.3.md#bildtid-på-imac)

[![Lyktljus i regnet över bryggan i Krabi](screens/1.3/krabi-rain.jpg)](screens/1.3/krabi-rain.jpg)

## Ställ in bilden på en minut

1. Välj **Inställningar → Spel → Grafik**. Börja med **Auto** och prova ett hopp i Krabi.
2. Öppna **Kamera, ljus och väder**. Under **Aktiv grafik** ser du den nivå som används just nu, måtten på 3D-bilden och himlens upplösning. På nästa rad står det hur vädret beräknas.
3. Vill du behålla extra detaljer på en stor skärm kan du välja **Hög** och sänka **3D-upplösning** till **70 %**. Då får du 70 % av bredden och höjden, ungefär hälften så många bildpunkter. Menyer, pekytor och introfilmen behåller sin upplösning.
4. Om det fortfarande hackar kan du prova **Mellan** eller **Låg**. Spelregler, bollens bana, vind och hinder är desamma för alla nivåer.

[![De separata valen för väderpartiklar, 3D-upplösning, följkamera, ljusstrålar och rörelseoskärpa](screens/1.3/display.jpg)](screens/1.3/display.jpg)

| Nivå | Himmel | 3D-bild vid 100 % | Grafik |
| --- | --- | --- | --- |
| Auto | Följer aktiv nivå | Varierar | Justerar upplösningen när kameran är fri och kan sänka effekterna mellan slag. |
| Hög | 4K | Upp till 4,30 miljoner pixlar | Tydligast reflexer, mest växtlighet, ljus från lyktor och skyltar på enskilda partiklar. |
| Mellan | 2K | Upp till 2,67 miljoner pixlar | Färre partiklar och enklare skuggor och speglingar. |
| Låg | 2K | Upp till 1,44 miljoner pixlar | Enklare ljus och material, begränsade vädereffekter, ingen rörelseoskärpa. |

Auto reagerar på hur jämnt bilderna kommer. Om spelet har svårt att hålla farten kan det sänka 3D-upplösningen ett steg. Vid högre belastning sänks också detaljnivån. Om du laddar eller bollen är på väg väntar Auto tills slaget är klart. Modellerna byts vid nästa banladdning. Efter en stabil period kan nästa hål få högre detaljnivå.

Du kan mäta själv. Slå på **Mät bildtid**, spela några slag och gå tillbaka till inställningarna. Där visas bilder per sekund, långsammaste bild och P95. P95 är tiden som 95 procent av bildrutorna höll sig inom. **Exportera bildtider** sparar en fil på din enhet.

## Se vädret i rörelse

**Fyra miljöer och grafikval på 30 sekunder** · [MP4](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.3.0/NEXTGEN-PUTT-vader-sv.mp4) · [WebM](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.3.0/NEXTGEN-PUTT-vader-sv.webm) · [Svensk text](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.3.0/NEXTGEN-PUTT-vader-sv.vtt)

| [Regn i Tokyo](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=neon-cascade) | [Snö på Lofoten](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=aurora-pass) |
| --- | --- |
| [![Regnet fångar ljus från skyltarna](screens/1.3/rain.jpg)](screens/1.3/rain.jpg) | [![Snöfall över den upplysta bron](screens/1.3/snow.jpg)](screens/1.3/snow.jpg) |
| [Damm i Wadi Rum](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=wadi) | [Vatten i Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=krabi) |
| [![Damm i motljus över den röda sanden](screens/1.3/dust.jpg)](screens/1.3/dust.jpg) | [![Ringar och stänk efter ett för kort hopp](screens/1.3/splash.jpg)](screens/1.3/splash.jpg) |

Välj en plats i tabellen för att öppna en egen kopia i Course Studio. Tryck **Provspela** för att se från bollen. I byggaren öppnar **W** panelen **Ljus och vind**. Välj en **HDRI-himmel** och en **Atmosfär** under **Ljus**. Jämför före och efter och välj **Tillämpa ljus och vind**.

- Regn träffar den översta ytan. Det droppar i vattenpölarna på bryggan. På kortklippt filt blir stänken mindre. I Tokyo följer reflexen rätt takterrass.
- Snö driver med vinden och syns på öppna ytor och sarger. Under en bro finns lä för nederbörden.
- Ökendamm syns bäst i motljus. När bollen slår i sand kan den kasta upp korn vid kontakten.
- Havsstänk följer vågorna vid kusten. En boll i vattnet glider ner under ytan, och ringarna breder ut sig där den slog i.

Prova att valla mot sargen i [Lofoten](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=aurora-pass). Vid en hård träff lossnar små snöklumpar från kanten. Under tak finns inget snötäcke på sargen. [I Tokyo](screens/1.3/tokyo-lights.jpg) stänker det vatten i stället. Du kan spola tillbaka reprisen och se hur vinden påverkar dropparna.

### Vad som rör sig i luften

Välj **Platsens väder** i byggaren för att få den lokala rörelsen. Välj **Klart väder** för att se samma bana utan den. Ändra vindens riktning och se vilka detaljer som följer med.

| Världstour | I luften | Expedition | I luften |
| --- | --- | --- | --- |
| Tylösand | Stänk och frön från strandgräset | Bagan | Gyllene stoft som stiger mellan templen |
| Stockholm | Björkfrön över vattnet | Waitomo | Droppar från grottaket |
| Vík | Vinddrivet saltstänk | Bled | Lönnlöv som vrider sig i fallet |
| Kinderdijk | Lätt fröull över kanalen | Lofoten | Snöflingor på olika djup |
| Madeira | Röda högblad från blommorna | Tokyo | Regn färgat av skyltarna längs taken |
| Wadi Rum | Röda sandkorn nära marken | Giza | Stråk av ljus ökensand |
| Kyoto | Rosa kronblad som viker sig i vinden | Cenote | Eldflugor som blinkar i par |
| Singapore | Dis över takens kanter | Högländerna | Ljungblommor i sidvind |
| Krabi | Solbelyst stänk och enstaka blad | Rio | Gula ipêblommor |

### Körsbärsblom i Kyoto

Från sista greenen i [Bamboo Split](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kyoto) syns den välvda bron genom porten. Vrid kameran längs sargen för att se ljuset följa ådringen i det lackade cederträet. På **Mellan** och **Hög** kan du också se solstrålar mellan grenarna när **Volymetriska ljusstrålar** är på.

I den uppdaterade banan kan ett kronblad som lagt sig på den plana filten bromsa bollen lite. Vid utslaget och närmast koppen är filten fri. Samma blad påverkar slaget även i en repris. Om du stänger av väderpartiklarna syns fortfarande bladen som ligger på filten.

I Course Studio väljer du **Kronblad bromsar bollen** under **Ljus och vind**. Funktionen kräver att det faller kronblad på platsen. Inställningen är av i äldre banfiler.

### Vattenfall och berg

[![Vattenfallet vid Cenote Dive](screens/1.3/falls.jpg)](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=cenote-dive)

Följ vattnet från hyllan till bassängen. Vid krönet är strålarna breda. De smalnar och delar sig när farten ökar. Skummet breder ut sig där vattnet landar. [Prova ett eget vattenfall i byggaren](STUDIO.md#placera-ett-vattenfall).

| [Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=krabi) | [Rio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=sugarloaf) |
| --- | --- |
| [![Kalkstensöarnas urholkade baser](screens/1.3/krabi.jpg)](screens/1.3/krabi.jpg) | [![Branta, välvda bergsidor bakom stranden](screens/1.3/rio.jpg)](screens/1.3/rio.jpg) |
| [Lofoten](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=aurora-pass) | [Bled](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=crown-keep) |
| [![Snö i skårorna på Lofoten](screens/1.3/lofoten.jpg)](screens/1.3/lofoten.jpg) | [![Åsar i flera lager i Bled](screens/1.3/bled.jpg)](screens/1.3/bled.jpg) |
| [Skotska högländerna](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=heather-loop) | [Wadi Rum](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=wadi) |
| [![Dalgång med ljung och bergryggar](screens/1.3/highlands.jpg)](screens/1.3/highlands.jpg) | [![Sandstensbågen upplyst från andra sidan](screens/1.3/wadi-arch.jpg)](screens/1.3/wadi-arch.jpg) |

## Vilken del använder WebGPU?

**Väderpartiklar → Auto** provar en hårdvaruadapter på Mellan och Hög vid regn, snö, havsstänk och damm. Lätta lokala effekter som svävande löv och eldflugor ritas direkt i WebGL. När det står **WebGPU beräknar partiklarnas rörelser** arbetar grafikkortet med vädereffekterna. Hela scenen ritas med WebGL 2. Om WebGPU saknas, försvinner eller svarar för långsamt kan WebGL ta över rörelserna. **WebGL** och **Av** ger egna val. **Av** stoppar partiklarna i luften. En våt brygga behåller sin glans.

På iMac med **Radeon R9 M390 och ANGLE Metal** väljer spelet WebGL för vädret. Under prov i Chrome avbröts grafikdrivrutinen flera gånger när spelet använde båda gränssnitten. På den kombinationen är WebGPU-knappen avstängd, även om webbläsaren kan starta WebGPU. Regn, snö, damm och havsstänk har samma vind, virvlar och ljusvariationer på Mellan och Hög. [Mätprotokollet](QA-1.3.md) skiljer mellan beräkningar, spelprov och ännu oprövade fall.

[Beräkningen](../src/render/particles/kernel.ts) följer vind, gravitation och virvlar. [Två buffertar](../src/render/particles/weather-gpu.ts) låter webbläsaren rita medan nästa resultat kommer. Partikelmotorn styr aldrig bollens fysik. Vid ett avbrott i WebGL pausas spelet. Om en WebGPU-beräkning var aktiv frigör spelet också den enheten. Vädret kan fortsätta i WebGL när bilden är tillbaka. Auto försöker inte öppna samma enhet på nytt när du byter hål. När en sparad runda finns kan du också välja **Ladda om med låg grafik** och sedan **Fortsätt rundan**.

## Följ ett slag

- **Filmisk följkamera** läser den redan spelade bollbanan, drar sig tillbaka med farten och svänger mjukt vid en vallning. Du kan stänga av den separat.
- **Volymetriska ljusstrålar** följer sol, skuggor och dis. De tre [HDRI-himlarna](../THIRD_PARTY_NOTICES.md) bidrar även till glansen på bollen.
- **Rörelseoskärpa på föremål** använder varje rörligt föremåls egen förflyttning. Se på en kvarnvinge i [Kinderdijk](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=kinderdijk). Bollen, siktet och menyerna hålls skarpa.
- **Minskad rörelse** stänger bland annat av följkamerans extra rörelser, väderpartiklar och rörelseoskärpa. **Bollspår, plask och fyrverkerier** har också ett eget reglage.

[Se slaget över vattnet och fyrverkerierna](WORKSHOP.md#följ-bollen) · [Bygg vidare på vädret](EXTENDING.md#väder-ljus-och-små-händelser-under-ett-slag)

### Samma slag, två landningar

| En sandö bredvid greenen | Fritt vatten på samma plats |
| --- | --- |
| [![Bollen ligger i en liten grop i sanden](screens/1.3/island-sand.jpg)](screens/1.3/island-sand.jpg) | [![Vattnet slår ihop över bollen](screens/1.3/island-sea.jpg)](screens/1.3/island-sea.jpg) |

Hamnar du i sand **på banan** kan du putta vidare. Hamnar du utanför banan får du ett pliktslag och fortsätter från föregående slagläge. Prova att se om slaget i slow motion. På stranden flyger de tyngsta sandkornen en kort båge. Vinden tar sedan med sig de finaste kornen. [Provet visar hur träff och poäng kontrollerades](QA-1.3.md#sand-vatten-och-kameran-vid-kanten).

### När bollen går i

| Kyoto | Waitomo | Vík | Tokyo |
| --- | --- | --- | --- |
| [![Rosa blommor över greenen](screens/1.3/blossom.jpg)](screens/1.3/blossom.jpg) | [![Blågröna gnistor under grottaket](screens/1.3/teal.jpg)](screens/1.3/teal.jpg) | [![Isblått ljus mot basaltbågen](screens/1.3/ice.jpg)](screens/1.3/ice.jpg) | [![En rosa ring mot neonskyltarna](screens/1.3/rings.jpg)](screens/1.3/rings.jpg) |

Kameran backar och cirklar runt koppen. Tre smällar följer ljuset och färgerna speglas på greenen. Varje plats har en egen följd av former. Tryck på pilen vid **I koppen!** eller **Enter** för att gå vidare. Stäng av **Publikjubel vid hål** under **Inställningar → Ljud** om du vill höra fyrverkerierna för sig.

## Jämför samma ögonblick

Klicka på en spelbild för att se bilden i full storlek. Samma kamera, vind och tid används i varje bildpar. Menyerna är dolda för att visa hela spelytan.

| Effekt av | Effekt på |
| --- | --- |
| [![Kvarnvinge med tydliga ribbor](screens/1.3/mill-off.jpg)](screens/1.3/mill-off.jpg) | [![Rörelseoskärpa på de snurrande vingarna](screens/1.3/mill-on.jpg)](screens/1.3/mill-on.jpg) |
| [![Solnedgång i Krabi utan ljusstrålar](screens/1.3/sun-off.jpg)](screens/1.3/sun-off.jpg) | [![Varmt solljus i luften mellan palmerna och flaggan](screens/1.3/sun-on.jpg)](screens/1.3/sun-on.jpg) |
| [![Klippbågen i Wadi Rum utan ljusstrålar](screens/1.3/canyon-off.jpg)](screens/1.3/canyon-off.jpg) | [![Diset syns där solen når genom klippbågen](screens/1.3/canyon-on.jpg)](screens/1.3/canyon-on.jpg) |

**Kvarnen** är en provkopia av Kinderdijk med snabbare vingar. Titta på ribborna vid vingarnas ytterkanter och sedan på bollen. **Ljuset** syns tydligast runt flaggan i Krabi och längs klipporna i Wadi Rum. På Lofoten har solen gått ner. Där gav reglaget ingen skillnad i [bildprovet](QA-1.3.md#ljus-i-dis-och-motljus).
