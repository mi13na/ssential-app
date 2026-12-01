// import { useState } from "react";
// import { Link, Outlet } from "react-router-dom";

// function Layout() {
//   const [menuOpen, setMenuOpen] = useState(false);

//   return (
//     <div className="flex h-screen flex-col">
//       <header className="flex h-[75px] items-center justify-between bg-neutral-800 px-6">
//         <button
//           onClick={() => setMenuOpen(!menuOpen)}
//           className="flex h-8 w-8 cursor-pointer flex-col justify-between py-1"
//           aria-label="Toggle menu"
//         >
//           <span className="h-[3px] w-full rounded bg-white"></span>
//           <span className="h-[3px] w-full rounded bg-white"></span>
//           <span className="h-[3px] w-full rounded bg-white"></span>
//         </button>

//         <h1 className="text-2xl font-bold text-white">ssential app</h1>

//         <div className="h-12 w-12 rounded-full bg-white"></div>
//       </header>

//       {menuOpen && (
//         <div
//           onClick={() => setMenuOpen(false)}
//           className="fixed inset-0 top-[75px] z-[5] bg-black/40"
//         ></div>
//       )}

//       <aside
//         className={`fixed left-0 top-[75px] z-10 h-[calc(100vh-75px)] w-[30%] bg-neutral-800 p-6 text-xl text-white transition-transform duration-300 ${
//           menuOpen ? "translate-x-0" : "-translate-x-full"
//         }`}
//       >
//         <p className="mb-4 text-2xl font-semibold">Menu</p>
//         <ul className="space-y-4">
//           <li>
//             <Link to="/" onClick={() => setMenuOpen(false)}>Shop</Link>
//           </li>
//           <li>
//             <Link to="/inventory" onClick={() => setMenuOpen(false)}>Inventory</Link>
//           </li>
//           <li>
//             <Link to="/wishlist" onClick={() => setMenuOpen(false)}>Wishlist</Link>
//           </li>
//           <li>Settings</li>
//         </ul>
//       </aside>

//       <div className="flex flex-1 overflow-hidden">
//         <aside className="w-[30%] bg-white">{/* side bar */}</aside>

//         <main className="flex-1 overflow-y-auto bg-neutral-500 p-4">
//           <Outlet />
//         </main>
//       </div>
//     </div>
//   );
// }

// export default Layout;

import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { useAuth } from "./auth";
import Spinner from "./Spinner";
import Collage from "./Collage";

function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [signInError, setSignInError] = useState("");
  const { user, loading, authError, signOut, isConfigured } = useAuth();

  async function handleAuth(action) {
    setSignInError("");
    try {
      await action();
    } catch (error) {
      setSignInError(error.message);
    }
  }

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-[75px] items-center justify-between bg-neutral-800 px-6">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex h-8 w-8 cursor-pointer flex-col justify-between py-1"
          aria-label="Toggle menu"
        >
          <span className="h-[3px] w-full rounded bg-white"></span>
          <span className="h-[3px] w-full rounded bg-white"></span>
          <span className="h-[3px] w-full rounded bg-white"></span>
        </button>

        <h1 className="text-2xl font-bold text-white">ssential app</h1>

        <div className="relative flex items-center gap-3">
          {!isConfigured ? (
            <Link
              to="/login"
              className="rounded bg-white px-4 py-2 text-sm font-semibold text-neutral-800"
            >
              Sign in
            </Link>
          ) : loading ? (
            <Spinner />
          ) : user ? (
            <>
              <button
                onClick={() => setUserMenuOpen((open) => !open)}
                className="cursor-pointer"
                aria-label="Account menu"
                aria-expanded={userMenuOpen}
              >
                {user.photoURL && !photoFailed ? (
                  <img
                    src={user.photoURL}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoFailed(true)}
                    className="h-12 w-12 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-xl font-bold text-neutral-800">
                    {(user.displayName || user.email || "U").charAt(0).toUpperCase()}
                  </span>
                )}
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 top-14 z-30 w-32 rounded bg-white py-1 shadow">
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      handleAuth(signOut);
                    }}
                    className="w-full cursor-pointer px-4 py-2 text-left text-neutral-800 hover:bg-neutral-200"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </>
          ) : (
            <Link
              to="/login"
              className="rounded bg-white px-4 py-2 text-sm font-semibold text-neutral-800"
            >
              Sign in
            </Link>
          )}
        </div>
      </header>

      {(authError || signInError) && (
        <p role="alert" className="bg-red-100 px-4 py-2 text-sm text-red-800">
          Firebase account action failed: {(authError || signInError).message}
        </p>
      )}

      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 top-[75px] z-[5] bg-black/40"
        ></div>
      )}

      <aside
        className={`fixed left-0 top-[75px] z-10 h-[calc(100vh-75px)] w-[30%] bg-neutral-800 p-6 text-xl text-white transition-transform duration-300 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <p className="mb-4 text-2xl font-semibold">Menu</p>
        <ul className="space-y-4">
          <li>
            <Link to="/" onClick={() => setMenuOpen(false)}>Shop</Link>
          </li>
          <li>
            <Link to="/inventory" onClick={() => setMenuOpen(false)}>Inventory</Link>
          </li>
          <li>
            <Link to="/wishlist" onClick={() => setMenuOpen(false)}>Wishlist</Link>
          </li>
          <li>
            <Link to="/settings" onClick={() => setMenuOpen(false)}>Settings</Link>
          </li>
        </ul>
      </aside>

      <div className="flex flex-1 overflow-hidden">
        <aside className="relative w-[30%] overflow-hidden bg-white">
            <Collage />
          </aside>

        <main className="flex-1 overflow-y-auto bg-neutral-500 p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default Layout;