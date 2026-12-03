import { useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";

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
    <div className="text-neutral-900">
      <h2 className="mb-6 font-serif text-[36px] font-semibold leading-tight tracking-tight">
        Settings
      </h2>

      {message && (
        <p className="mb-5 max-w-xl rounded border border-green-200 bg-green-50 px-4 py-3 text-[20px] text-green-800">
          {message}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mb-5 max-w-xl rounded border border-red-200 bg-red-50 px-4 py-3 text-[20px] text-red-800"
        >
          Something went wrong: {error}
        </p>
      )}

      <div className="max-w-xl divide-y divide-neutral-200 border-y border-neutral-200">
        <div className="py-6">
          <div className="flex items-center gap-3">
            <Bookmark size={24} className="text-neutral-500" />
            <h3 className="text-[22px] font-semibold">Clear wishlist</h3>
          </div>
          <p className="mt-2 text-[20px] text-neutral-500">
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
            className="mt-5 cursor-pointer rounded border border-neutral-300 px-5 py-2.5 text-[20px] font-semibold text-neutral-900 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear wishlist
          </button>
        </div>

        <div className="py-6">
          <div className="flex items-center gap-3">
            <Trash2 size={24} className="text-red-600" />
            <h3 className="text-[22px] font-semibold">Delete account</h3>
          </div>
          <p className="mt-2 text-[20px] text-neutral-500">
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
            className="mt-5 cursor-pointer rounded border border-red-300 px-5 py-2.5 text-[20px] font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Delete account
          </button>
        </div>
      </div>
    </div>
  );
}

export default Settings;