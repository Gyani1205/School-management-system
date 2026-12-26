import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Reads filters from the URL; fills in missing defaults so the address is always complete. */
export function useReportFilters(defaultsFor) {
  const [params, setParams] = useSearchParams();
  const current = Object.fromEntries(params);
  const filters = { ...defaultsFor(current.view), ...current };
  const complete = new URLSearchParams(filters).toString();

  useEffect(() => {
    if (complete !== params.toString()) setParams(complete, { replace: true });
  }, [complete, params, setParams]);

  const update = (next) => {
    const merged = Object.entries({ ...filters, ...next }).filter(([, value]) => value);
    setParams(Object.fromEntries(merged));
  };
  return [filters, update];
}
