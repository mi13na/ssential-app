import {
  collection,
  doc,
  getDocs,
  writeBatch,
} from "firebase/firestore";
import {
  GoogleAuthProvider,
  deleteUser,
  reauthenticateWithPopup,
} from "firebase/auth";
import { auth, db } from "../firebase";

export async function deleteMyAccount() {
  const user = auth.currentUser;
  if (!user) throw new Error("You are not signed in.");

  // 1. Ask for a fresh Google sign-in first (Firebase requires this
  //    for deleting an account). Doing it first means nothing is
  //    deleted if the person cancels the popup.
  await reauthenticateWithPopup(user, new GoogleAuthProvider());

  // 2. Delete the wishlist docs and the user's own doc
  const wishlistSnap = await getDocs(
    collection(db, "users", user.uid, "wishlist")
  );
  const batch = writeBatch(db);
  wishlistSnap.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, "users", user.uid));
  await batch.commit();

  // 3. Delete the Firebase account itself
  await deleteUser(user);
}