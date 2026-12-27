# NEXTGEN PUTT · Grafiken i 1.0 och 1.1

[Spela](https://caripson.github.io/NEXTGEN-PUTT/play/) · [Banguide](TOUR.md) · [Egna miljöer och hinder](EXTENDING.md) · [Bildtider och testmetod](QA-1.1.md)

Bilderna är skärmbilder från spelet. Varje par visar samma utslagsplats med spelets ordinarie slagkamera i respektive version. De nio [banfilerna](../public/holes/) är identiska i 1.0 och 1.1. Kamerahöjd, utsnitt, ljus, detaljnivå och ögonblick varierar. Klicka på en bild för att öppna den i full storlek.

| 1.0 · tidigare | 1.1 · nu |
| --- | --- |
| ![Krabi 1.0](screens/tour/krabi.jpg) | ![Krabi 1.1](screens/1.1/tour/krabi.jpg) |
| **[Krabi](https://caripson.github.io/NEXTGEN-PUTT/play/?match=krabi)** | Låg sol över bryggan. Träets ådring, skarvar och reflexer följer brädorna. Båtar och svall följer egna, slutna vägar. |
| ![Tylösand 1.0](screens/tour/tylosand.jpg) | ![Tylösand 1.1](screens/1.1/tour/tylosand.jpg) |
| **[Tylösand](https://caripson.github.io/NEXTGEN-PUTT/play/?match=tylosand)** | Dyner, strandråg, badvaktstorn, segelbåtar och skum vid strandkanten. |
| ![Stockholm 1.0](screens/tour/stockholm.jpg) | ![Stockholm 1.1](screens/1.1/tour/stockholm.jpg) |
| **[Stockholm](https://caripson.github.io/NEXTGEN-PUTT/play/?match=stockholm)** | Utsikten mellan sjöbodarna, klipporna och den passerande skärgårdsbåten. Mässingssargen visar var bollen kan vallas. |
| ![Vík 1.0](screens/tour/vik.jpg) | ![Vík 1.1](screens/1.1/tour/vik.jpg) |
| **[Vík](https://caripson.github.io/NEXTGEN-PUTT/play/?match=vik)** | Vindutsatt bro, svart sand och grupper av basaltpelare i diset. |
| ![Kinderdijk 1.0](screens/tour/kinderdijk.jpg) | ![Kinderdijk 1.1](screens/1.1/tour/kinderdijk.jpg) |
| **[Kinderdijk](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kinderdijk)** | Tegel, vass och trä. Porten och vingarnas skugga syns genom öppningen. |
| ![Madeira 1.0](screens/tour/madeira.jpg) | ![Madeira 1.1](screens/1.1/tour/madeira.jpg) |
| **[Madeira](https://caripson.github.io/NEXTGEN-PUTT/play/?match=madeira)** | Blommande sluttningar och berg runt den doserade kurvan. |
| ![Wadi Rum 1.0](screens/tour/wadi.jpg) | ![Wadi Rum 1.1](screens/1.1/tour/wadi.jpg) |
| **[Wadi Rum](https://caripson.github.io/NEXTGEN-PUTT/play/?match=wadi)** | Sandstenens lager, varma klippväggar och den ljusa sandfickan. |
| ![Kyoto 1.0](screens/tour/kyoto.jpg) | ![Kyoto 1.1](screens/1.1/tour/kyoto.jpg) |
| **[Kyoto](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kyoto)** | Bambu, trä, lyktor och körsbärsblom runt de två korsande rännorna. |
| ![Singapore 1.0](screens/tour/singapore.jpg) | ![Singapore 1.1](screens/1.1/tour/singapore.jpg) |
| **[Singapore](https://caripson.github.io/NEXTGEN-PUTT/play/?match=singapore)** | Upplysta fönster, markeringar längs takterrasserna och blått kvällsljus. |

## Sista ljuset i Krabi

Tre bilder från samma bolläge i [Last Light](https://caripson.github.io/NEXTGEN-PUTT/play/?match=krabi). Ett [gemensamt värde för dagsljus](../src/simulation/world.ts) förändras under 132 sekunders speltid när solnedgången är på. Lägg märke till lyktskenet, himlen, plankornas reflexer och var båtarna befinner sig. [Bildprovet](../tools/gallery.ts) låter scenen spela vidare mellan bilderna.

| Sol över bryggan | Kväll | Skymning |
| --- | --- | --- |
| ![Låg sol över vattnet](screens/1.1/sunset-start.jpg) | ![Lyktor vid puttens avstamp](screens/1.1/sunset-evening.jpg) | ![Varmt sken över plankorna i skymning](screens/1.1/sunset-dusk.jpg) |

## Från landskap till egen bana

Alla tolv miljöer registreras i [environments.ts](../src/render/environments.ts). En plats har en egen 3D-modul, en färgpalett och ett urval material. Course Studio kan byta plats på ett hål utan att flytta delarna. Med [väder](../src/render/weather.ts) kan man även lägga till regn, snö, dimma, kronblad eller eldflugor.

| [Soltemplet](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=temple) | [Kristallagunen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=lagoon) | [Havsborgen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=keep) |
| --- | --- | --- |
| ![Pyramider och palmer i Giza](../src/welcome/pictures/temple.webp) | ![Grotta vid en lagun](../src/welcome/pictures/lagoon.webp) | ![Borg på höglandet](../src/welcome/pictures/keep.webp) |
| [Giza](../src/render/giza.ts) · Pyramidport | [Cenote](../src/render/cenote.ts) · Grotta | [Höglandet](../src/render/highlands.ts) · Borgport |

Rubrikerna öppnar redigerbara kopior i Course Studio. Prova att flytta ett valv och ändra dess bredd. Dekorativa pyramider, palmer och torn går att placera fritt. De spelbara portarna använder samma mått i 3D-modellen och i [kollisionsberäkningen](../src/course/obstacles.ts).

## Vad som faktiskt ritas

- I spelvyn byggs klippor, växtlighet, byggnader, båtmodeller och bana av kod. [Materialbilderna](../src/render/maps/) ger bland annat trä, klippor, blad och moln sina detaljer. [Underlagen](../src/render/surfaces/ground.ts) och [himlen och vattnet](../src/render/surfaces/climate.ts) reagerar på ljus, vind och kamera.
- I [välkomstguiden](../src/welcome/Invitation.tsx) används stillbilder från spelet så att spelaren kan läsa och prova en putt utan att ladda 3D-motorn. [Bildverktyget](../tools/postcards.ts) tar vyerna direkt från en spelkamera. [Delbiblioteket](../tools/previews.ts) skapas på motsvarande sätt.
- För att ändra en yta eller uppdatera en vy finns [originalprompter och kommandon](../art/materials/). För att lägga till en ny modell finns [ett kodexempel med en träpollare](EXTENDING.md#lägg-till-en-dekoration).
