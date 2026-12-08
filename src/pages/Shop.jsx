
import { useState } from "react";
import { Search, X, ShoppingBag } from "lucide-react";
import ProductCard from "../ProductCard";
import ProductModal from "../ProductModal";
import ProductSkeleton from "../ProductSkeleton";
import { EmptyState, ErrorNotice } from "../PageBits";
import { useAuth } from "../auth/useAuth";
import { useFirestoreCollection } from "../hooks/useFirestoreCollection";
import { mapFirestoreProduct } from "../productUtils";
import { isOnSale } from "../saleUtils";

function Shop({
  wishlist,
  wishlistEntries,
  wishlistReadError,
  wishlistActionError,
  wishlistActionNotice,
  toggleWishlist,
  toggleNotification,
}) {
  const [selected, setSelected] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("all"); /* "all" or "sale" */
  const { isConfigured } = useAuth();
  const {
    documents,
    loading: productsLoading,
    error,
  } = useFirestoreCollection("products", true);
  const products = documents.map(mapFirestoreProduct);
  const loading = productsLoading;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  /* First the search, then the All / On sale filter */
  const searchedProducts = normalizedQuery
    ? products.filter((product) =>
        [product.name, product.brand, product.product_id, product.id, product.description]
          .some((value) => String(value ?? "").toLowerCase().includes(normalizedQuery)),
      )
    : products;
  const filteredProducts =
    filter === "sale" ? searchedProducts.filter(isOnSale) : searchedProducts;

  return (
    <>
      
      <div className="mx-auto mb-6 flex max-w-5xl items-center gap-3">
        <div className="relative flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search products by name or brand..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="block w-full rounded-md border border-neutral-200 bg-white py-2.5 pl-10 pr-10 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-neutral-400 transition hover:text-neutral-900"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* All / On sale toggle */}
        <div
          role="group"
          aria-label="Filter products"
          className="flex shrink-0 overflow-hidden rounded-md border border-neutral-200 text-sm font-medium"
        >
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            className={`cursor-pointer px-4 py-2.5 transition ${
              filter === "all"
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            All
          </button>
          <button
            type="button"
            aria-pressed={filter === "sale"}
            onClick={() => setFilter("sale")}
            className={`cursor-pointer border-l border-neutral-200 px-4 py-2.5 transition ${
              filter === "sale"
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            On sale
          </button>
        </div>
      </div>

      {wishlistReadError && (
        <ErrorNotice>Could not load wishlist: {wishlistReadError}</ErrorNotice>
      )}
      {wishlistActionError && (
        <ErrorNotice>Wishlist update failed: {wishlistActionError}</ErrorNotice>
      )}
      {wishlistActionNotice && (
        <p role="status" className="mx-auto mb-4 max-w-5xl text-sm text-green-700">
          {wishlistActionNotice}
        </p>
      )}

      {!isConfigured ? (
        <EmptyState icon={ShoppingBag} title="Firebase is not configured">
          Configure Firebase to load products and prices.
        </EmptyState>
      ) : loading ? (
        <ProductSkeleton />
  
      ) : error ? (
        <ErrorNotice>Could not load products: {error.message}</ErrorNotice>
      ) : products.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No products yet">
          No products found in the Firestore products collection.
        </EmptyState>
      ) : filteredProducts.length === 0 ? (
        filter === "sale" && !normalizedQuery ? (
          <EmptyState icon={ShoppingBag} title="Nothing on sale right now">
            Price drops from the last 7 days show up here.
          </EmptyState>
        ) : (
          <EmptyState icon={Search} title="No results">
            Nothing matches "{searchQuery.trim()}"
            {filter === "sale" ? " in sale items" : ""}. Try a different word.
          </EmptyState>
        )
      ) : (
        <div className="mx-auto grid max-w-5xl grid-cols-4 gap-4">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlist.includes(product.id)}
              notificationEnabled={
                wishlistEntries?.find((entry) => entry.id === product.id)?.notify === true &&
                wishlistEntries?.find((entry) => entry.id === product.id)?.notification_consent_at != null
              }
              onToggleWishlist={() => toggleWishlist(product)}
              onToggleNotification={() => toggleNotification(product)}
              onExpand={() => setSelected(product)}
            />
          ))}
        </div>
      )}

      <ProductModal product={selected} onClose={() => setSelected(null)} />
    </>
  );
}

export default Shop;