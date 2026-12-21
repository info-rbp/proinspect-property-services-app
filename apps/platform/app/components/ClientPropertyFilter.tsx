import { useSearchParams } from 'react-router';
import { useWorkspace } from '../lib/workspace';
import { isClientPortal } from '../lib/workspace-sidebar';

export function ClientPropertyFilter() {
  const { properties, workspace } = useWorkspace();
  const [search, setSearch] = useSearchParams();
  if (!isClientPortal(workspace.kind) || properties.length < 2) return null;
  return (
    <label className="booking-filter">
      Filter by property
      <select
        value={search.get('propertyId') ?? search.get('property') ?? ''}
        onChange={(event) => {
          const next = new URLSearchParams(search);
          next.delete('property');
          next.delete('propertyId');
          if (event.target.value) next.set('propertyId', event.target.value);
          setSearch(next);
        }}
      >
        <option value="">All properties</option>
        {properties.map((p) => (
          <option key={p.id} value={p.id}>{p.address} · {p.suburb}</option>
        ))}
      </select>
    </label>
  );
}
