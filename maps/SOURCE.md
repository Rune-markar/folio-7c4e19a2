# Historical map data

The GeoJSON files in this directory are year-specific extracts from CShapes
2.0, published by ETH Zurich's International Conflict Research group:

https://icr.ethz.ch/data/cshapes/

For each displayed year, features valid on July 1 were extracted from the raw
CShapes 2.0 GeoJSON. The original geometry is preserved in WGS 84; only unused
attributes were removed to reduce the files served by the application.

Citation: Schvitz, Rüegger, Girardin, Cederman, Weidmann, and Gleditsch,
"Mapping the International System, 1886-2019: The CShapes 2.0 Dataset."

Included extracts: 1914, 1920, 1923, 1940, 1943, 1946, 1947, 1965,
1966, 1983, 1985, 1986, 1987, 1993, 1994, and 2018.

The 1947 extract also includes a locator outline named `Saar Protectorate`.
CShapes does not encode Saar as a separate feature, so the locator uses the
present-day Saarland administrative boundary from OpenStreetMap/Nominatim
(ODbL 1.0). The atlas labels this limitation instead of presenting it as an
exact reconstruction of the temporarily enlarged 1947 boundary.

The 1943 France entry deliberately renders the CShapes feature as an outline,
not as a filled Vichy-controlled territory. By July 1, 1943, metropolitan
France was entirely under Axis occupation: most of it under German occupation,
with the southeast and Corsica under Italian occupation. Vichy is shown only
as the seat of the collaborating government. Historical interpretation was
checked against the French Ministry of Armed Forces' Chemins de memoire:

https://www.cheminsdememoire.gouv.fr/fr/revue/1943-reprendre-loffensive
https://www.cheminsdememoire.gouv.fr/fr/septembre-1943-la-liberation-de-la-corse

The Japanese occupation-note entries for the Philippines, Burma, Malaya, and
China follow the same conservative rule. CShapes represents the political-unit
outer boundaries for the selected date, not wartime front lines or complete
areas of effective control, so the atlas renders those features as outlines and
labels the limitation. The Hong Kong entries use a location marker because the
served CShapes extracts do not contain a separate Hong Kong boundary. Philippine
currency-period interpretation was checked against the Bangko Sentral ng
Pilipinas history of Philippine money:

https://www.bsp.gov.ph/Pages/CoinsAndNotes/HistoryOfPhilippineMoney/HistoryOfPhilippineMoney.aspx

The 1940 China feature includes territory shown by the Manchukuo approximation.
The Chinese currency periods using that extract show China's outer boundary
as a solid line and the Manchukuo approximation as a separate dashed line.
Neither outline is filled. The Manchukuo entry highlights the approximation
when it is itself selected.

The atlas first loads `display/coast.json.gz` for the 2018 base map and, on
demand, `display/history.json.gz` for the other years. These are drawing caches
derived from the original GeoJSON. They store the same projected SVG paths
(including all islands and holes), feature properties and full-precision
camera calculations used by the browser. Identical rings are shared across
years, with signed references preserving the original direction. Rebuild both
together with `node scripts/build-map-drawings.mjs` after changing map data
or projection code. Run it with `--check` to verify the committed files.

The per-year fallback file under `display/` stores the same
coordinates as integer deltas in encoded-polyline format (six decimal places),
compressed with gzip. All feature properties, rings and polygon parts survive
the round trip. Regenerate these files with `node scripts/pack-atlas.mjs`; the
generator compares each decoded feature collection with the original. The
original GeoJSON is also the fallback for browsers without gzip stream support.
