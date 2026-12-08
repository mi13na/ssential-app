import { Bell, BellOff, Bookmark, Maximize2 } from "lucide-react";
import { formatProductPrice } from "./productUtils";
import { isOnSale } from "./saleUtils";

function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onToggleNotification,
  notificationEnabled,
  onExpand,
}) {
  const hasPriceDrop = isOnSale(product);
  const hasOldPrice = product.previous_price != null;

  /* Runs when the user starts dragging the image */
  function handleDragStart(e) {
    e.dataTransfer.setData("application/json", JSON.stringify(product));
    const img = e.currentTarget.querySelector("img");
    if (img) e.dataTransfer.setDragImage(img, img.width / 2, img.height / 2);
  }

  return (
    <div className="group flex flex-col overflow-hidden rounded border border-neutral-200 bg-white">
      <div
        className="relative cursor-grab bg-white"
        draggable
        onDragStart={handleDragStart}
      >
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            className="aspect-square w-full bg-white object-contain"
          />
        ) : (
          <div className="flex aspect-square items-center justify-center bg-white p-4 text-center text-sm text-neutral-600">
            Image unavailable
          </div>
        )}

        {hasPriceDrop && (
          <span className="absolute left-2 top-2 rounded bg-green-600 px-2 py-1 text-xs font-semibold text-white">
            Price drop
          </span>
        )}

        {isWishlisted && onToggleNotification && (
          <button
            type="button"
            onClick={onToggleNotification}
            aria-label={notificationEnabled ? "Disable price-drop email alerts" : "Enable price-drop email alerts"}
            aria-pressed={notificationEnabled}
            title={notificationEnabled ? "Email price-drop alerts on" : "Email price-drop alerts off"}
            className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-white p-2 text-neutral-800 shadow transition-transform hover:scale-110"
          >
            {notificationEnabled ? <Bell size={18} fill="currentColor" /> : <BellOff size={18} />}
          </button>
        )}

        <div className="absolute inset-0 flex items-center justify-center gap-4 bg-neutral-700/60 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <button
            onClick={onToggleWishlist}
            aria-label="Add to wishlist"
            className="cursor-pointer rounded-full bg-white p-2 text-neutral-800 transition-transform hover:scale-110"
          >
            <Bookmark size={20} fill={isWishlisted ? "currentColor" : "none"} />
          </button>

          <button
            onClick={onExpand}
            aria-label="View details"
            className="cursor-pointer rounded-full bg-white p-2 text-neutral-800 transition-transform hover:scale-110"
          >
            <Maximize2 size={20} />
          </button>
        </div>
      </div>

      <p className="p-2 text-center font-semibold">
        {hasPriceDrop && hasOldPrice && (
          <span className="mr-2 font-normal text-neutral-500 line-through">
            {formatProductPrice({
              ...product,
              displayed_price: undefined,
              price: product.previous_price,
            })}
          </span>
        )}
        {formatProductPrice(product)}
      </p>
    </div>
  );
}

export default ProductCard;