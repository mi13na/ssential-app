/* One place that decides whether a product counts as "on sale".
   The Price drop badge and the Shop filter both use this. */
export function isOnSale(product) {
  const currentPrice = Number(product.displayed_price ?? product.price);

  /* A drop only counts for 7 days after the scraper's last_price_drop_at */
  const dropTime = Date.parse(product.last_price_drop_at ?? "");
  const hasDropDate = !Number.isNaN(dropTime);
  const recentDrop =
    hasDropDate && Date.now() - dropTime <= 7 * 24 * 60 * 60 * 1000;

  /* If an old price is saved, it must be higher than the current one */
  const hasOldPrice = product.previous_price != null;
  const oldPriceIsHigher = Number(product.previous_price) > currentPrice;

  return hasDropDate
    ? recentDrop && (!hasOldPrice || oldPriceIsHigher)
    : hasOldPrice && oldPriceIsHigher;
}