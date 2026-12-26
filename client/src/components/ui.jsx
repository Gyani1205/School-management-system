export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}

export function Field({ label, children, className = '' }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${className}`}>
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

export function SectionSelect({ sections, value, onChange, allLabel }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {allLabel && <option value="">{allLabel}</option>}
      {sections?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );
}

export function Stats({ items }) {
  return (
    <dl className="card grid grid-cols-2 gap-px overflow-hidden bg-rule lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="bg-white p-4">
          <dt className="text-sm text-slate-500">{label}</dt>
          <dd className="mt-1 text-2xl font-bold text-navy">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Table({ columns, rows, rowKey, empty = 'Nothing to show yet.' }) {
  if (!rows.length) return <p className="card p-8 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-rule bg-slate-50 text-slate-600">
          <tr>{columns.map((c) => <th key={c.label} className={`px-4 py-3 font-semibold whitespace-nowrap ${c.right ? 'text-right' : ''}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-slate-50">
              {columns.map((c) => <td key={c.label} className={`px-4 py-3 ${c.right ? 'text-right whitespace-nowrap' : ''}`}>{c.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Renders loading skeleton, error with retry, or the children with the loaded data. */
export function Async({ state, children }) {
  if (state.loading) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading">
        {[1, 2, 3, 4].map((n) => <div key={n} className="h-12 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none" />)}
      </div>
    );
  }
  if (state.error) {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {state.error} <button className="link ml-2" onClick={state.reload}>Try again</button>
      </div>
    );
  }
  return state.data ? children(state.data) : null;
}
