# NinjaType web fonts

Latin WOFF2 subsets downloaded from Google Fonts on 25 October 2026:

- Bagel Fat One, normal 400: https://fonts.gstatic.com/s/bagelfatone/v2/hYkPPucsQOr5dy02WmQr5Zkd4Blsv98eWbI.woff2
- Nunito, normal 400–600: https://fonts.gstatic.com/s/nunito/v32/XRXV3I6Li01BKofINeaBTMnFcQ.woff2

Both fonts are distributed under the SIL Open Font License 1.1. The unmodified license files are included beside the fonts. Original sources: https://github.com/google/fonts/tree/main/ofl/bagelfatone and https://github.com/google/fonts/tree/main/ofl/nunito.

`nunito-card-regular.ttf` and `nunito-card-bold.ttf` are static 400/800 instances for server-rendered share PNGs, generated with fontTools 4.60.1 from [Nunito's variable TrueType source](https://github.com/google/fonts/blob/main/ofl/nunito/Nunito%5Bwght%5D.ttf) on 7 November 2026. They use the same included Nunito OFL license. The image endpoint loads only these local font assets; no remote fonts or system fonts are required.

Noto Sans Arabic (Arabic subset, normal 400 and 700) for the `/ar/` pages, downloaded on 29 November 2026 from the Fontsource package `@fontsource/noto-sans-arabic` 5.3.0 (https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-400-normal.woff2 and `…-700-normal.woff2`). Distributed under the SIL Open Font License 1.1; the license is in `noto-sans-arabic-OFL.txt`. Source: https://github.com/notofonts/arabic. The `@font-face` rules use a `unicode-range` limited to Arabic blocks, so English pages never download it.
