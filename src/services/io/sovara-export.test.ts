import { describe, expect, it } from "vitest";
import { toSovaraAtlas } from "./sovara-export";

describe("Sovara Atlas export", () => {
  const states = [
    { i: 0, name: "Neutrals" },
    { i: 1, name: "Calperia", fullName: "Empire of Calperia", color: "#abcdef", form: "Monarchy", capital: 1 },
    { i: 2, name: "Removed", removed: true }
  ];
  const burgs = [undefined, { name: "Royal Capital" }];
  const outlines = {
    1: {
      polygons: [
        [[10, 10], [30, 10], [30, 30], [10, 30]],
        [[50, 50], [60, 50], [60, 60], [50, 60]]
      ] as [number, number][][]
    },
    2: { polygons: [[[1, 1], [2, 1], [2, 2]]] as [number, number][][] }
  };

  it("exports closed country polygons and preserves islands without assigning game nation IDs", () => {
    const atlas = toSovaraAtlas(states, burgs, outlines, 200, 100);
    expect(atlas.type).toBe("FeatureCollection");
    expect(atlas.sovara.coordinate_system).toBe("sovara-xy");
    expect(atlas.features).toHaveLength(1);
    const country = atlas.features[0];
    expect(country.properties.name).toBe("Empire of Calperia");
    expect(country.properties.capital).toBe("Royal Capital");
    expect(country.properties.source_state_id).toBe(1);
    expect(country.properties.color).toBe("#abcdef");
    expect(country.properties).not.toHaveProperty("nation_id");
    expect(country.geometry.type).toBe("MultiPolygon");
    expect(country.geometry.coordinates).toHaveLength(2);
    expect(country.geometry.coordinates[0][0][0]).toEqual([50, 120]);
    expect(country.geometry.coordinates[0][0].at(-1)).toEqual([50, 120]);
  });

  it("rejects invalid map dimensions", () => {
    expect(() => toSovaraAtlas(states, burgs, outlines, 0, 600)).toThrow("Invalid map dimensions");
  });

  it("skips countries without boundaries and removed states", () => {
    const atlas = toSovaraAtlas(states, burgs, {}, 1000, 640);
    expect(atlas.features).toHaveLength(0);
  });
});
