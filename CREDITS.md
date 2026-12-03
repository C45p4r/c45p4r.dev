# Credits

Every third-party asset used on c45p4r.dev: models, textures, HDRIs, fonts, sounds, music, shaders, code that isn't an npm dependency. The About page lists these.

| Asset | Used for | Source | Author | Licence | Changes made |
| --- | --- | --- | --- | --- | --- |
| Inter | Page and HUD text (`public/fonts/inter-latin.woff2`); with the tailed l made default, the gantry, light-box and cluster lettering as "Inter Sign" (`inter-sign.woff2`) | [google/fonts](https://github.com/google/fonts/tree/main/ofl/inter), upstream [rsms/inter](https://github.com/rsms/inter) | The Inter Project Authors | SIL OFL 1.1 (`public/fonts/OFL-Inter.txt`) | Subset to Latin, optical size pinned at 14, weights narrowed (400–700; 400–800 for Inter Sign); Inter Sign has cv05 frozen into the default glyphs and is renamed |
| JetBrains Mono | Keyboard keys on the HUD panels (`public/fonts/jetbrains-mono-latin.woff2`) | [google/fonts](https://github.com/google/fonts/tree/main/ofl/jetbrainsmono), upstream [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono) | The JetBrains Mono Project Authors | SIL OFL 1.1 (`public/fonts/OFL-JetBrainsMono.txt`) | Subset to ASCII, weights 400–600 |
| Noto Sans TC | Chinese on the gantry panels and the city's light boxes, as "Noto Sans TC Sign" (`public/fonts/noto-sans-tc-sign.woff2`) | [google/fonts](https://github.com/google/fonts/tree/main/ofl/notosanstc) | Adobe and Google (Source Han Sans / Noto CJK) | SIL OFL 1.1, Reserved Font Name "Source" (`public/fonts/OFL-NotoSansTC.txt`) | Subset to the 113 characters the scene draws, weights 500–900, renamed; rebuilt by `scripts/subset-fonts.py` |

Reference only, not shipped: Lexus UK press photos of the CT 200h interior (2018–current), editorial use only. Kept locally, never committed or served.
