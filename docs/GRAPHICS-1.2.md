# NEXTGEN PUTT · Grafiken i 1.1 och 1.2

[Spela](https://caripson.github.io/NEXTGEN-PUTT/play/) · [Bygg ett hål](WORKSHOP.md) · [Jämför 1.0 och 1.1](GRAPHICS.md) · [Mätningar och testmetod](QA-1.2.md)

## Se förändringen på banan

Bilderna visar utslaget i spelet. Tryck på ett ortsnamn för att välja spelare och se platsen i rörelse. Titta på ljuset över bollen, ytan närmast kameran och detaljerna vid sargen. Växla till översikt för att se hur banan möter omgivningen.

1.2-bilderna är tagna i WebKit med **Hög**, 1024 × 600 och spelets vanliga slagkamera. Tidpunkt, kamerautsnitt och detaljnivå kan skilja sig mellan versionerna. I Tylösand och Wadi Rum har också sandfickornas form ändrats. Alla nio går att spela med [samma serie slag som i 1.1](../tests/fixtures/tour.json).

| 1.1 | 1.2 |
| --- | --- |
| ![Krabi i 1.1](screens/1.1/tour/krabi.jpg) | ![Krabi i 1.2](screens/1.2/tour/krabi.jpg) |
| **[Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?match=krabi)** | Följ reflexen över bryggan. Träet speglar himlen och palmerna. Vid strandkanten bryts ljuset över grunda partier. Titta från sidan efter pålar och krysstag under bryggan. |
| ![Tylösand i 1.1](screens/1.1/tour/tylosand.jpg) | ![Tylösand i 1.2](screens/1.2/tour/tylosand.jpg) |
| **[Tylösand](https://caripson.github.io/NEXTGEN-PUTT/play/?match=tylosand)** | När du siktar mot krönet rör sig axen i vinden på båda sidor om banan. Följ den böjda kanten på en av sandfickorna uppifrån. |
| ![Stockholm i 1.1](screens/1.1/tour/stockholm.jpg) | ![Stockholm i 1.2](screens/1.2/tour/stockholm.jpg) |
| **[Stockholm](https://caripson.github.io/NEXTGEN-PUTT/play/?match=stockholm)** | Längs sjöboden syns pelargoner, kopparrör och reflektioner i fönstren. Skärgårdsbåten passerar mellan klipporna. |
| ![Vík i 1.1](screens/1.1/tour/vik.jpg) | ![Vík i 1.2](screens/1.2/tour/vik.jpg) |
| **[Vík](https://caripson.github.io/NEXTGEN-PUTT/play/?match=vik)** | Vindstrutarna visar samma byar som påverkar putten på bron. Titta genom öppningen mellan basaltpelarna när vågorna når land. |
| ![Kinderdijk i 1.1](screens/1.1/tour/kinderdijk.jpg) | ![Kinderdijk i 1.2](screens/1.2/tour/kinderdijk.jpg) |
| **[Kinderdijk](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kinderdijk)** | Tulpanfält och pilträd kantar kanalerna. Håll utkik efter kvarnvingens skugga när du tar sikte på öppningen. |
| ![Madeira i 1.1](screens/1.1/tour/madeira.jpg) | ![Madeira i 1.2](screens/1.2/tour/madeira.jpg) |
| **[Madeira](https://caripson.github.io/NEXTGEN-PUTT/play/?match=madeira)** | Titta ner från den doserade kurvan i översiktsläget. Klippväggen fortsätter ner till vågorna under banan. |
| ![Wadi Rum i 1.1](screens/1.1/tour/wadi.jpg) | ![Wadi Rum i 1.2](screens/1.2/tour/wadi.jpg) |
| **[Wadi Rum](https://caripson.github.io/NEXTGEN-PUTT/play/?match=wadi)** | Kamelernas fötter följer sandens höjd när de passerar stenvalvet. I förgrunden ligger en sandficka som går att forma om punkt för punkt. |
| ![Kyoto i 1.1](screens/1.1/tour/kyoto.jpg) | ![Kyoto i 1.2](screens/1.2/tour/kyoto.jpg) |
| **[Kyoto](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kyoto)** | Stenlyktorna kastar ljus längs rännorna i skymning. Vrid kameran en bit åt sidan för att se bambuns blad mot undervegetationen. |
| ![Singapore i 1.1](screens/1.1/tour/singapore.jpg) | ![Singapore i 1.2](screens/1.2/tour/singapore.jpg) |
| **[Singapore](https://caripson.github.io/NEXTGEN-PUTT/play/?match=singapore)** | Titta bortom räcket på första taket. Pariserhjulet, ljusträden och trafiken rör sig i olika takt bland byggnader med belysta rum. |

[Jämför alla nio i översikt](screens/1.2/tour/overview.jpg) eller [rakt uppifrån](screens/1.2/tour/top.jpg). I Kyoto ser du den övre rännan korsa den undre. I Krabi syns de två vägarna till ön.

## Kraftmätaren på banan

[Dra bollen bakåt och sikta i samma drag](WORKSHOP.md#sikta-och-ladda-i-samma-drag). Mätaren följer banans höjd och vänder vid en vall om du valt den hjälpen. Markeringarnas bredd, färg och antal visar kraften. Pilen vid startpunkten visar riktningen även vid ett [brett diagonaldrag](screens/1.2/pull-wide.jpg). Poängrutan viker undan om bollen passerar över den.

När du drar i bollen fylls även [ringen runt pilen](../src/ui/BallGrip.tsx) med grönt, gult och korallrött. De 20 strecken går att läsa även när hela [128-metersbanan syns i toppvyn](screens/1.2/pull-top.jpg).

[Avstånden](../src/render/meter.ts) räknas i skärmpixlar så att markeringarna går att skilja åt även längre bort. [Ritningen](../src/render/aim.ts) återanvänder samma geometri när bara kraften ändras.

## Nio utslag i stående format

I en smal vy tar bollen mer plats i bredd. Utrymmet under den behövs för ett helt drag. När koppen hamnar utanför bilden visar en liten flagga åt vilket håll du kan vrida siktet. Tryck på ett ortsnamn för att välja hålet, eller på bilden för att förstora den.

<details>
<summary>Följ ett snabbspel från Krabi via de åtta andra banorna</summary>

Bilderna kommer från [ett sammanhängande spelprov](QA-1.2.md#från-krabi-till-krabi) med Auto i WebKit på Mac, 390 × 844 CSS-pixlar och simulerad pixeltäthet 2. Bilderna sparades med en bildpunkt per CSS-pixel.

| [Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?match=krabi) | [Tylösand](https://caripson.github.io/NEXTGEN-PUTT/play/?match=tylosand) | [Stockholm](https://caripson.github.io/NEXTGEN-PUTT/play/?match=stockholm) |
| --- | --- | --- |
| [![Utslaget i Krabi](screens/1.2/portrait/krabi.jpg)](screens/1.2/portrait/krabi.jpg) | [![Utslaget i Tylösand](screens/1.2/portrait/tylosand.jpg)](screens/1.2/portrait/tylosand.jpg) | [![Utslaget i Stockholm](screens/1.2/portrait/stockholm.jpg)](screens/1.2/portrait/stockholm.jpg) |

| [Vík](https://caripson.github.io/NEXTGEN-PUTT/play/?match=vik) | [Kinderdijk](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kinderdijk) | [Madeira](https://caripson.github.io/NEXTGEN-PUTT/play/?match=madeira) |
| --- | --- | --- |
| [![Utslaget i Vík](screens/1.2/portrait/vik.jpg)](screens/1.2/portrait/vik.jpg) | [![Utslaget i Kinderdijk](screens/1.2/portrait/kinderdijk.jpg)](screens/1.2/portrait/kinderdijk.jpg) | [![Utslaget i Madeira](screens/1.2/portrait/madeira.jpg)](screens/1.2/portrait/madeira.jpg) |

| [Wadi Rum](https://caripson.github.io/NEXTGEN-PUTT/play/?match=wadi) | [Kyoto](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kyoto) | [Singapore](https://caripson.github.io/NEXTGEN-PUTT/play/?match=singapore) |
| --- | --- | --- |
| [![Utslaget i Wadi Rum](screens/1.2/portrait/wadi.jpg)](screens/1.2/portrait/wadi.jpg) | [![Utslaget i Kyoto](screens/1.2/portrait/kyoto.jpg)](screens/1.2/portrait/kyoto.jpg) | [![Utslaget i Singapore](screens/1.2/portrait/singapore.jpg)](screens/1.2/portrait/singapore.jpg) |

</details>

## Bygg vidare i tre andra miljöer

Bilderna öppnar redigerbara kopior. Välj **3D** för att se hur hålet är byggt och **Provspela** för att se hur det ser ut från bollens höjd.

| [Soltemplet](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=temple) | [Kristallagunen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=lagoon) | [Havsborgen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=keep) |
| --- | --- | --- |
| [![Pyramidporten i Giza](../src/welcome/pictures/temple.webp)](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=temple) | [![Bollen på bryggan i grottan](../src/welcome/pictures/lagoon.webp)](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=lagoon) | [![Vägen in i borgen](../src/welcome/pictures/keep.webp)](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=keep) |
| Ställ en sfinx intill vägen. Placera en pyramidport över den och testa hur mycket rum bollen får. | Prova kristaller, vattenfall och en strålkastare i grottan. Flytta ljusets mål tills du ser bollen mot den mörka öppningen. | Sätt en lägereld vid infarten, prova skymning och följ lågornas ljus över sten och trä. |

## Prova ljuset själv

[Ta en bild utan reglage](WORKSHOP.md#ta-en-egen-bild-av-banan) med bildknappen i byggaren. Här är Krabi som egen bana med norrsken. Välj **Kvällssol** för varmt ljus över bryggan.

[![Krabi i nattljus, med norrsken som tillval i Course Studio](screens/1.2/krabi-polar.png)](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=krabi)

[Spela Kust till kust](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kust-till-kust) för att se kvällsljuset och natthimlen över samma hopp. Du kan [göra en egen variant](ROUND.md) och låta lyktorna lysa upp greenen.

Öppna [Lotusdammen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=lotusdammen) och välj **Ljus och vind** eller tryck **W**. Vrid kompassen så att skuggorna faller över greenen. Välj **Norrsken** och dra ned dagsljuset under 50 %. Växla mellan före och efter och vandra längs banan under **Tid**. Spara med bocken **Bygg** när du är nöjd. Du kan ångra hela ändringen med ett tryck.

![Bollkameran och ljuskompassen i Lotusdammen](screens/1.2/sky.jpg)

På [Pendelbron](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=pendelbron) kan du välja **Hindertider**. Dra tidslinjen långsamt och följ både pendeln och dess skugga. Varje turkos sträcka visar när bollen får plats vid den markerade linjen. [I bygguiden kan du prova olika avgångstider](WORKSHOP.md#när-ska-jag-slå).

![Pendelns läge och öppningarna vid de tre hindren](screens/1.2/timing.jpg)

## Två vägar på en liten skärm

I [Norrskensbukten](https://caripson.github.io/NEXTGEN-PUTT/play/?match=norrskensbukten) syns hindret på bron från utslaget. På en smal skärm ser du bara kanten av grottan till vänster. Växla till översikt för att se var gången slutar och hur du kan valla på väg ut ur den. [Prova att flytta ljuset eller ändra hindrets fart](WORKSHOP.md#två-vägar-genom-norrskensbukten).

| Från bollen | Översikt | Rakt uppifrån |
| --- | --- | --- |
| ![Utslag mot fyren](screens/1.2/norrsken-mobile.jpg) | ![Översikt med grottan till vänster](screens/1.2/norrsken-mobile-overview.jpg) | ![Kustens form och vägen genom grottan](screens/1.2/norrsken-mobile-top.jpg) |

WebKit på Mac, 390 × 844 CSS-pixlar, **Auto**, kraftreglaget till vänster. Jämför med [samma utslag på en bred skärm](screens/1.2/norrsken.jpg).

## När du zoomar ut från din egen bana

Här är samma 128 meter långa provbana i två arbetsversioner av 1.2. I den högra bilden går skummet längs vikarna och talldungarna fortsätter förbi utslaget. Banan är 126 meter från boll till hål. Bilderna är tagna med **Låg** på samma skärm.

| Tidigt i arbetet | Med strand och vegetation längs hela hålet |
| --- | --- |
| [![Rak kant på den tidigare stranden](screens/1.2/early-coast.jpg)](screens/1.2/early-coast.jpg) | [![Vikar, skum och talldungar runt en lång raksträcka](screens/1.2/coast.jpg)](screens/1.2/coast.jpg) |

[Alla tolv miljöer från bollhöjd](screens/1.2/long-shot.jpg) · [Översikt](screens/1.2/long-overview.jpg) · [Rakt uppifrån](screens/1.2/long-top.jpg)

[Provfilen](measurements/1.2/long-cameras.ngputt.json) har en likadan sträcka i varje miljö. Den är gjord för att kontrollera kamerorna. Om du importerar den får du tolv kopior och en spellista. Vill du i stället jämföra dina egna hål kan du [köra bildkontrollen på en export](PUBLISHING.md#check-your-own-course-in-all-three-cameras).

## Så ritas bilden

- [Vågskummet](../src/render/coast.ts) i Tylösand följer skärningen mellan sanddynerna och vattenytan. [Två öar och tre vattennivåer](../tests/shoreline.test.ts) testar att skummet ligger kvar vid rätt strand.
- [Vattnet](../src/render/surfaces/caustics.ts) samlar ljus från brytningen i en vågyta. [Speglingen](../src/render/surfaces/reflection.ts) begränsas till synliga områden som kan reflektera omgivningen.
- [Bryggans stöd](../src/render/objects/pier.ts) följer de faktiska bandelarna. Där en bana går under en bro behövs fri väg för bollen. [Stranden](../src/render/objects/strand.ts) följer även en [egenritad kust](../src/editor/coastline.ts).
- [Lokala ljuskällor](../src/render/surfaces/practicals.ts) ger bland annat elden och lyktorna ett varmt sken i hög grafik. [Kameran](../src/render/camera.ts) anpassar utsnittet för en smal skärm.
- [Körsbärsbladen](../src/render/objects/petal.ts) i Kyoto har två tunna, böjda halvor. Välj **Miljö → Atmosfär → Kronblad** för att prova blombladen på en egen bana. Blad, snö, regn och eldflugor tonar bort vid siktlinjerna till bollen och koppen. Med **Minskad rörelse** försvinner partiklarna helt. [Se hur effekten testas](QA-1.2.md#skydd-för-boll-och-kopp).
- [Vindstrutarna](../src/render/objects/windsock.ts) läser vinden i spelet. [Koi och fjärilar](../src/render/objects/wildlife.ts) följer vägar du kan rita själv. De är dekor. [Mekaniska hinder](../src/course/kinematics.ts) har en gemensam rörelsemodell för visning och kollision.

Välj **Auto** som utgångspunkt och jämför med **Hög** på en snabb enhet. Du kan själv [mäta bildtider](CONTROLS.md#check-performance-on-this-device) under spel. Grafikinställningen påverkar hur mycket av omgivningen som ritas och med vilken upplösning. Samma slag, underlag, vind och hinder gäller på alla nivåer.
