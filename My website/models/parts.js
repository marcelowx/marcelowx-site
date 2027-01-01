/* The maps of one model travel in groups of hours: one answer of this site's function for each group
   (netlify/functions/models.mjs), so a whole loop costs 4 to 6 calls. The page and the function both read this. */
import { hoursOf } from "./fields.js";
export function partsOf(model, field) {
  const hours = hoursOf(model, field), n = Math.ceil(hours.length / (model === "hrrr" ? 5 : 8)), each = Math.ceil(hours.length / n); // HRRR's maps are the biggest
  return Array.from({ length: n }, (_, k) => hours.slice(k * each, k * each + each));
}
