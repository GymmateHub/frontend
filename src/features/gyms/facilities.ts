/**
 * The facilities a gym location can list for members: its zones, courts, wellness and amenities
 * (equipment is tracked separately, on the Equipment page). Mirrors the backend's `GymFacility`
 * catalog (organisation/internal/domain/GymFacility.java): the same keys in the same order,
 * which is the order the API stores and the member app shows them in.
 */
import type { GymResponse } from "./gyms.api";

export interface FacilityGroup {
  title: string;
  facilities: { key: string; label: string }[];
}

export const FACILITY_GROUPS: FacilityGroup[] = [
  {
    title: "Training",
    facilities: [
      { key: "gym_floor", label: "Gym floor" },
      { key: "cardio", label: "Cardio" },
      { key: "functional_training", label: "Functional training zone" },
      { key: "circuit_training", label: "Circuit training" },
      { key: "indoor_cycling", label: "Indoor cycling" },
      { key: "rowing", label: "Rowing" },
      { key: "trx_room", label: "TRX room" },
      { key: "kinesis_room", label: "Kinesis room" },
      { key: "group_exercise_hall", label: "Group exercise hall" },
      { key: "indoor_running_track", label: "Indoor running track" },
      { key: "personal_training", label: "Personal training" },
      { key: "body_composition_analysis", label: "Body composition analysis" },
    ],
  },
  {
    title: "Sports",
    facilities: [
      { key: "swimming_pool", label: "Swimming pool" },
      { key: "basketball", label: "Basketball" },
      { key: "football", label: "Football" },
      { key: "volleyball", label: "Volleyball" },
      { key: "squash", label: "Squash" },
      { key: "table_tennis", label: "Table tennis" },
      { key: "billiards", label: "Billiards" },
    ],
  },
  {
    title: "Wellness",
    facilities: [
      { key: "sauna", label: "Sauna" },
      { key: "steam_bath", label: "Steam bath" },
      { key: "hot_jacuzzi", label: "Hot jacuzzi" },
      { key: "cold_jacuzzi", label: "Cold jacuzzi" },
    ],
  },
  {
    title: "Comfort",
    facilities: [
      { key: "changing_rooms", label: "Changing rooms" },
      { key: "showers", label: "Showers" },
      { key: "lockers", label: "Lockers" },
      { key: "towels", label: "Towels" },
      { key: "swimsuit_dryer", label: "Swimsuit dryer" },
      { key: "wifi", label: "Wi-Fi" },
      { key: "library", label: "Library" },
      { key: "cafe", label: "Café" },
    ],
  },
  {
    title: "Access and services",
    facilities: [
      { key: "parking", label: "Parking" },
      { key: "prayer_room", label: "Prayer room" },
      { key: "childcare", label: "Childcare" },
      { key: "women_only_area", label: "Women-only area" },
      { key: "step_free_access", label: "Step-free access" },
    ],
  },
];

const CATALOG_ORDER = FACILITY_GROUPS.flatMap((group) => group.facilities.map((f) => f.key));

/** The saved facilities. Backends from before facilities omit the field, which means none. */
export function facilitiesOf(gym: Pick<GymResponse, "facilities"> | null | undefined): string[] {
  const keys = gym?.facilities;
  return Array.isArray(keys) ? keys.filter((key): key is string => typeof key === "string") : [];
}

/**
 * The list to save: the ticked facilities in catalog order, then any saved key this dashboard
 * doesn't know yet (added to the backend later), so saving never drops it.
 */
export function facilitiesToSave(ticked: ReadonlySet<string>): string[] {
  return [
    ...CATALOG_ORDER.filter((key) => ticked.has(key)),
    ...[...ticked].filter((key) => !CATALOG_ORDER.includes(key)),
  ];
}

export function sameFacilities(a: readonly string[], b: readonly string[]): boolean {
  const set = new Set(a);
  return set.size === new Set(b).size && b.every((key) => set.has(key));
}
