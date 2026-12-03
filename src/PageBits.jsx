/* Small reusable pieces so every page looks consistent */

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col items-center rounded-lg border border-dashed border-neutral-300 px-6 py-16 text-center">
      {Icon && (
        <Icon size={32} strokeWidth={1.5} className="mb-3 text-neutral-400" />
      )}
      <p className="font-serif text-lg font-semibold text-neutral-900">{title}</p>
      {children && <p className="mt-1 text-sm text-neutral-500">{children}</p>}
    </div>
  );
}

export function ErrorNotice({ children }) {
  return (
    <p
      role="alert"
      className="mx-auto mb-4 max-w-5xl rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      {children}
    </p>
  );
}