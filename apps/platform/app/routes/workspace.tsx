import { Outlet, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { loadApi } from '../lib/api.server';
import type { WorkspaceData } from '../lib/workspace';
import { WorkspaceShell } from '../components/WorkspaceShell';

export async function loader({ request, context, params }: LoaderFunctionArgs) {
  return (await loadApi(
    request,
    context,
    `/api/w/${params.kind}/${params.scopeId}`,
  )) as unknown as WorkspaceData;
}
export default function WorkspaceLayout() {
  const data = useLoaderData<typeof loader>();
  return <WorkspaceShell data={data}><Outlet context={data} /></WorkspaceShell>;
}
