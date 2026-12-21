import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { loadApi } from '../lib/api.server';
import { useWorkspace } from '../lib/workspace';
import { Dashboard, type StaffReport } from '../components/Dashboard';

export async function loader({ request, context, params }: LoaderFunctionArgs) {
  if (params.kind !== 'staff') return { staffReports: [] as StaffReport[] };
  const result = await loadApi(request, context,
    '/api/w/staff/' + encodeURIComponent(String(params.scopeId)) + '/reports') as { reports?: StaffReport[] };
  return { staffReports: result.reports ?? [] };
}
export default function Overview() {
  const data = useWorkspace();
  const { staffReports } = useLoaderData<typeof loader>();
  return <Dashboard data={data} staffReports={staffReports} />;
}
