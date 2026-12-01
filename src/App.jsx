import Settings from "./pages/Settings";
import { useState } from "react";
import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Routes, Route } from "react-router-dom";
import Layout from "./Layout";
import ProtectedRoute from "./ProtectedRoute";
import Shop from "./pages/Shop";
import Inventory from "./pages/Inventory";
import Wishlist from "./pages/Wishlist";
import Login from "./pages/Login";
import { useAuth } from "./auth/useAuth";
import { db } from "./firebase";
import { useFirestoreCollection } from "./hooks/useFirestoreCollection";

function App() {
  const [wishlistActionError, setWishlistActionError] = useState("");
  const { user } = useAuth();
  const {
    documents: wishlistEntries,
    loading: wishlistLoading,
    error: wishlistReadErrorObject,
  } = useFirestoreCollection(
    user ? `users/${user.uid}/wishlist` : null,
    Boolean(user),
  );
  const wishlist = wishlistEntries.map((entry) => entry.id);
  const wishlistReadError = wishlistReadErrorObject?.message || "";

  async function toggleWishlist(product) {
    setWishlistActionError("");
    if (!user || !db) {
      setWishlistActionError("Sign in to save products to your wishlist.");
      return;
    }

    const productId = String(product.product_id ?? product.id ?? "");
    if (!productId) {
      setWishlistActionError("This product is missing its product ID.");
      return;
    }

    const wishlistDocument = doc(db, "users", user.uid, "wishlist", productId);
    const alreadySaved = wishlistEntries.some((entry) => entry.id === productId);

    try {
      if (alreadySaved) {
        await deleteDoc(wishlistDocument);
      } else {
        const savedPrice = Number(product.displayed_price ?? product.price);
        if (!Number.isFinite(savedPrice)) {
          setWishlistActionError("This product does not have a valid price to save.");
          return;
        }

        await setDoc(wishlistDocument, {
          saved_at: serverTimestamp(),
          saved_price: savedPrice,
          notify: true,
        });
      }
    } catch (error) {
      setWishlistActionError(error.message);
    }
  }

  async function clearWishlist() {
    if (!user || !db) throw new Error("Sign in first.");
    await Promise.all(
      wishlistEntries.map((entry) =>
        deleteDoc(doc(db, "users", user.uid, "wishlist", entry.id))
      )
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Layout />}>
        <Route
          path="/"
          element={
            <Shop
              wishlist={wishlist}
              wishlistReadError={wishlistReadError}
              wishlistActionError={wishlistActionError}
              toggleWishlist={toggleWishlist}
            />
          }
        />
        <Route element={<ProtectedRoute />}>
          <Route
            path="/settings"
            element={
              <Settings
                clearWishlist={clearWishlist}
                deleteAccount={async () => alert("delete account (placeholder)")}
              />
            }
          />
          <Route path="/inventory" element={<Inventory />} />
          <Route
            path="/wishlist"
            element={
              <Wishlist
                wishlistEntries={wishlistEntries}
                wishlistLoading={wishlistLoading}
                wishlistReadError={wishlistReadError}
                wishlistActionError={wishlistActionError}
                toggleWishlist={toggleWishlist}
              />
            }
          />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;