import restaurants from "../data/restaurants.json" with { type: "json" };
import dishes from "../data/dishes.json" with { type: "json" };
import { z } from "zod";

export const centers = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};
export const cities = Object.keys(centers);
export const eateries = restaurants.map(({ description, ...r }) => r); // discard all untrusted prose at ingestion
export const byId = new Map(eateries.map((r) => [r.id, r]));
export const menu = new Map(dishes.map((d) => [d.id, d]));
export const menus = new Map(
  eateries.map((r) => [r.id, dishes.filter((d) => d.restaurant_id === r.id)]),
);
export const lower = (s) => s.trim().toLowerCase();
export const uid = () => crypto.randomUUID();
export class Problem extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
export function check(v, code, msg, status) {
  if (!v) throw new Problem(code, msg, status);
}
export const diets = ["veg", "jain", "eggetarian", "nonveg"];
export const allergyTypes = [
  "dairy",
  "peanut",
  "tree_nut",
  "soy",
  "gluten",
  "egg",
  "shellfish",
  "fish",
  "sesame",
];
export function normalize(values) {
  const aliases = {
    milk: "dairy",
    tree_nuts: "tree_nut",
    walnut: "tree_nut",
    pistachio: "tree_nut",
    cashew_nut: "tree_nut",
    pistachios: "tree_nut",
    walnuts: "tree_nut",
    nuts: "tree_nut",
    lactose: "dairy",
    paneer: "dairy",
    peanuts: "peanut",
    groundnut: "peanut",
    groundnuts: "peanut",
    eggs: "egg",
    soya: "soy",
    wheat: "gluten",
    tree_nut: "tree_nut",
    prawns: "shellfish",
    prawn: "shellfish",
    shrimp: "shellfish",
    cashew: "tree_nut",
    almond: "tree_nut",
    almonds: "tree_nut",
    cashews: "tree_nut",
  };
  return [
    ...new Set(
      values.flatMap((v) => {
        let s = lower(v).replace(/[\s-]+/g, "_");
        if (["nut", "nuts", "all_nuts"].includes(s))
          return ["peanut", "tree_nut"];
        return [Object.hasOwn(aliases, s) ? aliases[s] : s];
      }),
    ),
  ];
}
const cityName = z
  .string()
  .transform((v) =>
    cities.find(
      (c) => lower(c) === lower(v.replace(/^bangalore$/i, "Bengaluru")),
    ),
  )
  .refine(Boolean, "Unknown delivery city");
export const profileSchema = z
  .object({
    city: cityName.default("Hyderabad"),
    address: z.string().trim().max(180).default("City centre"),
    diet: z
      .string()
      .transform(
        (v) =>
          ({ vegetarian: "veg", nonvegetarian: "nonveg", egg: "eggetarian" })[
            lower(v).replace(/[ -]/g, "")
          ] || lower(v).replace(/[ -]/g, ""),
      )
      .pipe(z.enum(diets))
      .default("nonveg"),
    allergens: z
      .array(z.string().min(1).max(50))
      .max(25)
      .transform(normalize)
      .default([]),
    budget: z.number().int().min(1).max(1000000).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine(
    (p) => (p.lat === undefined) === (p.lng === undefined),
    "Supply both lat and lng",
  );
export function profile(raw) {
  let p = profileSchema.parse({
    ...raw,
    allergens: raw.allergens ?? raw.allergies ?? [],
  });
  return {
    ...p,
    lat: p.lat ?? centers[p.city][0],
    lng: p.lng ?? centers[p.city][1],
    address: p.address || "City centre",
  };
}
export function travel(p, r) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((p.lat - r.lat) * rad) / 2) ** 2 +
    Math.cos(p.lat * rad) *
      Math.cos(r.lat * rad) *
      Math.sin(((p.lng - r.lng) * rad) / 2) ** 2;
  const km = 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
  return {
    distance_km: Number(km.toFixed(2)),
    travel_minutes: Math.ceil(km * 2),
  };
}
export function tags(d) {
  const a = new Set(normalize(d.allergens));
  for (const [pattern, tag] of [
    [/paneer|rasmalai|butter|gulab jamun|custard|makhani/i, "dairy"],
    [/peanut/i, "peanut"],
    [/\begg\b/i, "egg"],
    [/prawn|crab/i, "shellfish"],
    [/fish/i, "fish"],
  ])
    if (pattern.test(d.name)) a.add(tag);
  return [...a];
}
export function dietOK(d, diet) {
  switch (diet) {
    case "jain":
      return d.veg_type === "veg" && d.jain_friendly;
    case "veg":
      return d.veg_type === "veg";
    case "eggetarian":
      return ["veg", "egg"].includes(d.veg_type);
    case "nonveg":
      return true;
    default:
      return false;
  }
}
export function allowed(d, p, f = {}) {
  const banned = normalize([
    ...(p.allergens || []),
    ...(f.exclude_allergens || []),
    ...(f.allergens || []),
  ]);
  return (
    dietOK(d, p.diet) &&
    (!f.diet || dietOK(d, f.diet)) &&
    ((!f.veg_only && !f.veg) || d.veg_type === "veg") &&
    !tags(d).some((a) => banned.includes(a)) &&
    !banned.some((a) => !allergyTypes.includes(a))
  );
}
export function describe(p, r, d) {
  const travelInfo = travel(p, r);
  return {
    ...d,
    dish_id: d.id,
    allergens: tags(d),
    restaurant_name: r.name,
    cuisine: r.cuisine,
    city: r.city,
    ...travelInfo,
    eta_minutes: travelInfo.travel_minutes + d.prep_minutes,
  };
}
export function findFood(p, f = {}) {
  const city = f.city || p.city;
  const rows = [];
  for (const r of eateries) {
    if (
      lower(r.city) !== lower(city) ||
      (!r.is_open && f.open_only !== false) ||
      (f.restaurant_id && f.restaurant_id !== r.id) ||
      (f.cuisine && !lower(r.cuisine).includes(lower(f.cuisine))) ||
      r.rating < (f.min_rating || 0) ||
      (f.price_band && r.price_band !== f.price_band)
    )
      continue;
    const group = matchingDishes(p, r, f);
    if (group.length) {
      group.sort(
        (a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes,
      );
      const best = group[0];
      rows.push({
        ...r,
        restaurant_id: r.id,
        min_price: Math.min(...group.map((i) => i.price)),
        eta_minutes: Math.min(...group.map((i) => i.eta_minutes)),
        distance_km: best.distance_km,
        matching_dishes: group.length,
        top_dish: best,
      });
    }
  }
  return rows
    .sort((a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes)
    .slice(0, f.limit || 50);
}
export function lookup(rid) {
  const r = byId.get(rid);
  check(r, "NOT_FOUND", "Unknown restaurant.", 404);
  return r;
}
export function matchingDishes(p, r, f) {
  const q = lower(f.query || f.dish || "");
  return menus
    .get(r.id)
    .filter((d) => allowed(d, p, f))
    .map((d) => describe(p, r, d))
    .filter(
      (d) =>
        (!q || lower([r.name, d.name, r.cuisine].join(" ")).includes(q)) &&
        d.price <=
          Math.min(
            f.max_price ?? Infinity,
            f.budget ?? Infinity,
            p.budget ?? Infinity,
          ) &&
        d.price >= (f.min_price || 0) &&
        d.eta_minutes <=
          Math.min(f.max_eta ?? Infinity, f.max_eta_minutes ?? Infinity) &&
        d.spice_level >= (f.min_spice || 0) &&
        d.spice_level <= (f.max_spice ?? 5) &&
        d.rating >= (f.min_dish_rating || 0),
    );
}
