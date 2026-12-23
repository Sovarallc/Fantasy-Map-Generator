import { downloadFile } from "@/utils/file-utils";
import { getIsolines } from "@/utils/path-utils";
import { getFileName } from "./file-name";

type Point = [number, number];
type Polygon = Point[][];
type Multipolygon = Polygon[];

type Country = {
  i: number;
  name: string;
  fullName?: string;
  form?: string;
  formName?: string;
  color?: string;
  capital?: number;
  removed?: boolean;
};

type Outline = Record<string, { polygons?: Point[][] }>;

export type SovaraAtlas = {
  type: "FeatureCollection";
  sovara: {
    schema_version: 1;
    coordinate_system: "sovara-xy";
    viewport: { width: 1000; height: 640 };
    source: "Azgaar Fantasy Map Generator";
    note: string;
  };
  features: Array<{
    type: "Feature";
    properties: {
      name: string;
      label: string;
      nation: string;
      government: string;
      capital: string;
      color?: string;
      source_state_id: number;
      provinces?: ProvinceFeature[];
      description: string;
    };
    geometry: { type: "MultiPolygon"; coordinates: Multipolygon };
  }>;
};

const WIDTH = 1000;
const HEIGHT = 640;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const round = (value: number): number => Math.round(value * 10) / 10;

/** Converts country border outlines to Sovara's fictional flat XY coordinates. */
export function toSovaraAtlas(
  states: Country[],
  burgs: Array<{ name?: string } | undefined>,
  outlines: Outline,
  width: number,
  height: number
): SovaraAtlas {
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) {
    throw new Error("Invalid map dimensions");
  }
  const scale = Math.min(WIDTH / width, HEIGHT / height);
  const xOffset = (WIDTH - width * scale) / 2;
  const yOffset = (HEIGHT - height * scale) / 2;

  const features: SovaraAtlas["features"] = [];
  for (const state of states) {
    if (!state.i || state.removed) continue;
    const rings = outlines[String(state.i)]?.polygons ?? [];
    const coordinates: Multipolygon = [];
    let vertices = 0;
    for (const ring of rings) {
      if (ring.length < 3) continue;
      const points: Point[] = ring.map(([x, y]) => [round(x * scale + xOffset), round(y * scale + yOffset)]);
      const first = points[0];
      const last = points[points.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) points.push([first[0], first[1]]);
      vertices += points.length;
      coordinates.push([points]);
    }
    if (!coordinates.length) continue;
    if (vertices > 25000) throw new Error(`Nation ${state.name} exceeds Sovara's 25,000-vertex upload limit`);

    const name = (state.fullName || state.name).slice(0, 120);
    const capital = state.capital ? (burgs[state.capital]?.name ?? "") : "";
    const color = /^#[0-9a-f]{6}$/i.test(state.color ?? "") ? state.color : undefined;
    features.push({
      type: "Feature",
      properties: {
        name,
        label: state.name.slice(0, 120),
        nation: name,
        government: state.formName || state.form || "Unconfigured",
        capital,
        ...(color ? { color } : {}),
        source_state_id: state.i,
        description:
          "Unlinked map region imported from Azgaar. Assign its persistent Sovara nation ID before publishing."
      },
      geometry: { type: "MultiPolygon", coordinates }
    });
  }
  if (features.length > 500) throw new Error("Sovara currently accepts at most 500 geographical features");
  return {
    type: "FeatureCollection",
    sovara: {
      schema_version: 1,
      coordinate_system: "sovara-xy",
      viewport: { width: WIDTH, height: HEIGHT },
      source: "Azgaar Fantasy Map Generator",
      note: "Draft export only. Azgaar state IDs are not Sovara database nation IDs. Match identities before publication."
    },
    features
  };
}

/** Download a draft GeoJSON for the existing Sovara World Atlas owner importer. */
export function saveSovaraAtlas(): void {
  const size = options.map.graph;
  const outlines = getIsolines(pack, cellId => pack.cells.state[cellId], { polygons: true });
  const atlas = toSovaraAtlas(pack.states, pack.burgs, outlines, size.width, size.height);
  addProvinces(
    atlas,
    pack.provinces,
    getIsolines(pack, cellId => pack.cells.province[cellId], { polygons: true }),
    pack.cells.p,
    size.width,
    size.height
  );
  if (!atlas.features.length) throw new Error("No countries with exportable borders were found");
  const json = JSON.stringify(atlas);
  if (new TextEncoder().encode(json).length > MAX_UPLOAD_BYTES) {
    throw new Error("Sovara's current upload limit is 2 MB. Simplify the map before exporting.");
  }
  downloadFile(json, `${getFileName("Sovara-Atlas")}.geojson`, "application/geo+json");
}

export function previewSovaraAtlas(): SovaraAtlas {
  const size = options.map.graph;
  const outlines = getIsolines(pack, cellId => pack.cells.state[cellId], { polygons: true });
  const atlas = toSovaraAtlas(pack.states, pack.burgs, outlines, size.width, size.height);
  return addProvinces(
    atlas,
    pack.provinces,
    getIsolines(pack, cellId => pack.cells.province[cellId], { polygons: true }),
    pack.cells.p,
    size.width,
    size.height
  );
}

type ProvinceFeature = {
  type: "Feature";
  properties: { name: string; source_state_id: number; source_province_id: number; label_point?: Point };
  geometry: { type: "MultiPolygon"; coordinates: Multipolygon };
};
type Province = { i: number; state: number; name: string; fullName?: string; center?: number; removed?: boolean };
/** Attach Azgaar province isolines to their parent state using the country transform. */
function addProvinces(
  atlas: SovaraAtlas,
  provinces: Array<Province | null | undefined>,
  outlines: Outline,
  cellPoints: number[][],
  width: number,
  height: number
): SovaraAtlas {
  const scale = Math.min(WIDTH / width, HEIGHT / height);
  const xOffset = (WIDTH - width * scale) / 2;
  const yOffset = (HEIGHT - height * scale) / 2;
  const transform = ([x, y]: number[]): Point => [round(x * scale + xOffset), round(y * scale + yOffset)];
  const countries = new Map(atlas.features.map(feature => [feature.properties.source_state_id, feature]));
  for (const province of provinces) {
    if (!province?.i || province.removed) continue;
    const country = countries.get(province.state);
    if (!country) throw new Error(`Province ${province.name} has no exported parent state`);
    const coordinates: Multipolygon = [];
    for (const ring of outlines[String(province.i)]?.polygons ?? []) {
      if (ring.length < 3) continue;
      const points = ring.map(transform);
      const first = points[0],
        last = points[points.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) points.push([first[0], first[1]]);
      const area = points
        .slice(1)
        .reduce((sum, point, index) => sum + points[index][0] * point[1] - point[0] * points[index][1], 0);
      if (points.length >= 4 && Math.abs(area) > 0.00001) coordinates.push([points]);
    }
    if (!coordinates.length) throw new Error(`Province ${province.name} has no exportable border`);
    const center = province.center === undefined ? undefined : cellPoints[province.center];
    const labelPoint =
      center && Number.isFinite(center[0]) && Number.isFinite(center[1]) ? transform(center) : undefined;
    const feature: ProvinceFeature = {
      type: "Feature",
      properties: {
        name: (province.fullName || province.name).slice(0, 100),
        source_state_id: province.state,
        source_province_id: province.i,
        ...(labelPoint ? { label_point: labelPoint } : {})
      },
      geometry: { type: "MultiPolygon", coordinates }
    };
    (country.properties.provinces ??= []).push(feature);
  }
  return atlas;
}
