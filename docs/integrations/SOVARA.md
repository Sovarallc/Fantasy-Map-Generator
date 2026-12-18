# Sovara Atlas Draft Export (Integration Phase 1)

This is the **Sovarallc fork of Azgaar's Fantasy Map Generator**, retaining the upstream MIT license. Sovara's PHP application is a different repository: [Sovarallc/sovara](https://github.com/Sovarallc/sovara).

## What's implemented

Azgaar's **Export** dialog now has **Download Sovara GeoJSON**. The corresponding search command is **Export Sovara Atlas Draft**. The adapter exports country borders (including separate islands) as `MultiPolygon` features in the existing Sovara 1000 × 640 fictional XY coordinate space. It includes source state IDs, names, colors, and capital names when available.

It **downloads a draft file only**. It does not deploy to Sovara, mutate its database, assign permanent nation IDs, create accounts or paid territories, or replace the map on the live website. Upstream Azgaar's editable `.map` world remains the authoring source of truth.

## First manual test

1. In Azgaar, save your editable `.map` file first.
2. Open **Export → Download Sovara GeoJSON** (or use the search command).
3. Check that the downloaded file contains a GeoJSON `FeatureCollection` and no more than 500 features, 2 MB, and 25,000 vertices per feature. The exporter rejects data beyond these limits rather than silently dropping countries.
4. Preview the export away from production, and manually reconcile `source_state_id` against Sovara's **database** nation IDs. **Never assume state 1 means nation 1.**
5. Only once reviewed and backed up, the Sovara owner can upload the file under **Central Administration → World Atlas**. The current uploader replaces `assets/map/world.geojson` completely.

**Do not overwrite Sovara's founding map for a quick test.** The owner upload lacks true staging and automatic rollback. A later phase will add server-side versioned drafts, per-region identity linking, authenticated publishing, and safe persistent expansion.

## Limitations

- The current public Atlas is an SVG viewer, not a large-world tile engine. Azgaar's full `.map` cannot be used directly by this viewer.
- GeoJSON here intentionally uses fictional XY coordinates, **not** GIS latitude/longitude.
- Country boundary tracing comes from Azgaar's current state isolines. The export treats disconnected rings as separate multipolygon parts; complex internal holes require further validation before authoritative political use.
- Exporting geography doesn't initialize gameplay logic, the economy, or political controls.
- No automatic world expansion or synchronization is active. New maps are snapshots; existing nations must never be replaced on live servers without a controlled migration.
