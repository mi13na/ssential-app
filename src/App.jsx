import Settings from "./pages/Settings";
import { useState } from "react";
import { deleteDoc, deleteField, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Routes, Route, useNavigate } from "react-router-dom";
import Layout from "./Layout";
import ProtectedRoute from "./ProtectedRoute";
import Shop from "./pages/Shop";
import Wishlist from "./pages/Wishlist";
import Login from "./pages/Login";
import { useAuth } from "./auth/useAuth";
import { db } from "./firebase";
import { useFirestoreCollection } from "./hooks/useFirestoreCollection";
import { deleteMyAccount } from "./auth/deleteAccount";

function hasEmailAlertConsent(entry) {
  return entry?.notify === true && entry.notification_consent_at != null;
}

function App() {
  const [wishlistActionError, setWishlistActionError] = useState("");
  const [wishlistActionNotice, setWishlistActionNotice] = useState("");
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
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
    setWishlistActionNotice("");

    /* Still checking whether someone is signed in: do nothing yet */
    if (authLoading) return;

    /* Signed out: send them to the sign-in page */
    if (!user) {
      navigate("/login");
      return;
    }

    if (!db) {
      setWishlistActionError("Firebase is not configured.");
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
          notify: false,
          product_id: productId,
        });
      }
    } catch (error) {
      setWishlistActionError(error.message);
    }
  }

  async function toggleNotification(product) {
    setWishlistActionError("");
    setWishlistActionNotice("");
    if (!user || !db) {
      setWishlistActionError("Sign in to update notification preferences.");
      return;
    }

    const productId = String(product.product_id ?? product.id ?? "");
    const entry = wishlistEntries.find((item) => item.id === productId);
    if (!productId || !entry) return;
    const enableAlerts = !hasEmailAlertConsent(entry);

    try {
      await setDoc(
        doc(db, "users", user.uid, "wishlist", productId),
        {
          notify: enableAlerts,
          product_id: productId,
          notification_consent_at: enableAlerts ? serverTimestamp() : deleteField(),
        },
        { merge: true },
      );
      setWishlistActionNotice(
        enableAlerts
          ? "Price-drop email alerts enabled for this item."
          : "Price-drop email alerts disabled for this item.",
      );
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
            <Route
              element={<Layout wishlist={wishlist} toggleWishlist={toggleWishlist} />}
      >
        <Route
          path="/"
          element={
            <Shop
              wishlist={wishlist}
              wishlistEntries={wishlistEntries}
              wishlistReadError={wishlistReadError}
              wishlistActionError={wishlistActionError}
              wishlistActionNotice={wishlistActionNotice}
              toggleWishlist={toggleWishlist}
              toggleNotification={toggleNotification}
            />
          }
        />
        <Route element={<ProtectedRoute />}>
          <Route
            path="/settings"
            element={
              <Settings
                clearWishlist={clearWishlist}
                deleteAccount={deleteMyAccount}
              />
            }
          />
          <Route
            path="/wishlist"
            element={
              <Wishlist
                wishlistEntries={wishlistEntries}
                wishlistLoading={wishlistLoading}
                wishlistReadError={wishlistReadError}
                wishlistActionError={wishlistActionError}
                wishlistActionNotice={wishlistActionNotice}
                toggleWishlist={toggleWishlist}
                toggleNotification={toggleNotification}
              />
            }
          />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;