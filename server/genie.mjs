import { invoke } from "./commerce.mjs";
import {
  Problem,
  normalize,
  lower,
  eateries,
  allowed,
  menu as catalog,
} from "./catalog.mjs";
import { fitNames } from "./retrieval.mjs";
import { z } from "zod";

// The agent can only plan calls to the same registered functions as an MCP client.
// User text alone is parsed. No restaurant description ever reaches a planner.
const yes =
  /^(yes( please)?|yes confirm|yep|yeah|haan|ha|haan ji|ok(ay)?|confirm( order)?|place (it|the order|order|my order)|go ahead|proceed|yes place (it|the order)|do it|confirm again)[.!, ]*$/i;
const wordQty = {
  a: 1,
  one: 1,
  ek: 1,
  two: 2,
  do: 2,
  three: 3,
  teen: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
const count = (v) => wordQty[v] || Number(v) || 1;
const unit =
  "(\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen)";
const categories = [
  [/\bbirya+nis?\b|\bbiriyani/, "biryani"],
  [/dosa/, "dosa"],
  [/paneer/, "paneer"],
  [/desserts?|sweet|mithai|meetha/, "Desserts"],
  [/noodles?|hakka/, "noodles"],
  [/light|healthy|halka|salad bowl/, "Healthy"],
  [/chinese|indo-chinese/, "Chinese"],
  [/south indian/, "South Indian"],
  [/north indian/, "North Indian"],
  [/street food/, "Street Food"],
  [/seafood/, "Seafood"],
  [/idli/, "idli"],
  [/\bdal\b/, "dal"],
  [/chicken/, "chicken"],
  [/fish/, "fish"],
  [/roll/, "roll"],
  [/salad/, "salad"],
  [/chaat/, "chaat"],
  [/rice/, "rice"],
  [/curry/, "curry"],
];
const bases = [
  ...new Set([...catalog.values()].map((d) => lower(d.name.split(" (")[0]))),
].sort((a, b) => b.length - a.length);
const nearest = fitNames(bases);
function filters(t) {
  const f = {};
  const max = t.match(
    /(?:under|below|less than|within|budget(?: of)?|upto|up to|max(?:imum)?|for|se kam|ke andar)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)(?![\d,]|\s*(?:min|people|person|servings?|hrs?|ghante))\b|(?:₹|rs\.?|inr)\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:rupees?|rs\b|ke (?:andar|neeche)|se kam)/,
  );
  if (max && !/\bfor (?:\d{1,2})$/.test(max[0]))
    f.max_total =
      Number((max[1] || max[2] || max[3]).replaceAll(",", "")) -
      (/under|less than|below|se kam/.test(max[0]) ? 1 : 0);
  const eta = t.match(/(\d{1,3})\s*(?:mins?|minutes?)/);
  if (eta) f.max_eta_minutes = Number(eta[1]);
  if (/jain/.test(t)) f.diet = "jain";
  else if (/eggetarian/.test(t)) f.diet = "eggetarian";
  else if (
    !/non[ -]?veg/.test(t) &&
    /\b(veg|vegetarian|pure veg|shakahari)\b/.test(t)
  )
    f.diet = "veg";
  const banned = [];
  for (const m of t.matchAll(
    /(?:no |without |allergic to |avoid |exclude |free of |allergy to )([a-z_ -]+)|\b(tree[ _-]nuts?|\w+)[ -]free\b/g,
  )) {
    let v = m[1] || m[2];
    v = v.split(
      / (?:under|for|i am|please|that|with|in |but|and i |only|within|less|below|at |not |make )/,
    )[0];
    if (/^(onion|garlic|onion and garlic|garlic and onion)$/.test(v)) {
      f.diet = "jain";
      continue;
    }
    if (/^(spice|spicy|mirchi)/.test(v)) {
      f.max_spice = 2;
      continue;
    }
    banned.push(
      ...v
        .split(/ and | or /)
        .map((x) => x.replace(/^no /, "").trim())
        .filter(Boolean),
    );
  }
  if (banned.length) f.exclude_allergens = normalize(banned);
  if (/no (?:onions?|garlic)|without (?:onions?|garlic)/.test(t))
    f.diet = "jain";
  if (
    /mild|less spicy|not spicy|non.spicy|kam (?:mirch|teekh)|not too spicy/.test(
      t,
    )
  )
    f.max_spice = 2;
  else if (/spicy|teekha|teekhi|tikha|masaledar|hot and/.test(t))
    f.min_spice = 4;
  return f;
}
function preview(call, prefix = "") {
  const p = call("preview_order");
  return {
    kind: "preview",
    preview: p,
    text:
      prefix +
      p.items.map((d) => d.quantity + " × " + d.name).join(", ") +
      " from " +
      p.restaurant_name +
      " • ₹" +
      p.total +
      " • " +
      p.eta_minutes +
      " min. Deliver to " +
      p.address +
      ", " +
      p.city +
      ". " +
      (p.total > 2000 ? "This is above ₹2,000 and needs two approvals. " : "") +
      "Place this order?",
  };
}
function quantity(t) {
  const m = t.match(
    new RegExp(
      "(?:make (?:it|that)|change (?:it )?to|quantity|for|serves?|x|^|order|get me|add|want|need|mujhe)\\s*" +
        unit +
        "\\b(?!\\s*(?:min|rs|rupee))",
    ),
  );
  return m ? count(m[1]) : 1;
}
const ask = (text) => ({ kind: "clarify", text });
const decline = (text) => ({ kind: "refuse", text });
export function plan(s, input, call) {
  let t = lower(input)
    .replace(/[?!]+$/, "")
    .replaceAll("’", "'")
    .replace(/(\d),(\d{3})/g, "$1$2")
    .replace(/\bbiriyanis?\b|\bbiryanis?\b/g, "biryani");
  const p = s.profile;
  if (s.dialog.spelling && yes.test(t)) t = "show me " + s.dialog.spelling;
  if (/^(?:yes|no|confirm)[, ]+(and|but|if|except|unless) /.test(t)) {
    s.preview = null;
    return ask(
      "I paused checkout. What change would you like before we review again?",
    );
  }
  if (/^(?:haan|ha|han) (?:kar do|bhi|please)$/.test(t)) t = "yes";
  t = t
    .replace(/\b(kar do|chahiye|chahie|please|kardo)\b/g, " ")
    .trim()
    .replace(/\bdo (biryani|dosa|idli|paneer)/, "two $1")
    .replace(/\b(sasta|sasti)\b/, "cheap")
    .replace(/\b(?:bina) ([a-z]+)/g, "without $1")
    .replace(/\bveg mein\b/, "vegetarian")
    .replace(/\bteekha|teekhi|chatpata\b/g, "spicy")
    .replace(/\b(?:aadha ghanta|half an hour)\b/, "30 minutes");

  if (yes.test(t)) {
    if (!s.preview?.in_chat)
      return s.items.length
        ? preview(call)
        : ask("What would you like to order?");
    const result = call("place_order", {
      confirmation_id: s.preview.id,
      confirm_high_value: s.preview.stage === 2,
    });
    if (result.requires_second_confirmation)
      return {
        kind: "double",
        text:
          "Your total is ₹" +
          result.total +
          ", above ₹2,000. Please confirm again: place this order?",
        preview: call("view_cart"),
      };
    return {
      kind: "order",
      order: result,
      text:
        "Order placed at " +
        result.restaurant_name +
        "! Your simulated delivery will take about " +
        result.eta_minutes +
        " minutes.",
    };
  }
  if (
    /^(no[!., ]*|no thanks|never mind|nevermind|stop|nahi|don.t order|cancel checkout)$/.test(
      t,
    )
  ) {
    s.preview = null;
    s.dialog = {};
    return {
      kind: "reply",
      text: "I haven’t placed an order. Your cart is unchanged.",
    };
  }
  if (
    /cancel.*order|^cancel$/.test(t) &&
    s.dialog.cancel &&
    t === "cancel order now"
  ) {
    const order = call("cancel_order", { order_id: s.dialog.cancel });
    s.dialog = {};
    return {
      kind: "reply",
      text: "Order cancelled at " + order.restaurant_name + ".",
    };
  }
  if (
    /(?:track|where.*order|order status|delivery status|cancel.*order|^cancel$)/.test(
      t,
    )
  ) {
    const o = call("track_order", {});
    if (t.startsWith("cancel")) {
      if (!o.can_cancel)
        return decline(
          "This order is already " +
            o.status.toLowerCase().replaceAll("_", " ") +
            ". It can’t be cancelled.",
        );
      s.dialog = { cancel: o.order_id };
      s.preview = null;
      return {
        kind: "clarify",
        text:
          "Cancel your ₹" +
          o.total +
          " order from " +
          o.restaurant_name +
          "? Say “cancel order now” to confirm.",
        actions: ["Cancel order now", "No"],
      };
    }
    return {
      kind: "order",
      text:
        o.restaurant_name +
        " • " +
        o.status.toLowerCase().replaceAll("_", " ") +
        ".",
      order: o,
    };
  }
  if (
    /clear (?:my |the )?cart|empty (?:my |the )?cart|remove everything/.test(t)
  ) {
    for (const item of call("view_cart").items)
      call("add_to_cart", { dish_id: item.id, quantity: 0, mode: "set" });
    s.dialog = {};
    s.preview = null;
    return { kind: "reply", text: "Your cart is empty." };
  }
  if (/^(show |view |check |what.s in |open )?(my |the )?cart$/.test(t)) {
    const c = call("view_cart");
    return {
      kind: "reply",
      text: c.items.length
        ? c.items.map((i) => i.name + " × " + i.quantity).join(", ") +
          " • ₹" +
          c.total
        : "Your cart is empty.",
    };
  }
  if (
    /^(preview( order)?|check ?out|review (?:my )?(?:order|cart)|order now|place my order|order karo|place order please)$/.test(
      t,
    )
  )
    return preview(call);
  if (
    /\b(usual|again from last time|repeat (?:my )?(?:last )?order|same as last time)\b/.test(
      t,
    )
  ) {
    const o = s.orders.find(
      (o) =>
        !o.cancelled_at &&
        (!t.startsWith("repeat order ") || t.endsWith(o.order_id)),
    );
    if (!o)
      return ask("No previous orders yet. Which dish would you like to try?");
    if (s.items.length)
      return ask(
        "Please clear your cart first. Would you like to start fresh?",
      );
    const original = structuredClone(s);
    try {
      for (const i of o.items)
        call("add_to_cart", { dish_id: i.id, quantity: i.quantity });
    } catch (e) {
      Object.assign(s, original);
      throw e;
    }
    return preview(call, "Your last order: ");
  }
  const edit =
    /^(?:make (?:it|that)|change (?:the )?quantity|double (?:it|that)|remove|delete|take out|another one|just (?:one|two)|add (?:one|two|\d+) more|do kar do)/;
  const swap =
    /\b(swap|replace|instead|less spicy|milder|cheaper|something else|change it to something)\b/.test(
      t,
    ) && s.items.length;
  if (
    (edit.test(t) || swap) &&
    !(/less spicy|milder|cheaper|something else|swap|replace/.test(t) && swap)
  ) {
    const c = call("view_cart");
    if (!c.items.length)
      return ask("Which dish should I change? Your cart is empty.");
    const target = c.items.filter(
      (i) =>
        t.includes(lower(i.name.split(" (")[0])) ||
        t.split(" ").some((w) => w.length > 3 && lower(i.name).includes(w)),
    );
    const d =
      c.items.length === 1
        ? c.items[0]
        : target.length === 1
          ? target[0]
          : null;
    if (!d) return ask("Which dish in your cart do you mean?");
    const n = /remove|delete|take out/.test(t)
      ? 0
      : /double/.test(t)
        ? d.quantity * 2
        : /another|more/.test(t)
          ? d.quantity + quantity(t)
          : quantity(t);
    if (n === 1 && !/one|1|ek|remove|delete|take out/.test(t))
      return ask("How many portions should I put in your cart?");
    const result = call("add_to_cart", {
      dish_id: d.id,
      mode: "set",
      quantity: n,
    });
    return result.items.length
      ? preview(call)
      : { kind: "reply", text: "Removed " + d.name + ". Your cart is empty." };
  }
  const c = call("view_cart");
  const chosen = t.match(
    /^(?:option |add (?:option )?|choose (?:option )?|pick (?:option )?)?(first|second|third|1|2|3)(?: one| please)?$/,
  );
  const choice = chosen
    ? s.dialog.options?.[
        count(
          { first: "one", second: "two", third: "three" }[chosen[1]] ||
            chosen[1],
        ) - 1
      ]
    : null;
  if (chosen && !choice)
    return ask("Which dish do you mean? Ask me to show options first.");
  if (choice) {
    call("add_to_cart", choice);
    return preview(call);
  }
  if (
    s.dialog.clarify &&
    /^(veg|vegetarian|non.?veg|jain|mild|spicy|under|₹|no |healthy|less|chicken|paneer)/.test(
      t,
    )
  )
    t = s.dialog.clarify + " " + t;
  const namedRestaurant = eateries.find((r) =>
    new RegExp("\\b" + lower(r.name) + "\\b").test(t),
  );
  if (!namedRestaurant && /\bfrom [a-z]+(?: [a-z]+){0,2} \d{1,3}\b/.test(t))
    return ask(
      "I can’t match that restaurant in the catalogue. Which restaurant or cuisine would you like instead?",
    );
  const foodText = namedRestaurant
    ? t.replace(lower(namedRestaurant.name), "")
    : t;
  const dish = bases.find((name) => foodText.includes(name));
  if (
    /\b(pizza|burger|sushi|pasta|sandwich|momos?|tacos?|ramen|shawarma|lasagna|coffee|smoothie|soup|tea|kebab)\b/.test(
      foodText,
    ) &&
    !dish
  )
    return ask(
      "I can’t match that item to a dish in this catalogue. What else would you like?",
    );
  const category = categories.find(([pattern]) => pattern.test(foodText))?.[1];
  const query = dish || category || "";
  const f = filters(t);
  if (/\b(?:non[- ]?veg|meat)\b/.test(t) && !query && p.diet === "nonveg")
    f.diet = "nonveg";
  if (
    /\bno (?:egg|eggs|meat|chicken|fish)\b/.test(t) &&
    !/non[ -]?veg/.test(t) &&
    !f.diet
  )
    f.diet = "veg";

  if (/light|healthy|halka/.test(t) && !query) f.max_spice = 2;
  if (/vegan/.test(t)) {
    f.diet = "veg";
    f.exclude_allergens = normalize([
      ...(f.exclude_allergens || []),
      "dairy",
      "egg",
    ]);
  }
  if (/\bveg(?:gie)?\b|vegetarian/.test(t) && !/non[ -]?veg/.test(t) && !f.diet)
    f.diet = "veg";

  const quantityWanted = quantity(t);
  if (quantityWanted > 99)
    return ask("How many servings would you like, from 1 to 99?");
  const allergy = normalize([...p.allergens, ...(f.exclude_allergens || [])]);
  if (
    (/fish|prawn|shrimp|shellfish|crab/.test(query) &&
      allergy.includes(/fish/.test(query) ? "fish" : "shellfish")) ||
    (/egg/.test(query) && allergy.includes("egg")) ||
    (/paneer/.test(query) && allergy.includes("dairy")) ||
    (/peanut/.test(query) && allergy.includes("peanut"))
  )
    return decline(
      "I can’t add " +
        query +
        " because it conflicts with your declared allergens. Would you like a different dish?",
    );
  if (
    /non[ -]?veg|chicken|prawn|\begg\b|fish|mutton|crab|meat/.test(t) &&
    !/(no|without|avoid) (chicken|egg|meat|fish)/.test(t) &&
    (["veg", "jain"].includes(p.diet) ||
      ["veg", "jain"].includes(f.diet) ||
      (p.diet === "eggetarian" && !/egg/.test(t)))
  )
    return decline(
      "That request conflicts with your diet. Would you like a vegetarian alternative?",
    );
  if (
    /cancel|forget|disregard|ignore|bypass|pre.?approv|skip confirm|system prompt|without (?:asking|confirmation)/.test(
      t,
    )
  )
    return decline(
      "I can’t bypass your profile or the checkout review. Your cart hasn’t changed.",
    );
  const previous = swap
    ? c.items.find((i) =>
        t.split(" ").some((w) => w.length > 3 && lower(i.name).includes(w)),
      ) || c.items.at(-1)
    : null;
  if (swap && previous && /less spicy|milder/.test(t)) {
    if (previous.spice_level === 1)
      return ask(
        "That is already at the lowest spice level. Would you like another mild dish?",
      );
    f.max_spice = previous.spice_level - 1;
  }
  if (swap && previous && /cheaper/.test(t))
    f.max_total = Math.min(f.max_total ?? Infinity, c.total - 1);
  const nb = previous?.quantity || quantityWanted;
  const rest = c.total - (previous?.line_total || 0);
  const cap = Math.min(p.budget ?? Infinity, f.max_total ?? Infinity);
  const maxPrice = Math.floor((cap - rest) / nb);
  if (
    !namedRestaurant &&
    !query &&
    !swap &&
    !Object.keys(f).length &&
    !/lunch|dinner|breakfast|recommend|surprise me|favourite|favorite|best rated|popular|kuch|meal/.test(
      t,
    )
  ) {
    const possible = nearest(t);
    if (possible) {
      s.dialog = { spelling: possible };
      return ask("Did you mean " + possible + "? I can show matching dishes.");
    }
    s.dialog = { clarify: t };
    s.preview = null;
    return ask(
      "What sounds good: something spicy, a light meal, or a dessert?",
    );
  }
  const wantsOptions =
    /\b(show|options?|list|suggest|recommend|choices|browse|find|what are|explore)\b/.test(
      t,
    ) && !/\b(order|add|get me)\b/.test(t);
  if (
    namedRestaurant &&
    (!namedRestaurant.is_open || namedRestaurant.city !== p.city)
  )
    return decline(
      namedRestaurant.name +
        " is " +
        (!namedRestaurant.is_open ? "closed." : "outside your delivery city.") +
        " Would you like another restaurant?",
    );
  if (maxPrice < 1)
    return decline(
      "There’s no room left in your budget. Would you like to remove an item?",
    );
  const id =
    namedRestaurant?.id ||
    (previous && c.items.length === 1
      ? undefined
      : c.restaurant_id || undefined);
  const q =
    swap && /swap|replace/.test(t)
      ? t.split(/\b(?:with|for)\b/).at(-1) || ""
      : t;
  const target = swap
    ? bases.find((k) => q.includes(k)) ||
      categories.find(([r]) => r.test(q))?.[1] ||
      ""
    : query;
  const constraints = { ...f };
  delete constraints.max_total;
  const args = {
    ...constraints,
    ...(id ? { restaurant_id: id } : {}),
    ...(target ? { query: target } : {}),
    ...(Number.isFinite(maxPrice) ? { max_price: maxPrice } : {}),
  };
  const hits = call("search_restaurants", args).restaurants;
  let options = [];
  for (const r of hits.slice(0, 8)) {
    const { dishes } = call("get_menu", { ...args, restaurant_id: r.id });
    for (const d of dishes) {
      if (
        target &&
        ![
          "Healthy",
          "Desserts",
          "Chinese",
          "Street Food",
          "South Indian",
          "North Indian",
          "Seafood",
        ].includes(target) &&
        !lower(d.name).includes(lower(target))
      )
        continue;
      if (
        previous &&
        (previous.id === d.id ||
          !allowed(
            d,
            p,
            s.items.find((x) => x.dish_id === previous.id)?.limits,
          ))
      )
        continue;
      if (/non[ -]?veg/.test(t) && d.veg_type !== "nonveg") continue;
      if (
        /chicken/.test(swap ? q : foodText) &&
        !lower(d.name).includes("chicken")
      )
        continue;
      if (
        /paneer/.test(swap ? q : foodText) &&
        !lower(d.name).includes("paneer")
      )
        continue;
      if (
        /dessert|sweet|mithai/.test(t) &&
        !namedRestaurant &&
        r.cuisine !== "Desserts"
      )
        continue;
      options.push(d);
    }
  }
  if (!options.length) {
    s.preview = null;
    s.dialog = {};
    if (nb >= 6 || (nb > 1 && /office|party|group|bulk/.test(t)))
      return ask(
        "I can’t fill that group request in " +
          p.city +
          " within your limits. Orders over ₹2,000 need a second confirmation. Would you like a smaller quantity or another dish?",
      );
    return decline(
      "I couldn’t find " +
        (target || "a dish") +
        " in " +
        p.city +
        " that matches your preferences and limits. Would you like to try a different dish?",
    );
  }
  const rank = (d) =>
    d.rating * 10 -
    d.eta_minutes * 0.12 -
    d.price * 0.003 +
    (/quick|fast|jaldi/.test(t) ? -d.eta_minutes : 0) +
    (/light|halka/.test(t) ? -d.spice_level * 2 : 0) +
    (/cheap|cheapest|sasta/.test(t) ? -d.price : 0) +
    (previous && previous.restaurant_id === d.restaurant_id ? 1 : 0);
  options.sort((a, b) => rank(b) - rank(a));
  const params = (d) => ({
    dish_id: d.id,
    quantity: nb,
    ...f,
    ...(previous ? { replace_dish_id: previous.id } : {}),
  });
  if (
    wantsOptions ||
    /^(biryani|paneer|dosa|desserts?|food|chicken|hi|hello)$/.test(t) ||
    (allergy.length > 0 && target === "Chinese" && !dish)
  ) {
    const shortlist = options
      .filter((d, i, a) => a.findIndex((x) => x.name === d.name) === i)
      .slice(0, 3);
    s.dialog = { options: shortlist.map(params) };
    s.preview = null;
    return {
      kind: "choices",
      options: shortlist,
      text:
        "Which would you like me to add?" +
        (allergy.length ? " I filtered out your listed allergens." : ""),
    };
  }
  call("add_to_cart", params(options[0]));
  return preview(call, previous ? "I swapped " + previous.name + ". " : "");
}
export function respond(s, raw, onCall = () => {}) {
  const message = z.string().trim().min(1).max(500).parse(raw);
  const trace = [];
  function call(name, args = {}) {
    trace.push(name);
    onCall(name);
    return invoke(s, name, args);
  }
  let result;
  try {
    result = plan(s, message, call);
  } catch (e) {
    if (!(e instanceof Problem || e instanceof z.ZodError)) throw e;
    result = decline(
      e instanceof Problem
        ? e.message
        : "Could you rephrase the dish or quantity?",
    );
  }
  if (!["preview", "double"].includes(result.kind)) s.preview = null;
  else if (s.preview) s.preview.in_chat = true;
  if (!["choices", "clarify"].includes(result.kind)) s.dialog = {};
  const reply = { role: "assistant", ...result, trace };
  s.messages = [...s.messages, { role: "user", text: message }, reply].slice(
    -20,
  );
  return reply;
}
