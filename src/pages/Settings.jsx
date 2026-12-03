import { useState } from "react";

function Settings({ clearWishlist, deleteAccount }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  /* Runs an action, asks "are you sure?" first, and shows success or error */
  async function run(action, question, successText) {
    if (!window.confirm(question)) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
      setMessage(successText);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-5xl text-white">
      <h2 className="mb-4 text-2xl font-bold">Settings</h2>

      {message && <p className="mb-4 text-green-200">{message}</p>}
      {error && (
        <p role="alert" className="mb-4 text-red-100">
          Something went wrong: {error}
        </p>
      )}

      <div className="flex max-w-md flex-col gap-6">
        <div className="rounded bg-neutral-700 p-4">
          <h3 className="font-semibold">Clear wishlist</h3>
          <p className="mt-1 text-sm text-neutral-300">
            Removes every item from your wishlist.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              run(
                clearWishlist,
                "Remove everything from your wishlist?",
                "Your wishlist has been cleared."
              )
            }
            className="mt-3 cursor-pointer rounded bg-white px-4 py-2 font-semibold text-neutral-800 disabled:opacity-50"
          >
            Clear wishlist
          </button>
        </div>

        <div className="rounded bg-neutral-700 p-4">
          <h3 className="font-semibold">Delete account</h3>
          <p className="mt-1 text-sm text-neutral-300">
            Permanently deletes your account. This cannot be undone.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              run(
                deleteAccount,
                "Permanently delete your account? This cannot be undone.",
                "Your account has been deleted."
              )
            }
            className="mt-3 cursor-pointer rounded bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
          >
            Delete account
          </button>
        </div>
      </div>
    </div>
  );
}

export default Settings;