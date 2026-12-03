

// import { Bookmark, Maximize2 } from "lucide-react";
// import { formatProductPrice } from "./productUtils";

// function ProductCard({ product, isWishlisted, onToggleWishlist, onExpand }) {
//   // const hasPriceDrop =
//   //   product.previous_price != null &&
//   //   Number(product.previous_price) > Number(product.price);



//   /* Only show the badge for 7 days after the drop (uses the scraper's last_price_drop_at) */
//   const dropTime = Date.parse(product.last_price_drop_at ?? "");
//   const recentDrop =
//     Number.isNaN(dropTime) || Date.now() - dropTime <= 7 * 24 * 60 * 60 * 1000;

//   const hasPriceDrop =
//     product.previous_price != null &&
//     Number(product.previous_price) > currentPrice &&
//     recentDrop;

//   /* NEW: runs when the user starts dragging the image */
//   function handleDragStart(e) {
//     e.dataTransfer.setData("application/json", JSON.stringify(product));
//     const img = e.currentTarget.querySelector("img");
//     if (img) e.dataTransfer.setDragImage(img, img.width / 2, img.height / 2);
//   }

//   return (
//     <div className="group flex flex-col overflow-hidden rounded border border-neutral-200 bg-white">
//       {/* NEW: draggable and onDragStart on this box */}
//       <div
//         className="relative cursor-grab bg-white"
//         draggable
//         onDragStart={handleDragStart}
//       >
//         {product.image ? (
//           <img
//             src={product.image}
//             alt={product.name}
//             className="aspect-square w-full bg-white object-contain"
//           />
//         ) : (
//           <div className="flex aspect-square items-center justify-center bg-white p-4 text-center text-sm text-neutral-600">
//             Image unavailable
//           </div>
//         )}

//         {hasPriceDrop && (
//           <span className="absolute left-2 top-2 rounded bg-green-600 px-2 py-1 text-xs font-semibold text-white">
//             Price drop
//           </span>
//         )}

//         <div className="absolute i  
//         const currentPrice = Number(product.displayed_price ?? product.price);nset-0 flex items-center justify-center gap-4 bg-neutral-700/60 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
//           <button
//             onClick={onToggleWishlist}
//             aria-label="Add to wishlist"
//             className="cursor-pointer rounded-full bg-white p-2 text-neutral-800 transition-transform hover:scale-110"
//           >
//             <Bookmark size={20} fill={isWishlisted ? "currentColor" : "none"} />
//           </button>

//           <button
//             onClick={onExpand}
//             aria-label="View details"
//             className="cursor-pointer rounded-full bg-white p-2 text-neutral-800 transition-transform hover:scale-110"
//           >
//             <Maximize2 size={20} />
//           </button>
//         </div>
//       </div>

//       <p className="p-2 text-center font-semibold">
//         {hasPriceDrop && (
//           <span className="mr-2 font-normal text-neutral-500 line-through">
//             {formatProductPrice({
//               ...product,
//               displayed_price: undefined,
//               price: product.previous_price,
//             })}
//           </span>
//         )}
//         {formatProductPrice(product)}
//       </p>
//     </div>
//   );
// }

// export default ProductCard;

import { Bookmark, Maximize2 } from "lucide-react";
import { formatProductPrice } from "./productUtils";

function ProductCard({ product, isWishlisted, onToggleWishlist, onExpand }) {
  console.log(product.name, "| drop date:", product.last_price_drop_at, "| previous:", product.previous_price);
  const currentPrice = Number(product.displayed_price ?? product.price);

  /* Badge shows for 7 days after the scraper's last_price_drop_at */
  const dropTime = Date.parse(product.last_price_drop_at ?? "");
  const hasDropDate = !Number.isNaN(dropTime);
  const recentDrop =
    hasDropDate && Date.now() - dropTime <= 7 * 24 * 60 * 60 * 1000;

  /* If an old price is saved, it must be higher than the current one */
  const hasOldPrice = product.previous_price != null;
  const oldPriceIsHigher = Number(product.previous_price) > currentPrice;

  const hasPriceDrop = hasDropDate
    ? recentDrop && (!hasOldPrice || oldPriceIsHigher)
    : hasOldPrice && oldPriceIsHigher;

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