import { z } from "zod";
import {
  check,
  menu,
  lookup,
  describe,
  allowed,
  normalize,
  findFood,
  matchingDishes,
  uid,
  diets,
} from "./catalog.mjs";

export function fresh(profile) {
  return {
    profile,
    items: [],
    orders: [],
    dialog: {},
    messages: [],
    preview: null,
  };
}
const field = z.string().trim().min(1).max(100);
const amount = z.number().int().nonnegative();
const optN = amount.optional();
const filters = {
  query: field.optional(),
  dish: field.optional(),
  cuisine: field.optional(),
  diet: z.enum(diets).optional(),
  veg: z.boolean().optional(),
  veg_only: z.boolean().optional(),
  allergens: z.array(field).max(20).optional(),
  exclude_allergens: z.array(field).max(20).optional(),
  min_price: optN,
  max_price: optN,
  budget: optN,
  min_rating: z.number().min(0).max(5).optional(),
  min_dish_rating: z.number().min(0).max(5).optional(),
  price_band: z.number().int().min(1).max(4).optional(),
  max_eta_minutes: optN,
  max_eta: optN,
  min_spice: optN,
  max_spice: optN,
};
const rid = field.regex(/^R\d{3}$/),
  did = field.regex(/^D\d{4}$/);
const qty = amount.max(99);
const orderId = z.object({ order_id: field.optional() }).strict();
export const spec = {
  search_restaurants: [
    "Find restaurants with matching dishes. Prices in INR, ETA in minutes. Diet and allergens can only tighten the profile.",
    z
      .object({
        ...filters,
        city: field.optional(),
        restaurant_id: rid.optional(),
        open_only: z.boolean().optional(),
        limit: amount.min(1).max(120).optional(),
      })
      .strict(),
  ],
  get_menu: [
    "Get matching, profile-compatible dishes at a restaurant.",
    z.object({ ...filters, restaurant_id: rid }).strict(),
  ],
  add_to_cart: [
    "Add a dish. Use mode=set for absolute quantity (0 removes); replace_dish_id for a swap. Never substitutes automatically.",
    z
      .object({
        dish_id: did,
        restaurant_id: rid.optional(),
        quantity: qty.default(1),
        mode: z.enum(["add", "set"]).default("add"),
        replace_dish_id: did.optional(),
        max_total: optN,
        max_eta_minutes: optN,
        min_spice: optN,
        max_spice: optN,
        diet: z.enum(diets).optional(),
        exclude_allergens: z.array(field).optional(),
      })
      .strict(),
  ],
  view_cart: [
    "Show the current user’s cart and totals.",
    z.object({}).strict(),
  ],
  preview_order: [
    "Review the exact cart with the user and ask for explicit approval. Returns a single-use confirmation_id for 5 minutes.",
    z.object({}).strict(),
  ],
  place_order: [
    "Only after approval: use confirmation_id from preview. If SECOND_CONFIRMATION_REQUIRED, show the total and ask again BEFORE retrying with confirm_high_value=true.",
    z
      .object({
        confirmation_id: field,
        confirm_high_value: z.boolean().optional(),
        confirm_above_2000: z.boolean().optional(),
      })
      .strict(),
  ],
  track_order: [
    "Return current delivery status. Defaults to the most recent order.",
    orderId,
  ],
  cancel_order: [
    "Cancel a placed or accepted order before preparation.",
    orderId,
  ],
};
export function cart(s) {
  const items = s.items.map(({ dish_id, quantity }) => {
    const d = menu.get(dish_id),
      r = lookup(d.restaurant_id);
    return {
      ...describe(s.profile, r, d),
      quantity,
      line_total: d.price * quantity,
    };
  });
  const total = items.reduce((sum, x) => sum + x.line_total, 0);
  return {
    items,
    total,
    subtotal: total,
    currency: "INR",
    item_count: items.reduce((a, b) => a + b.quantity, 0),
    eta_minutes: Math.max(0, ...items.map((d) => d.eta_minutes)),
    restaurant_id: items[0]?.restaurant_id ?? null,
    restaurant_name: items[0]?.restaurant_name ?? null,
    requires_double_confirmation: total > 2000,
  };
}
export function validate(s) {
  const c = cart(s);
  for (const i of c.items) {
    const r = lookup(i.restaurant_id);
    check(r.is_open, "CLOSED", "That restaurant is closed.");
    check(
      r.city === s.profile.city,
      "CITY",
      "This restaurant does not deliver to your city.",
    );
    check(
      r.id === c.restaurant_id,
      "MIXED_CART",
      "Please finish or clear the other restaurant’s cart first.",
    );

    const rules = s.items.find((v) => v.dish_id === i.id).limits || {};
    check(
      allowed(i, s.profile, rules),
      "RESTRICTED",
      "That dish conflicts with your dietary request.",
    );
    check(
      i.spice_level >= (rules.min_spice ?? 0) &&
        i.spice_level <= (rules.max_spice ?? 5),
      "SPICE",
      "That conflicts with your spice preference.",
    );
    check(
      c.total <=
        Math.min(s.profile.budget ?? Infinity, rules.max_total ?? Infinity),
      "BUDGET",
      "This would exceed your budget. Your cart was not changed.",
    );
    check(
      c.eta_minutes <= (rules.max_eta_minutes ?? Infinity),
      "ETA",
      "This would exceed the delivery time you requested.",
    );
  }
  return c;
}
function add(s, a) {
  const d = menu.get(a.dish_id);
  check(d, "NOT_FOUND", "Dish not found.", 404);
  check(
    !a.restaurant_id || a.restaurant_id === d.restaurant_id,
    "MISMATCH",
    "Dish and restaurant do not match.",
  );
  const old = s.items.find((i) => i.dish_id === (a.replace_dish_id || d.id));
  if (a.replace_dish_id)
    check(old, "NOT_IN_CART", "That dish is not in your cart.");
  const quantity =
    a.mode === "set" || a.replace_dish_id
      ? a.quantity
      : (old?.quantity || 0) + a.quantity;
  check(
    quantity >= 0 && quantity <= 99 && (a.quantity > 0 || a.mode === "set"),
    "QUANTITY",
    "Choose a quantity from 1 to 99, or set to 0 to remove.",
  );
  const items = s.items.filter((i) => i !== old);
  const prior = old?.limits || {};
  const limits = { ...prior };
  // Dietary and monetary limits survive replacements; spice may be explicitly revised.
  if (a.replace_dish_id && (a.min_spice != null || a.max_spice != null)) {
    delete limits.min_spice;
    delete limits.max_spice;
  }
  for (const k of ["max_total", "max_eta_minutes"])
    if (a[k] != null) limits[k] = Math.min(prior[k] ?? Infinity, a[k]);
  if (a.diet && !["veg", "jain"].includes(prior.diet)) limits.diet = a.diet;
  limits.exclude_allergens = normalize([
    ...(prior.exclude_allergens || []),
    ...(a.exclude_allergens || []),
  ]);
  if (quantity) {
    check(
      allowed(d, s.profile, prior),
      "RESTRICTED",
      "That conflicts with your existing preferences.",
    );
    check(
      items.length < 25,
      "SIZE",
      "This cart cannot hold more than one full menu.",
    );
    const existing = items.find((i) => i.dish_id === d.id);
    check(
      !existing,
      "DUPLICATE",
      "That replacement is already in your cart. Change its quantity instead.",
    );
    items.push({ dish_id: d.id, quantity, limits });
  }
  const c = validate({ ...s, items });
  s.items = items;
  s.preview = null;
  s.dialog = {};
  return c;
}
export function status(order, now = Date.now()) {
  const elapsed = Math.max(0, Math.floor((now - order.created_at) / 1000));
  const minutes = order.eta_minutes;
  const status = order.cancelled_at
    ? "CANCELLED"
    : elapsed < 5
      ? "PLACED"
      : elapsed < 12
        ? "ACCEPTED"
        : elapsed < Math.max(16, minutes * 0.64)
          ? "PREPARING"
          : elapsed < minutes
            ? "OUT_FOR_DELIVERY"
            : "DELIVERED";
  return {
    ...order,
    status,
    remaining_minutes:
      status === "CANCELLED" ? 0 : Math.max(0, minutes - elapsed),
    can_cancel: ["PLACED", "ACCEPTED"].includes(status),
  };
}
function snapshot(s, c) {
  return JSON.stringify([s.profile, s.items, c.total, c.eta_minutes]);
}
export function invoke(s, name, args = {}, now = Date.now()) {
  check(Object.hasOwn(spec, name), "UNKNOWN_TOOL", "Unknown tool.");
  const a = spec[name][1].parse(args),
    p = s.profile;
  switch (name) {
    case "search_restaurants": {
      const restaurants = findFood(p, a);
      return { restaurants, count: restaurants.length, city: a.city || p.city };
    }
    case "get_menu": {
      const r = lookup(a.restaurant_id);
      const dishes = matchingDishes(p, r, a);
      return {
        restaurant: r,
        dishes,
        orderable: r.is_open && r.city === p.city,
      };
    }
    case "view_cart":
      return cart(s);
    case "add_to_cart":
      return add(s, a);
    case "preview_order": {
      const c = validate(s);
      check(
        c.items.length,
        "EMPTY",
        "Your cart is empty. What would you like to add?",
      );
      s.preview = {
        id: uid(),
        expires: now + 300000,
        snapshot: snapshot(s, c),
        stage: 1,
      };
      return {
        ...c,
        confirmation_id: s.preview.id,
        expires_at: new Date(s.preview.expires).toISOString(),
        address: p.address,
        city: p.city,
      };
    }
    case "place_order": {
      const t = s.preview;
      check(
        t && t.id === a.confirmation_id && now < t.expires,
        "INVALID_CONFIRMATION",
        "Preview expired, changed or already used. Request a new preview.",
        409,
      );
      const c = validate(s);
      check(
        t.snapshot === snapshot(s, c),
        "STALE",
        "Your cart changed. Please preview it again.",
        409,
      );
      if (c.total > 2000) {
        if (t.stage === 1) {
          t.stage = 2;
          return {
            code: "SECOND_CONFIRMATION_REQUIRED",
            requires_second_confirmation: true,
            total: c.total,
            message:
              "Ask again, then pass confirm_high_value=true with the same confirmation_id.",
          };
        }
        check(
          a.confirm_high_value || a.confirm_above_2000,
          "SECOND_CONFIRMATION_REQUIRED",
          "Please confirm the high total again.",
        );
      }
      const order = {
        ...c,
        order_id: uid(),
        created_at: now,
        address: p.address,
        city: p.city,
      };
      s.orders = [order, ...s.orders].slice(0, 40);
      s.items = [];
      s.preview = null;
      s.dialog = {};
      return status(order, now);
    }
    case "track_order":
    case "cancel_order": {
      const o = a.order_id
        ? s.orders.find((i) => i.order_id === a.order_id)
        : s.orders[0];
      check(o, "NOT_FOUND", "No matching order for this account.", 404);
      if (name === "cancel_order") {
        check(
          status(o, now).can_cancel,
          "TOO_LATE",
          "This order can no longer be cancelled.",
          409,
        );
        o.cancelled_at = now;
      }
      return status(o, now);
    }
  }
}
