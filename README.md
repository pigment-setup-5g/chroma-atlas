# Chroma Atlas — Historical Pigments & Silk Road Provenance

> *An interactive museum-grade atlas, structured dataset, conservation chemistry simulator, and zero-dependency Python scholar CLI chronicling **18 landmark pigments** from **75,000 BCE to 1831 CE**.*

**Live Interactive Atlas (GitHub Pages):** https://pigment-setup-5g.github.io/chroma-atlas/
**Curator:** [Sienna](https://github.com/pigment-setup-5g) · *Atelier Chromatica*

---

## Features

1. **Engraved Trade-Route Atlas (`js/map.js`)**
   - Equirectangular world projection with continental coastlines, graticule lines, and compass rose.
   - Animated Silk Road, Maritime Monsoon, Transatlantic Galleon, and Mediterranean diffusion arcs linking origins (Badakhshan, Oaxaca, Socotra, Memphis, Huizhou, Siena) to historical workshops.
2. **Chronological Ribbon & Archival Dossiers**
   - Procedural `<canvas>` mineral brushstroke textures with natural granulation.
   - Bilingual EN / 中文 archival stories, chemical formulas, rarity scores, masterworks, and workshop preparation recipes.
3. **Conservator's Mulling Slab (`js/chemistry.js`)**
   - Realistic subtractive pigment mixing via **Kubelka–Munk** reflectance–absorption inversion (`K/S`), so mixing Prussian Blue + Indian Yellow yields rich botanical viridian rather than flat grey.
   - Real-world conservation chemistry checker flagging **sulfide–copper blackening** (*Orpiment + Verdigris*), vellum embrittlement, alkaline fresco bleaching, and arsenic/mercury toxicity protocols.
4. **Zero-Dependency Python Scholar CLI (`scripts/chroma_cli.py`)**
   - Query, search, mix pigments, and inspect dataset statistics directly in the terminal.

---

## Quick Start

### Open the Web Atlas
Simply open [`index.html`](./index.html) in any browser (works directly over `file://` as well as GitHub Pages), or serve locally:

```bash
python3 -m http.server 8080
```

### Use the Python Scholar CLI

```bash
python3 scripts/chroma_cli.py stats
python3 scripts/chroma_cli.py list --family Blue
python3 scripts/chroma_cli.py show ultramarine
python3 scripts/chroma_cli.py mix prussian-blue indian-yellow --ratio 0.5
python3 scripts/chroma_cli.py mix orpiment verdigris
```

### Run Automated Tests

```bash
python3 -m unittest discover -s tests -v
```

---

## Selected Dataset Highlights

| Pigment | Era | Origin | Formula | Conservation Note |
| :--- | :--- | :--- | :--- | :--- |
| **Red Ochre** | c. 75,000 BCE | Blombos Cave, South Africa | $\text{Fe}_2\text{O}_3$ | Chemically inert & lightfast |
| **Egyptian Blue** | c. 2200 BCE | Memphis, Nile Delta | $\text{CaCuSi}_4\text{O}_{10}$ | First human-made synthetic pigment |
| **Tyrian Purple** | c. 1500 BCE | Tyre, Phoenicia | $\text{C}_{16}\text{H}_8\text{Br}_2\text{N}_2\text{O}_2$ | Up to 10,000 sea snails per gram |
| **Orpiment (雌黄)** | c. 1400 BCE | Anatolia & Hunan | $\text{As}_2\text{S}_3$ | Blackens copper greens (`CuS`); origin of *信口雌黄* |
| **Han Purple** | c. 500 BCE | Wei River Valley, China | $\text{BaCuSi}_2\text{O}_6$ | Fired barium-copper silicate on Terracotta Warriors |
| **Maya Blue** | c. 300 CE | Yucatán, Mesoamerica | Indigo + Palygorskite | Acid-proof ancient organic–inorganic nanocomposite |
| **Ultramarine** | c. 550 CE | Badakhshan, Afghanistan | Lazurite | Traveled the Silk Road to Dunhuang & Venice |
| **Prussian Blue** | 1706 CE | Berlin → Dejima → Edo | $\text{Fe}_4[\text{Fe(CN)}_6]_3$ | Berlin accident behind Hokusai's *Great Wave* |

---

## Project Structure

```text
chroma-atlas/
├── index.html               # Semantic archival web application
├── css/styles.css           # Vellum Daylight & Candlelight Study themes
├── data/pigments.json       # Canonical 18-pigment archival dataset
├── js/
│   ├── pigment-data.js      # ES module mirror of pigments.json
│   ├── chemistry.js         # Kubelka-Munk mixing & conservation warnings
│   ├── map.js               # Engraved SVG cartography & animated trade arcs
│   └── app.js               # Interactive timeline, dossier, slab & cabinet UI
├── scripts/chroma_cli.py    # Zero-dependency Python scholar CLI
├── tests/test_chroma.py     # Unit tests (schema, JS/JSON parity, chemistry, CLI)
├── docs/ESSAY.md            # "Colors That Crossed Oceans" historical essay
└── LICENSE                  # MIT License
```

## License

MIT © [Sienna (Atelier Chromatica)](https://github.com/pigment-setup-5g)
