import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { invoke, spec } from "./commerce.mjs";
import { Problem } from "./catalog.mjs";
const price = z.number().nonnegative(),
  str = z.string();
const restaurant = z
  .object({
    id: str,
    name: str,
    city: str,
    cuisine: str,
    rating: price,
    is_open: z.boolean(),
    lat: z.number(),
    lng: z.number(),
    price_band: price,
    open_hours: str,
  })
  .passthrough();
const dish = z
  .object({
    dish_id: str,
    id: str,
    name: str,
    price,
    restaurant_id: str,
    rating: price,
    veg_type: z.enum(["veg", "nonveg", "egg"]),
    spice_level: price,
    jain_friendly: z.boolean(),
    allergens: z.array(str),
    prep_minutes: price,
    eta_minutes: price,
    distance_km: price,
  })
  .passthrough();
const basket = z
  .object({
    items: z.array(dish.extend({ quantity: price, line_total: price })),
    total: price,
    currency: z.literal("INR"),
    item_count: price,
    eta_minutes: price,
    restaurant_id: str.nullable(),
    requires_double_confirmation: z.boolean(),
  })
  .passthrough();
const order = basket.extend({
  order_id: str,
  status: z.enum([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
  remaining_minutes: price,
  can_cancel: z.boolean(),
});
const output = {
  search_restaurants: z.object({
    city: str,
    restaurants: z.array(
      restaurant.extend({
        restaurant_id: str,
        min_price: price,
        eta_minutes: price,
        top_dish: dish,
      }),
    ),
    count: price,
  }),
  get_menu: z.object({
    restaurant,
    dishes: z.array(dish),
    orderable: z.boolean(),
  }),
  add_to_cart: basket,
  view_cart: basket,
  preview_order: basket.extend({
    confirmation_id: str,
    expires_at: str,
    city: str,
    address: str,
  }),
  place_order: z
    .object({
      order_id: str.optional(),
      status: str.optional(),
      total: price,
      code: str.optional(),
      requires_second_confirmation: z.boolean().optional(),
      message: str.optional(),
      items: z.array(dish).optional(),
    })
    .passthrough(),
  track_order: order,
  cancel_order: order,
};
export async function mcp(request, account) {
  const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });
  for (const [name, [description, inputSchema]] of Object.entries(spec)) {
    server.registerTool(
      name,
      {
        description,
        inputSchema,
        outputSchema: output[name],
        annotations: {
          readOnlyHint: [
            "search_restaurants",
            "get_menu",
            "view_cart",
            "track_order",
          ].includes(name),
          openWorldHint: false,
        },
      },
      async (params) => {
        try {
          const result = invoke(account.state, name, params);
          output[name].parse(result);
          await account.save();
          return {
            content: [{ type: "text", text: JSON.stringify(result) }],
            structuredContent: result,
          };
        } catch (e) {
          const failure =
            e instanceof Problem
              ? { code: e.code, message: e.message }
              : e instanceof z.ZodError
                ? { code: "SCHEMA", message: "Invalid arguments or result." }
                : {
                    code: "UNAVAILABLE",
                    message: "Could not commit the request.",
                  };
          return {
            isError: true,
            content: [{ type: "text", text: JSON.stringify(failure) }],
          };
        }
      },
    );
  }
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 32768,
  });
  await server.connect(transport);
  const headers = new Headers(request.headers);
  if (request.method === "POST") {
    headers.set("accept", "application/json, text/event-stream");
    if (!headers.has("content-type"))
      headers.set("content-type", "application/json");
  }
  // Authentication is per HTTP request, not per client-supplied session.
  return await transport.handleRequest(new Request(request, { headers }));
}
