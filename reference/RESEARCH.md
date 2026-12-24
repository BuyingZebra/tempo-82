# What the reference LCD rests on

The aim: how an LCD like that of the Seiko M159 chronograph (1977) would show our content.
This file says how good the evidence for each value is. `data.js` holds the values and is
shown on the page. No display was measured. Researched to December 2026.

- **Seiko**: a source about Seiko's own displays
- **Period**: a source about the same kind of display, by another maker or in general
- **Modern**: only a present-day source
- **None**: no source found, so the value is our assumption

## The crystal

| Value | Evidence | What was found |
|---|---|---|
| Twisted crystal between polarizers | Seiko | Seiko's 1973 watch was the first product to use it [1] |
| 3 V on, 0 V off | Period | Given for watch displays wired one lead to a segment [1]. The M159 guide shows separate leads [2] |
| E7 | Seiko for the family | Seiko used only cyanobiphenyls for volume production of digital watches [1]. E7, from 1974, is the best known mixture of them. Seiko's own mixture is unpublished, and later came from Merck and Chisso |
| 10 µm thick | Period | Sharp: about 10, both for rubbed and for coated glass [3]. Laboratory cells of 1979: about 11 [4]. It was 9 until December 2026, which no source supports better |
| 2° lean at the walls | Period | Raynes, who made E7, got about 2° by rubbing, and found about 25° from coating unsuitable because the picture suffered [1]. Displays sealed with molten glass needed coating, and E7 made rubbing practical [5]. Which way Seiko took was not found |
| Stiffness, response to voltage | Modern | Values quoted for E7 [6]. The response to voltage is at 20 °C, and we use it at 25 °C |
| Turning viscosity | Modern | Merck values at four temperatures, read between |
| Flow of the liquid | Modern | Values of 5CB, about half of E7, from Stewart's book. They reproduce the three figures of a 2025 paper [7]. That paper uses the same book, so it confirms our copy and is not a second measurement |

The history [1] draws on Yoshio Yamazaki of Suwa Seikosha. Seiko's watches came from two
companies, Suwa and Daini Seikosha, and which one made the M159 was not found.

## The light

| Value | Evidence | What was found |
|---|---|---|
| Order of the layers | Period | Museum survey of Japanese LCDs [8] |
| Rear glass .55 mm, film .20 mm | Period | Hitachi patent, which gives the total only [9] |
| Reflector aim | Period | One of the curves in a 1975 patent [10] |
| Reflector grain | Seiko | Measured on a photo of an M159-5039 [11], so it includes camera noise. Softened to 35% by choice |
| Polarizer colour and strength | Modern | No spectrum of the 1970s was found |
| Frame height, reflector strength | None | |
| Cover glass of the watch | None | Left out. Seiko part BA0W70GN; its thickness was not found |

## Checks

| Check | Result |
|---|---|
| Six mixtures measured in 1979 [4], each with its own properties: voltages for 10% and 90% | within 11% |
| The same six: time to darken at 3 V, once the unpublished turning viscosity is fitted to the time to clear | from about 6% too quick to 37% too slow |
| Tilt against the textbook balance, solved another way | voltages agree within 0.5% |
| Resting light against the Gooch and Tarry formula | within .004 |
| The whole picture against about 600 separate rays, by other code | differs by 1 to 1.5 of 255 on average, 8.5 at worst |

All but the last run in `tests/reference.test.mjs`. The last was run by hand at 10 µm in
December 2026 and does not cover the grain or the frame's shadow.

No fade was ever published for a Seiko watch. The six mixtures check the calculation, not
the watch. Until December 2026 the test compared E7 with the range of those six, in thicker
cells with a much larger lean and at another temperature, which proved little.

## How much the uncertain values matter

Darkening and clearing, in ms:

| | Darkens | Clears | Contrast |
|---|---|---|---|
| **As shown: 10 µm, 2°, 25 °C** | **104** | **69** | **18.6** |
| 9 µm | 84 | 58 | 19.3 |
| 11 µm | 127 | 80 | 18.2 |
| 20° lean, as from coated glass | 49 | 91 | 19.7 |
| 20 °C | 139 | 92 | 18.6 |
| 30 °C | 79 | 52 | 18.6 |

Temperature is applied to the viscosity only.

## Against the photo

| | Calculated | Photo [11] |
|---|---|---|
| Background against ink | 18.6 : 1 | about 17.8 : 1 |
| Ink's red, green, blue, as a share of the background | 2.7, 5.6, 11.4% | 3.7, 5.6, 10.5% |
| Background colour | slightly green | neutral grey |

The photo's light, camera and editing are unknown, so nothing is adjusted to it. The history
calls Seiko's displays of 1975 on "white" [1]. Together these suggest that our background is
too green, most likely because of the modern polarizer. It stays until there is a period
spectrum to replace it.

## Still wanted

A spectrum of a 1970s polarizer; the M159's crystal mixture, thickness and wall treatment;
the thickness of its glass and cover; E7's own flow values (Wang and others, Liquid Crystals
33, 2006, estimates them, but its table could not be read).

## Sources

1. H. Kawamoto, "The History of Liquid-Crystal Displays", Proc. IEEE 90, 2002, pp. 460–500. <https://home.physics.leidenuniv.nl/~eliel/teaching/fmt/kawamoto-history_of_lcds-procieee-2002.pdf>
2. Seiko M159 guide, 1977. <https://www.theseikoguy.com/movements/m159>
3. Sharp, US 4,083,099, first filed 1975. <https://patents.google.com/patent/US4083099A/en>
4. M. Schadt and F. Müller, Revue de Physique Appliquée 14, 1979, p. 265. <https://hal.science/jpa-00244586v1>
5. "The fiftieth anniversary of the liquid crystal display", 2018. <https://eprints.whiterose.ac.uk/id/eprint/137879/>
6. arXiv 2003.09706. <https://arxiv.org/abs/2003.09706>
7. arXiv 2508.14826. <https://arxiv.org/abs/2508.14826>
8. Kahaku, survey of Japanese LCDs. <https://sts.kahaku.go.jp/albums/abm.php?d=3277&f=abm00011055.pdf&n=092.pdf>
9. Hitachi, US 4,540,242, first filed 1979. <https://patents.google.com/patent/US4540242A>
10. US 4,106,859, filed 1975. <https://patents.google.com/patent/US4106859A>
11. Auction photo of an M159-5039. <https://www.ebth.com/items/11711461-1977-seiko-digital-lcd-stainless-steel-chronograph-quartz-wristwatch>
