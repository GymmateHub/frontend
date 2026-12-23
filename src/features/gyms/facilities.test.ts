import { describe, expect, it } from "vitest";
import { FACILITY_GROUPS, facilitiesOf, facilitiesToSave, sameFacilities } from "./facilities";

describe("FACILITY_GROUPS", () => {
  it("lists the backend's GymFacility keys in its order", () => {
    expect(FACILITY_GROUPS.flatMap((g) => g.facilities.map((f) => f.key))).toEqual([
      "gym_floor",
      "cardio",
      "functional_training",
      "circuit_training",
      "indoor_cycling",
      "rowing",
      "trx_room",
      "kinesis_room",
      "group_exercise_hall",
      "indoor_running_track",
      "personal_training",
      "body_composition_analysis",
      "swimming_pool",
      "basketball",
      "football",
      "volleyball",
      "squash",
      "table_tennis",
      "billiards",
      "sauna",
      "steam_bath",
      "hot_jacuzzi",
      "cold_jacuzzi",
      "changing_rooms",
      "showers",
      "lockers",
      "towels",
      "swimsuit_dryer",
      "wifi",
      "library",
      "cafe",
      "parking",
      "prayer_room",
      "childcare",
      "women_only_area",
      "step_free_access",
    ]);
  });
});

describe("facilitiesOf", () => {
  it("reads the saved keys", () => {
    expect(facilitiesOf({ facilities: ["sauna", "parking"] })).toEqual(["sauna", "parking"]);
  });

  it("treats a missing list (older backend) as none", () => {
    expect(facilitiesOf({})).toEqual([]);
    expect(facilitiesOf({ facilities: null })).toEqual([]);
    expect(facilitiesOf(undefined)).toEqual([]);
  });
});

describe("facilitiesToSave", () => {
  it("puts the ticked facilities in catalog order", () => {
    expect(facilitiesToSave(new Set(["parking", "changing_rooms", "sauna"]))).toEqual([
      "sauna",
      "changing_rooms",
      "parking",
    ]);
  });

  it("keeps a saved key this dashboard doesn't know yet", () => {
    expect(facilitiesToSave(new Set(["ice_bath", "showers"]))).toEqual(["showers", "ice_bath"]);
  });
});

describe("sameFacilities", () => {
  it("ignores order", () => {
    expect(sameFacilities(["sauna", "parking"], ["parking", "sauna"])).toBe(true);
    expect(sameFacilities(["sauna"], ["sauna", "parking"])).toBe(false);
    expect(sameFacilities([], [])).toBe(true);
  });
});
