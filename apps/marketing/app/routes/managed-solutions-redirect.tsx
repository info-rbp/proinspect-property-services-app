import { redirect } from 'react-router';

/** Canonical redirect from /managed-solutions to /subscriptions. */
export function loader() {
  return redirect('/subscriptions', 302);
}

export default function ManagedSolutionsRedirect() {
  return null;
}
