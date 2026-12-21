import { PrismaClient } from "@prisma/client";
import restaurants from "../data/restaurants.json";
import dishes from "../data/dishes.json";

const db = new PrismaClient();

async function main() {
  await db.restaurant.createMany({
    skipDuplicates: true,
    data: restaurants.map((r: any) => ({
      id: r.id, name: r.name, city: r.city, cuisine: r.cuisine,
      description: r.description, // stored raw; ALWAYS pass through sanitizeDescription() before it reaches an LLM
      lat: r.lat, lng: r.lng, rating: r.rating, openHours: r.open_hours,
      isOpen: r.is_open, priceBand: r.price_band,
    })),
  });
  await db.dish.createMany({
    skipDuplicates: true,
    data: dishes.map((d: any) => ({
      id: d.id, restaurantId: d.restaurant_id, name: d.name, vegType: d.veg_type,
      jainFriendly: d.jain_friendly, spiceLevel: d.spice_level,
      allergens: d.allergens, price: d.price, prepMinutes: d.prep_minutes, rating: d.rating,
    })),
  });
  console.log("seeded", await db.restaurant.count(), "restaurants,", await db.dish.count(), "dishes");
}
main().finally(() => db.$disconnect());
