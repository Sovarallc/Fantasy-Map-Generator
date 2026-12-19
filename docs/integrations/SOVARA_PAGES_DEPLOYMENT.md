# Sovara map editor deployment

The repository's existing `.github/workflows/deploy.yml` builds the Azgaar fork with Node.js and publishes the static output via GitHub Pages whenever a commit is pushed to `master`.

The project is intended to be served at `https://sovarallc.github.io/Fantasy-Map-Generator/`. This is separate from the Hostinger-hosted PHP application at `sovara.gg`; no website files or database credentials are modified by the workflow.

The exporter is available from the generator's Export menu as **Download Sovara GeoJSON**. It produces a draft geometry file for review in Sovara's owner World Atlas page; it does not directly publish or synchronize a live world.
