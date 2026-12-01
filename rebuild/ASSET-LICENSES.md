# Asset provenance

- Architecture, armillary rings, Moon geometry, plinths, and stars are original procedural geometry in `src/scene.tsx`. The Moon is an artistic terrain model and does not depict a geographic map of lunar craters.
- The Tarot mesh uses an original ornamental card back. The catalogue and draw use the historical Rider–Waite–Smith artwork URLs listed by Taro’s Tarot 1.0.2. The source identifies them as Holly Voley scans of Pamela Colman Smith's 1909 artwork and describes the original artwork as public domain. The accompanying dataset is CC BY 4.0. The manifest retains the source image URLs and the application links to provenance and rights information. No 1971 recolouring is bundled.
- Tarot attribution and terms: https://tarostarot.com/tarot-card-data
- Historical interpretation: https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot/Part_3
- Astronomy Engine is MIT licensed. The current build does not bundle Swiss Ephemeris.

## Staging asset update

- The original observatory GLB was modeled in Blender. `tools/model_observatory.py` reproduces it. Its named metallic/roughness materials and five merged meshes use Three.js procedural environment reflections.
- Lunar albedo is a 1536 × 768 derivative of NASA SVS CGI Moon Kit 2025 LROC color. Elevation is the LOLA 4-pixels-per-degree half-meter grid resampled to 360 × 180. Both maps are centered on 0°; the height conversion uses 1727.4 km plus the stored value multiplied by 0.0005 km. The broadly accurate global surface is intended for inspection at a distance and does not have landing-scale resolution. https://svs.gsfc.nasa.gov/4720/
- A same-origin low-resolution atlas was prepared from Taro’s Tarot’s WebP redistribution of the 1909 public-domain deck. The atlas is a reduced-size rearrangement of 78 scans; catalogue credits identify Pamela Colman Smith and Holly Voley. https://tarostarot.com/tarot-card-data
- Historical meanings are extracted from StarTarot, *StarTarot English RWS Historical Meanings and Golden Dawn Correspondences*, v1.1.0, DOI 10.5281/zenodo.22917681, CC BY 4.0. The site renders Waite's English wording, including additional meanings where available, and distinguishes Golden Dawn correspondences. Data was reshaped to catalogue IDs. https://doi.org/10.5281/zenodo.22917681 · https://creativecommons.org/licenses/by/4.0/

## Chamber models and GPU texture

The four chamber mounts under `public/chambers` are original Blender geometry. Regenerate with `blender -b --python tools/model_chambers.py -- /tmp/horary-chambers` and pack each GLB with the pinned `gltfpack -c -km`. The Moon KTX2 is a derived encoding of the existing NASA LROC albedo. Decode the existing Base64 WebP, convert it to PNG, then encode with `basisu -ktx2 -y_flip -mipmap -q 180`. The runtime transcoder is copied from the pinned Three.js package during build.

## Observatory stonework

Poly Haven's [Gothic Statue](https://polyhaven.com/a/gothic_statue) provides the scanned geometry and PBR maps for the observatory's paired stone figures. [Marble 01](https://polyhaven.com/a/marble_01) provides the floor's base color, OpenGL normal and roughness maps. Both are [CC0](https://polyhaven.com/license). The model is repacked with Meshopt and the floor maps are local WebP files.

## World background artwork

The four WebP plates under `public/worlds/` are generated HORARY environment artwork. They provide the distant visual layer. Interactive instruments, candles, the Moon, and card geometry are separate WebGL objects. The lunar artwork is illustrative; the Moon object retains the documented lunar data.

The Tarot and Horary studies use local WebP derivatives of Poly Haven's [Dark Wood](https://polyhaven.com/a/dark_wood) base color, OpenGL normal, and roughness maps (CC0). These are materials on interactive geometry.
The Tarot study also includes the [Antique Ceramic Vase](https://polyhaven.com/a/antique_ceramic_vase_01) and [Wooden Bookshelf Worn](https://polyhaven.com/a/wooden_bookshelf_worn) from Poly Haven (CC0), repacked as Meshopt GLBs with embedded materials.
