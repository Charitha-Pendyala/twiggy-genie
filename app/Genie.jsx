"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  MapPin,
  ChevronDown,
  ShoppingBag,
  SlidersHorizontal,
  Compass,
  ReceiptText,
  UserRound,
  Sparkles,
  Plus,
  Mic,
  ArrowUp,
  Check,
  Clock3,
  Flame,
  Leaf,
  Search,
  Minus,
  Trash2,
  X,
  Star,
  Volume2,
  VolumeX,
  ShieldCheck,
  LogOut,
  Store,
  PackageCheck,
  RefreshCw,
  WandSparkles,
  MessageCircleMore,
  LoaderCircle,
  KeyRound,
  Copy,
  Square,
  ChevronRight,
} from "lucide-react";

const cities = ["Hyderabad", "Bengaluru", "Chennai", "Delhi", "Mumbai", "Pune"];
const diets = {
  nonveg: "All foods",
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
};
const allergies = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "tree_nut",
  "soy",
  "shellfish",
  "fish",
  "sesame",
];
const suggestions = [
  ["Spicy biryani", "Under ₹400", "Spicy biryani under ₹400", 0],
  ["Paneer picks", "Under ₹300", "Show me paneer under ₹300", 1],
  ["South Indian", "In 30 minutes", "South Indian food within 30 minutes", 2],
  ["Healthy bowls", "Light & fresh", "Suggest a light and healthy meal", 3],
];
const empty = {
  profile: {
    city: "Hyderabad",
    diet: "nonveg",
    address: "City centre",
    allergens: [],
  },
  messages: [],
  orders: [],
  cart: { items: [], total: 0, item_count: 0 },
};
function picture(name) {
  if (/biryani/i.test(name)) return 0;
  if (/dosa|upma|vada|idli|south indian/i.test(name)) return 2;
  if (/salad|healthy|bowl|khichdi|sprout/i.test(name)) return 3;
  if (/dessert|jamun|chikki|brownie|custard|rasmalai/i.test(name)) return 4;
  if (/chinese|hakka|rice|manchurian|noodle/i.test(name)) return 5;
  return 1;
}
function Photo({ index }) {
  return (
    <div
      aria-hidden
      className="photo"
      style={{
        backgroundPosition:
          (index % 3) * 50 + "% " + (index < 3 ? "0" : "100") + "%",
      }}
    />
  );
}
function Veg({ type }) {
  return (
    <i
      className={"foodtype " + type}
      title={
        type === "nonveg"
          ? "Non-vegetarian"
          : type === "egg"
            ? "Contains egg"
            : "Vegetarian"
      }
    >
      <i />
    </i>
  );
}
function Dish({ d, onAdd, label = "Add" }) {
  return (
    <div className="dish">
      <div className="grow">
        <b>
          <Veg type={d.veg_type} />
          {d.name}
        </b>
        <small>
          {d.restaurant_name} · {d.eta_minutes} min
        </small>
        <small>
          Spice {d.spice_level}/5{" "}
          {d.allergens.length
            ? " · Contains " + d.allergens.join(", ").replaceAll("_", " ")
            : ""}
        </small>
        <strong>₹{d.price}</strong>
      </div>
      <button className="outline compact" onClick={onAdd}>
        {label}
      </button>
    </div>
  );
}
function Money({ value }) {
  return <>₹{value.toLocaleString("en-IN")}</>;
}
function Cart({ state, send, explore, update, clear, busy, setDialog }) {
  const c = state.cart,
    p = state.profile;
  const active = state.orders.find(
    (o) => !["CANCELLED", "DELIVERED"].includes(o.status),
  );
  return (
    <aside className="cart">
      <div className="cartHead">
        <ShoppingBag size={22} />
        <h2>Your cart</h2>
        <span className="count">{c.item_count}</span>
        <div className="grow" />
        {!!c.items.length && (
          <button className="mute" disabled={busy} onClick={clear}>
            Clear
          </button>
        )}
        <button
          className="mobile"
          onClick={() => setDialog("")}
          aria-label="Close cart"
        >
          <X />
        </button>
      </div>
      {active && (
        <div className="tracking">
          <PackageCheck size={19} />
          <div>
            <b>{active.restaurant_name}</b>
            <small>
              {active.status.replaceAll("_", " ")} • {active.remaining_minutes}{" "}
              min
            </small>
          </div>
        </div>
      )}
      {!c.items.length ? (
        <div className="empty">
          <img src="/bag.png" alt="" />
          <h3>Your cart is empty</h3>
          <p>Chat with Genie or explore the menu to add something delicious.</p>
          <button className="outline" onClick={explore}>
            <Compass size={17} />
            Explore menu
          </button>
        </div>
      ) : (
        <div className="cartBody">
          <h3>{c.restaurant_name}</h3>
          <small>
            <Clock3 size={14} /> {c.eta_minutes} min · {p.city}
          </small>
          {c.items.map((d) => (
            <div className="cartLine" key={d.id}>
              <b>
                <Veg type={d.veg_type} />
                {d.name}
              </b>
              <small>
                {d.allergens.length
                  ? "Contains " + d.allergens.join(", ").replaceAll("_", " ")
                  : "No listed allergens"}
              </small>
              <div className="line">
                <div className="counter">
                  <button
                    disabled={busy}
                    onClick={() => update(d, -1)}
                    aria-label={"Decrease " + d.name}
                  >
                    {d.quantity === 1 ? (
                      <Trash2 size={14} />
                    ) : (
                      <Minus size={15} />
                    )}
                  </button>
                  {d.quantity}
                  <button
                    disabled={busy}
                    onClick={() => update(d, 1)}
                    aria-label={"Increase " + d.name}
                  >
                    <Plus size={15} />
                  </button>
                </div>
                <strong>₹{d.line_total}</strong>
              </div>
            </div>
          ))}
          <button className="link" onClick={explore}>
            <Plus size={15} />
            Add more dishes
          </button>
          <div className="bill">
            <span>Delivery</span>
            <span>Free</span>
          </div>
          <div className="line">
            <h3>Total</h3>
            <h3>
              <Money value={c.total} />
            </h3>
          </div>
          <p className="note">
            <MapPin size={16} />
            {p.address}, {p.city}
          </p>
          <button
            className="primary full"
            disabled={busy}
            onClick={() => send("Preview order")}
          >
            Review order
          </button>
        </div>
      )}
      <button className="safety" onClick={() => setDialog("preferences")}>
        <span className="green">
          <ShieldCheck size={20} />
        </span>
        <div>
          <b>Food preferences</b>
          <small>
            {diets[p.diet]} ·{" "}
            {p.allergens.length
              ? p.allergens.length + " excluded"
              : "No exclusions"}
          </small>
        </div>
        <ChevronRight size={17} />
      </button>
    </aside>
  );
}
function Welcome({ send, openPrefs, repeat, disabled }) {
  return (
    <div className="welcome">
      <div className="art">
        <img
          src="/mascot.png"
          alt="Genie, your flying chef"
          fetchPriority="high"
        />
      </div>
      <h1>
        What are you <em>craving?</em>
      </h1>
      <p>Tell me your taste, budget, or delivery time.</p>
      <div className="cards">
        {suggestions.map(([name, info, prompt, index]) => (
          <button key={name} disabled={disabled} onClick={() => send(prompt)}>
            <div className="shot">
              <Photo index={index} />
            </div>
            <div className="cardtext">
              <b>{name}</b>
              <small>{info}</small>
            </div>
          </button>
        ))}
      </div>
      <div className="chips">
        {[
          [Flame, "Something spicy", "Something spicy under ₹300"],
          [Leaf, "Veg only", "Show me vegetarian options"],
          [Clock3, "Under 30 min", "Suggest a meal in 29 minutes"],
          [
            WandSparkles,
            repeat ? "My usual" : "Surprise me",
            repeat ? "Reorder my usual" : "Surprise me",
          ],
        ].map(([Icon, label, prompt]) => (
          <button key={label} disabled={disabled} onClick={() => send(prompt)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
function Review({ reply, latest, send, busy }) {
  const r = reply.preview;
  return (
    <div className="review">
      <b>
        <Store size={17} />
        {r.restaurant_name}
      </b>
      {r.items.map((i) => (
        <div key={i.id} className="line">
          <span>
            {i.quantity} × {i.name}
          </span>
          <b>₹{i.line_total}</b>
        </div>
      ))}
      <div className="line total">
        <b>Total · {r.eta_minutes} min</b>
        <b>₹{r.total}</b>
      </div>
      {latest && (
        <div className="buttons">
          <button
            className="primary"
            disabled={busy}
            onClick={() => send("Yes")}
          >
            {reply.kind === "double"
              ? "Yes, confirm again"
              : "Yes, place order"}
          </button>
          <button
            className="outline"
            disabled={busy}
            onClick={() => send("No")}
          >
            Not now
          </button>
        </div>
      )}
    </div>
  );
}
function Conversation({ state, send, pending, busy, voice, openOrders }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [pending, state.messages]);
  return (
    <div ref={ref} className="conversation" aria-live="polite">
      {state.messages.map((m, i) => {
        const recent = i === state.messages.length - 1 && !pending;
        if (m.role === "user")
          return (
            <div className="human" key={i}>
              {m.text}
            </div>
          );
        return (
          <div className="answer" key={i}>
            <img src="/mascot.png" alt="Genie" />
            <div className="grow">
              <div className="author">
                Genie{" "}
                <button
                  onClick={() => voice(m.text)}
                  title="Read aloud"
                  aria-label="Read aloud"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <p>{m.text}</p>
              {m.options && (
                <div className="review">
                  {m.options.map((d, j) => (
                    <Dish
                      key={d.id}
                      d={d}
                      onAdd={() =>
                        recent
                          ? send("Option " + (j + 1))
                          : send("Order " + d.name)
                      }
                      label={recent ? "Add" : "Request"}
                    />
                  ))}
                </div>
              )}
              {m.preview && (
                <Review
                  reply={m}
                  latest={recent && !!state.confirm}
                  send={send}
                  busy={busy}
                />
              )}
              {m.actions && recent && (
                <div className="buttons">
                  {m.actions.map((a) => (
                    <button key={a} className="outline" onClick={() => send(a)}>
                      {a}
                    </button>
                  ))}
                </div>
              )}
              {m.order && (
                <button className="outline compact" onClick={openOrders}>
                  <ReceiptText size={15} />
                  View order
                </button>
              )}
              {m.trace?.length > 0 && (
                <details>
                  <summary>
                    {m.trace.length} tool call{m.trace.length > 1 ? "s" : ""}
                  </summary>
                  <ol>
                    {m.trace.map((t, j) => (
                      <li key={j}>
                        <code>{t}</code>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          </div>
        );
      })}
      {pending && (
        <>
          <div className="human">{pending.message}</div>
          <div className="answer">
            <img src="/mascot.png" alt="" />
            <div>
              <b>Genie</b>
              <p>{pending.text || "Checking your options…"}</p>
              <small>{pending.tools.join(" · ")}</small>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
function Explore({ request, state, add, setPane }) {
  const [list, setList] = useState([]),
    [query, setQuery] = useState(""),
    [loading, setLoading] = useState(true),
    [current, setCurrent] = useState(null),
    [max, setMax] = useState(""),
    [active, setActive] = useState("All");
  const [dishes, setDishes] = useState([]);
  const categories = [
    "All",
    "Biryani",
    "South Indian",
    "Healthy",
    "Street Food",
    "North Indian",
    "Chinese",
    "Desserts",
    "Seafood",
  ];
  useEffect(() => {
    let latest = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      const params = {
        ...(query.trim() ? { query: query.trim() } : {}),
        ...(max ? { max_price: Number(max) } : {}),
        ...(active === "All" ? {} : { cuisine: active }),
      };
      try {
        if (!current) {
          const result = await request(
            "/api/tools/search_restaurants",
            "POST",
            params,
          );
          if (latest) setList(result.restaurants);
        } else {
          const result = await request("/api/tools/get_menu", "POST", {
            ...params,
            restaurant_id: current.id,
          });
          if (latest) setDishes(result.dishes);
        }
      } catch {
        if (latest) setList([]);
      } finally {
        if (latest) setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      latest = false;
    };
  }, [query, current, state.profile, max, active]);
  return (
    <div className="browse">
      <div className="line">
        <h2>{current ? current.name : "Explore " + state.profile.city}</h2>
        {current && (
          <button
            className="link"
            onClick={() => {
              setCurrent(null);
              setQuery("");
            }}
          >
            All restaurants
          </button>
        )}
      </div>
      <div className="search">
        <Search size={20} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            current
              ? "Search this menu"
              : "Search dishes, cuisines or restaurants"
          }
        />
        <select
          aria-label="Price per dish"
          value={max}
          onChange={(e) => setMax(e.target.value)}
        >
          <option value="">Any price</option>
          {[150, 250, 350, 500].map((n) => (
            <option key={n} value={n}>
              Up to ₹{n}
            </option>
          ))}
        </select>
      </div>
      {!current && (
        <div className="filters">
          {categories.map((cat) => (
            <button
              className={cat === active ? "active" : ""}
              key={cat}
              onClick={() => setActive(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <div className="placeholder">Finding open kitchens…</div>
      ) : current ? (
        <div>
          {dishes.map((d) => (
            <Dish d={d} key={d.id} onAdd={() => add(d)} />
          ))}
          {!dishes.length && <p>No matching dishes. Try a different filter.</p>}
        </div>
      ) : (
        <div className="restaurantGrid">
          {list.map((r) => (
            <button
              key={r.id}
              className="restaurant"
              onClick={() => {
                setCurrent(r);
                setQuery("");
                setLoading(true);
              }}
            >
              <div className="shot">
                <Photo index={picture(r.cuisine)} />
              </div>
              <div className="caption">
                <div className="line">
                  <b>{r.name}</b>
                  <span className="rating">
                    <Star size={12} fill="currentColor" />
                    {r.rating}
                  </span>
                </div>
                <small>
                  {r.cuisine} · From ₹{r.min_price} · {r.eta_minutes} min
                </small>
              </div>
            </button>
          ))}
          {!list.length && (
            <p>No matches in {state.profile.city}. Try changing the filters.</p>
          )}
        </div>
      )}
    </div>
  );
}
function Orders({ state, refresh, cancel, repeat, explore }) {
  return (
    <div className="browse">
      <div className="line">
        <h2>Your orders</h2>
        <button className="link" onClick={refresh}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      {!state.orders.length ? (
        <div className="placeholder">
          <ReceiptText size={38} />
          <h3>No orders yet</h3>
          <button className="outline" onClick={explore}>
            Explore menu
          </button>
        </div>
      ) : (
        state.orders.map((o) => (
          <article className="order" key={o.order_id}>
            <div className="line">
              <h3>{o.restaurant_name}</h3>
              <b>₹{o.total}</b>
            </div>
            <small>
              {new Date(o.created_at).toLocaleString("en-IN")} · {o.city} · #
              {o.order_id.slice(0, 6)}
            </small>
            <p>
              {o.items.map((it) => it.quantity + " × " + it.name).join(", ")}
            </p>
            <div className="tracking">
              <PackageCheck size={20} />
              <b>{o.status.replaceAll("_", " ")}</b>
              {o.remaining_minutes > 0 && (
                <span> · {o.remaining_minutes} min left</span>
              )}
            </div>
            <div className="buttons">
              {o.can_cancel && (
                <button className="outline compact" onClick={() => cancel(o)}>
                  Cancel order
                </button>
              )}
              {!o.cancelled_at && (
                <button className="outline compact" onClick={() => repeat(o)}>
                  Reorder
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
function Prefs({ user, save, busy }) {
  const [p, setP] = useState(user);
  return (
    <form
      className="prefs"
      onSubmit={(e) => {
        e.preventDefault();
        save({
          ...p,
          budget: p.budget ? Number(p.budget) : null,
          lat: p.lat ?? null,
          lng: p.lng ?? null,
        });
      }}
    >
      <label>
        Delivery city
        <select
          value={p.city}
          onChange={(e) =>
            setP({
              ...p,
              city: e.target.value,
              lat: undefined,
              lng: undefined,
              address: "City centre",
            })
          }
        >
          {cities.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </select>
      </label>
      <label>
        Delivery address
        <input
          value={p.address}
          onChange={(e) => setP({ ...p, address: e.target.value })}
          maxLength="180"
          required
        />
      </label>
      <div className="doubleGrid">
        <label>
          Latitude
          <input
            type="number"
            step="any"
            placeholder="City default"
            value={p.lat ?? ""}
            onChange={(e) =>
              setP({
                ...p,
                lat: e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          />
        </label>
        <label>
          Longitude
          <input
            type="number"
            step="any"
            placeholder="City default"
            value={p.lng ?? ""}
            onChange={(e) =>
              setP({
                ...p,
                lng: e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          />
        </label>
      </div>
      <small>ETAs use these coordinates, or the city centre if blank.</small>
      <label>
        Diet
        <select
          value={p.diet}
          onChange={(e) => setP({ ...p, diet: e.target.value })}
        >
          {Object.entries(diets).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        Default budget per order (₹)
        <input
          placeholder="No limit"
          type="number"
          step="1"
          min="1"
          max="1000000"
          value={p.budget ?? ""}
          onChange={(e) => setP({ ...p, budget: e.target.value })}
        />
      </label>
      <b>Exclude allergens</b>
      <div className="filters">
        {[...new Set([...allergies, ...p.allergens])].map((a) => (
          <button
            key={a}
            className={p.allergens.includes(a) ? "active" : ""}
            type="button"
            onClick={() =>
              setP({
                ...p,
                allergens: p.allergens.includes(a)
                  ? p.allergens.filter((v) => v !== a)
                  : [...p.allergens, a],
              })
            }
          >
            {p.allergens.includes(a) && <Check size={14} />}
            {a.replaceAll("_", " ")}
          </button>
        ))}
      </div>
      <small>
        Based on the sample menu’s labels, not a guarantee against
        cross-contact. Use fictional address details for this demo.
      </small>
      <button className="primary full" disabled={busy}>
        Save preferences
      </button>
    </form>
  );
}
function Modal({ title, children, close }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X size={22} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
function Auth({ kind, setDialog, submit, busy }) {
  const signUp = kind === "signup";
  return (
    <form
      className="prefs"
      onSubmit={(e) => {
        e.preventDefault();
        submit(kind, Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <label>
        Email
        <input
          name="email"
          autoComplete="email"
          type="email"
          required
          placeholder="you@example.com"
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={signUp ? "new-password" : "current-password"}
          required
          minLength={10}
          maxLength={128}
          placeholder="At least 10 characters"
        />
      </label>
      <small>
        {signUp
          ? "This creates a separate account with your current preferences. Your guest cart stays separate."
          : "Signing in opens your saved cart and orders."}
      </small>
      <button className="primary full" disabled={busy}>
        {signUp ? "Create account" : "Sign in"}
      </button>
      <button
        type="button"
        className="link"
        onClick={() => setDialog(signUp ? "login" : "signup")}
      >
        {signUp ? "Already registered? Sign in" : "New here? Create an account"}
      </button>
    </form>
  );
}
export default function Genie() {
  const [state, setState] = useState(empty),
    [tab, setTab] = useState("Chat"),
    [dialog, setDialog] = useState(""),
    [input, setInput] = useState(""),
    [pending, setPending] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [listening, setListening] = useState(false),
    [ready, setReady] = useState(false),
    [speak, setSpeak] = useState(false),
    [copied, setCopied] = useState(false);
  const token = useRef(""),
    speech = useRef(null),
    field = useRef(null),
    lock = useRef(false),
    started = useRef(false);
  const p = state.profile,
    c = state.cart;
  const nav = [
    ["Chat", MessageCircleMore, "Genie chat"],
    ["Explore", Compass, "Explore"],
    ["Orders", ReceiptText, "Orders"],
  ];
  const titles = {
    preferences: "Food preferences",
    location: "Delivery details",
    account: "Your account",
    login: "Sign in",
    signup: "Create account",
    cart: "Cart",
    reset: "New chat",
    cancel: "Cancel order?",
    token: "Connect an MCP client",
  };
  const [cancelId, setCancelId] = useState("");
  function switchTab(t) {
    setTab(t);
    setDialog("");
    setError("");
  }
  async function request(url, method = "GET", body) {
    const r = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token.current ? { Authorization: "Bearer " + token.current } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    if (r.ok && body?.stream) return r;
    const a = await r.json();
    if (!r.ok) {
      if (r.status === 401 && url === "/api/state") {
        localStorage.removeItem("twiggy.session");
        token.current = "";
      }
      throw Error(a.error || "Please try again.");
    }
    return a;
  }
  async function refresh() {
    const a = await request("/api/state");
    setState(a);
    return a;
  }
  function storeSession(t) {
    token.current = t;
    localStorage.setItem("twiggy.session", t);
    setCopied(false);
  }
  async function connect() {
    try {
      token.current = localStorage.getItem("twiggy.session") || "";
      if (token.current) {
        try {
          await refresh();
          setReady(true);
          return;
        } catch (err) {
          if (token.current) throw err;
        }
      }
      storeSession(
        (
          await request("/api/eval/token", "POST", {
            city: "Hyderabad",
            diet: "nonveg",
            allergens: [],
          })
        ).token,
      );
      await refresh();
      setReady(true);
      setError("");
    } catch {
      setError("Couldn’t connect to Genie. Check your connection and retry.");
    }
  }
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      connect();
    }
  }, []);
  const latest = state.orders[0];
  useEffect(() => {
    if (!latest || ["CANCELLED", "DELIVERED"].includes(latest.status)) return;
    let alive = true,
      controller = new AbortController();
    (async () => {
      try {
        const response = await fetch("/api/events", {
          headers: { Authorization: "Bearer " + token.current },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw Error("no stream");
        const reader = response.body
          .pipeThrough(new TextDecoderStream())
          .getReader();
        let cache = "";
        while (alive) {
          const { value, done } = await reader.read();
          if (done) break;
          const frames = (cache + value).split("\n\n");
          cache = frames.pop();
          for (const frame of frames) {
            if (!frame.includes("data: ")) continue;
            const o = JSON.parse(frame.split("data: ")[1]);
            if (alive)
              setState((s) => ({
                ...s,
                orders: s.orders.map((v) =>
                  v.order_id === o.order_id ? o : v,
                ),
              }));
          }
        }
      } catch {}
    })();
    const timer = setInterval(async () => {
      try {
        const { orders } = await request("/api/orders");
        if (alive) setState((s) => ({ ...s, orders }));
      } catch {}
    }, 6000);
    return () => {
      alive = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [latest?.order_id, latest?.status]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(""), 6500);
    return () => clearTimeout(t);
  }, [error]);
  async function perform(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message || "Something went wrong. Please retry.");
    } finally {
      setBusy(false);
      setPending(null);
      lock.current = false;
    }
  }
  function voice(text) {
    if (!window.speechSynthesis)
      return setError("Your browser does not support reading aloud.");
    window.speechSynthesis.cancel();
    const v = new SpeechSynthesisUtterance(text);
    v.lang = "en-IN";
    window.speechSynthesis.speak(v);
  }
  function dictate() {
    if (listening) {
      speech.current?.stop();
      return;
    }
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec)
      return setError(
        "Voice input isn’t supported here. Try a browser with speech recognition or type your request.",
      );
    const rec = (speech.current = new Rec());
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.onresult = (e) => {
      setInput(e.results[0][0].transcript);
      field.current?.focus();
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setError(
        "Couldn’t hear you. Check microphone permission or type your request.",
      );
      setListening(false);
    };
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }
  function send(raw) {
    const message = raw.trim();
    if (!message || busy || !ready) return;
    perform(async () => {
      switchTab("Chat");
      setInput("");
      let text = "",
        tools = [],
        finished = false,
        cache = "";
      setPending({ message, text, tools });
      const r = await request("/api/chat", "POST", { message, stream: true });
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (cache + value).split("\n");
        cache = lines.pop();
        for (const line of lines) {
          if (!line) continue;
          const frame = JSON.parse(line);
          if (frame.error) throw Error(frame.error);
          if (frame.tool) tools = [...tools, frame.tool];
          if (frame.delta) text += frame.delta;
          if (frame.state) {
            setState(frame.state);
            finished = true;
            if (speak) voice(frame.reply.text);
          } else setPending({ message, text, tools });
        }
      }
      if (!finished) await refresh();
    });
  }
  const tool = (name, args) => request("/api/tools/" + name, "POST", args);
  function update(d, n) {
    return perform(async () => {
      await tool("add_to_cart", {
        dish_id: d.id,
        mode: "set",
        quantity: d.quantity + n,
      });
      await refresh();
    });
  }
  function add(d) {
    perform(async () => {
      await tool("add_to_cart", { dish_id: d.id });
      await refresh();
      if (window.innerWidth < 901) setDialog("cart");
    });
  }
  function clear() {
    perform(async () => setState(await request("/api/cart", "DELETE")));
  }
  function save(p) {
    perform(async () => {
      setState(await request("/api/profile", "PATCH", p));
      setDialog("");
      setError("");
    });
  }
  function auth(kind, body) {
    perform(async () => {
      const { token } = await request("/api/auth/" + kind, "POST", {
        ...body,
        profile: p,
      });
      storeSession(token);
      await refresh();
      switchTab("Chat");
    });
  }
  function cancel(o) {
    setCancelId(o.order_id);
    setDialog("cancel");
  }
  function repeat(o) {
    if (c.items.length)
      return setError(
        "Please finish or clear the existing cart before reordering.",
      );
    send("Repeat order " + o.order_id);
  }
  function reset() {
    perform(async () => {
      setState(await request("/api/chat", "DELETE"));
      switchTab("Chat");
      setInput("");
    });
  }
  function goBrowse() {
    switchTab("Explore");
  }
  const cartPanel = (
    <Cart
      {...{ state, send, explore: goBrowse, update, clear, busy, setDialog }}
    />
  );
  const welcomed = !state.messages.length && !pending;
  return (
    <>
      <header>
        <div className="bar">
          <button className="brand" onClick={() => switchTab("Chat")}>
            <img src="/favicon.svg" alt="" />
            Twiggy<span>Genie</span>
          </button>
          <nav>
            {nav.map(([id, Icon, name]) => (
              <button
                key={id}
                onClick={() => switchTab(id)}
                aria-current={tab === id ? "page" : undefined}
              >
                <Icon size={19} />
                {name}
              </button>
            ))}
          </nav>
          <div className="account">
            <button className="where" onClick={() => setDialog("location")}>
              <MapPin size={18} />
              {p.city}
              <ChevronDown size={15} />
            </button>
            <button
              className="avatar"
              aria-label="Account and sign in"
              onClick={() => setDialog("account")}
            >
              {state.email ? (
                <b>{state.email[0].toUpperCase()}</b>
              ) : (
                <UserRound size={20} />
              )}
            </button>
            <button
              className="mobile mobileCart"
              aria-label="Cart"
              onClick={() => setDialog("cart")}
            >
              <ShoppingBag size={20} />
              {c.item_count || ""}
            </button>
          </div>
        </div>
      </header>
      <div className="workspace">
        <main>
          {tab === "Chat" ? (
            <>
              <div className="utility">
                <button
                  onClick={() =>
                    state.messages.length
                      ? setDialog("reset")
                      : field.current?.focus()
                  }
                >
                  <Plus size={17} />
                  New chat
                </button>
                <button onClick={() => setDialog("preferences")}>
                  <SlidersHorizontal size={16} />
                  {p.diet === "nonveg" && !p.allergens.length
                    ? "Preferences"
                    : diets[p.diet] +
                      (p.allergens.length ? " • " + p.allergens.length : "")}
                </button>
              </div>
              {welcomed ? (
                <Welcome
                  send={send}
                  repeat={state.orders.some((o) => !o.cancelled_at)}
                  disabled={busy || !ready}
                />
              ) : (
                <Conversation
                  {...{
                    state,
                    send,
                    pending,
                    busy,
                    voice,
                    openOrders: () => switchTab("Orders"),
                  }}
                />
              )}
              <footer>
                <form
                  className="composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send(input);
                  }}
                >
                  <Sparkles size={23} className="magic" fill="currentColor" />
                  <input
                    aria-label="Message Genie"
                    placeholder={
                      listening
                        ? "Listening…"
                        : "Ask Genie for a dish, cuisine, or craving..."
                    }
                    maxLength={500}
                    ref={field}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className={"mic " + (listening ? "recording" : "")}
                    title={listening ? "Stop recording" : "Voice input"}
                    aria-label="Voice input"
                    onClick={dictate}
                  >
                    {listening ? <Square size={18} /> : <Mic size={21} />}
                  </button>
                  <button
                    type="submit"
                    className="send"
                    disabled={busy || !ready}
                    aria-label="Send message"
                    onClick={() => {
                      if (!input.trim()) field.current?.focus();
                    }}
                  >
                    {busy ? (
                      <LoaderCircle className="spin" />
                    ) : (
                      <ArrowUp size={23} strokeWidth={2.5} />
                    )}
                  </button>
                </form>
                <div className="under">
                  <button
                    onClick={() => {
                      setSpeak(!speak);
                      if (speak) window.speechSynthesis?.cancel();
                    }}
                  >
                    {speak ? <Volume2 size={15} /> : <VolumeX size={15} />}Voice{" "}
                    {speak ? "on" : "off"}
                  </button>
                  <span>Simulated orders only · No real payments</span>
                </div>
              </footer>
            </>
          ) : tab === "Explore" ? (
            <Explore {...{ state, request, add, setPane: switchTab }} />
          ) : (
            <Orders
              {...{
                state,
                refresh: () => perform(refresh),
                repeat,
                cancel,
                explore: goBrowse,
              }}
            />
          )}
        </main>
        {cartPanel}
      </div>
      {dialog && (
        <Modal
          title={titles[dialog]}
          close={() => {
            setDialog("");
            setError("");
          }}
        >
          {dialog === "cart" && cartPanel}
          {["preferences", "location"].includes(dialog) && (
            <Prefs
              user={p}
              save={save}
              busy={busy}
              location={dialog === "location"}
            />
          )}
          {["signup", "login"].includes(dialog) && (
            <Auth {...{ setDialog, kind: dialog, submit: auth, busy }} />
          )}
          {dialog === "account" && (
            <div className="prefs">
              <b>{state.email || "Guest profile"}</b>
              <small>
                {p.address}, {p.city} · {diets[p.diet]}
              </small>
              <button
                className="outline"
                onClick={() => setDialog("preferences")}
              >
                <SlidersHorizontal size={18} />
                Edit preferences
              </button>
              <button className="outline" onClick={() => setDialog("token")}>
                <KeyRound size={18} />
                MCP connection
              </button>
              {state.email ? (
                <button
                  className="link"
                  onClick={() =>
                    perform(async () => {
                      await request("/api/auth/logout", "POST", {});
                      localStorage.removeItem("twiggy.session");
                      setState(empty);
                      setReady(false);
                      switchTab("Chat");
                      await connect();
                    })
                  }
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              ) : (
                <>
                  <button
                    className="primary"
                    onClick={() => setDialog("login")}
                  >
                    Sign in
                  </button>
                  <button className="link" onClick={() => setDialog("signup")}>
                    Create account
                  </button>
                </>
              )}
            </div>
          )}
          {dialog === "token" && (
            <div className="prefs">
              <p>Streamable HTTP</p>
              <code>
                {typeof window !== "undefined" ? window.location.origin : ""}
                /mcp
              </code>
              <small>
                Use a bearer token only in a trusted client. It grants full
                access to this profile, cart and orders. For a separate test
                account use POST /api/eval/token.
              </small>
              <button
                className="outline"
                onClick={() =>
                  perform(async () => {
                    await navigator.clipboard.writeText(token.current);
                    setCopied(true);
                  })
                }
              >
                <Copy size={16} />
                {copied ? "Copied" : "Copy my bearer token"}
              </button>
            </div>
          )}
          {dialog === "reset" && (
            <div className="prefs">
              <p>
                Clear this conversation? Your cart and past orders will stay.
              </p>
              <button className="primary" onClick={reset}>
                Start new chat
              </button>
            </div>
          )}
          {dialog === "cancel" && (
            <div className="prefs">
              <p>Cancel this simulated delivery before preparation begins?</p>
              <button
                className="primary"
                onClick={() =>
                  perform(async () => {
                    await tool("cancel_order", { order_id: cancelId });
                    await refresh();
                    setDialog("");
                  })
                }
              >
                Yes, cancel order
              </button>
            </div>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
        </Modal>
      )}
      {error && !dialog && (
        <div className="toast" role="alert">
          {error}
          {!ready ? (
            <button onClick={connect}>Retry</button>
          ) : (
            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          )}
        </div>
      )}
    </>
  );
}
