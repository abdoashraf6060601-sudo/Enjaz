ENJAZ - WORKING RELEASE V89
===========================

This archive contains the latest local Enjaz project working directory used for the V89 update.

Included:
- Front-end application files: index.html, app.js, styles.css, i18n.js, enjaz_v61.js, config.js.
- PWA files: sw.js, manifest.webmanifest, icons and delivery hero assets.
- SQL/release notes already present in this working directory: V65, V66 and V67 related files.
- MAP_UPDATE_V89.txt with the OpenFreeMap + MapLibre change summary.

V89 map update:
- Customer map and courier tracking use MapLibre with the OpenFreeMap Liberty style when Google Maps is not configured.
- Delivery-zone overlays are rendered on the customer map.
- The admin delivery-zone editor remains on Leaflet/Leaflet.draw to preserve polygon editing.
- Leaflet fallback remains available if MapLibre fails to initialize.
- Search remains based on Photon. A turn-by-turn routing line and live ETA engine are not included in this map update.

Validation performed for this archive:
- node --check passed for app.js, enjaz_v61.js, i18n.js, config.js and sw.js.
- A live browser/mobile rendering test was not completed in this environment.

Important deployment notes:
- Review config.js and confirm the intended public Supabase project URL and anon key before deployment. Never place service-role keys or other secrets in client-side files.
- The Supabase database changes V70-V88 were applied to the connected Supabase project in the prior work session; their migration source files are not present in this local working directory/archive. Do not re-run or assume those migrations are bundled here.
- External integrations that require credentials or account setup (for example Gemini parsing and WhatsApp Business Cloud API) still depend on their respective configuration. WhatsApp automation was intentionally deferred pending a WhatsApp Business number.
- This archive is the latest local project source package; it is not a claim that a production deployment or full end-to-end mobile test has been completed.
