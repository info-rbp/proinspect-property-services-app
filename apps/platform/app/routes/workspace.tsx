import { useEffect, useRef, useState } from 'react';
import { ClientServiceTabs } from '../components/ClientServiceTabs';
import {
  Form,
  Link,
  NavLink,
  Outlet,
  useLoaderData,
  useLocation,
  useNavigation,
  type LoaderFunctionArgs,
} from 'react-router';
import { loadApi } from '../lib/api.server';
import type { WorkspaceData } from '../lib/workspace';
import { portalFamily, PORTAL_FAMILIES, effectiveExperienceLabels } from '../../../../packages/domain/portal-experience';
import { MORE_TOOL_GROUPS } from '../../../../packages/domain/portal-navigation';
import { clientSection, isClientPortal, buildWorkspaceSidebarItems } from '../lib/workspace-sidebar';
export async function loader({ request, context, params }: LoaderFunctionArgs) {
  return (await loadApi(
    request,
    context,
    `/api/w/${params.kind}/${params.scopeId}`,
  )) as unknown as WorkspaceData;
}
export default function WorkspaceLayout() {
  const data = useLoaderData<typeof loader>(),
    { workspace: w, user } = data;
  const [open, setOpen] = useState(false),
    [toolSearch, setToolSearch] = useState(''),
    pending = useNavigation().state !== 'idle';
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { primary, secondary } = buildWorkspaceSidebarItems(data);
  const pathname = useLocation().pathname;
  const client = isClientPortal(w.kind);
  const path = pathname.slice(w.href.length + 1);
  const section = clientSection(path);
  const related = secondary.filter(([key]) => clientSection(key) === section);
  const currentSection = [...primary, ...secondary]
    .filter(([path]) => pathname === w.href + (path ? '/' + path : '') ||
      (Boolean(path) && pathname.startsWith(w.href + '/' + path + '/')))
    .sort(([left], [right]) => right.length - left.length)[0]?.[1] ?? 'Workspace';
  useEffect(() => {
    setOpen(false);
    setToolSearch('');
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [open]);
  const toolGroups = MORE_TOOL_GROUPS;
  const searchText = toolSearch.trim().toLocaleLowerCase();
  const groupedTools = toolGroups.map(group => ({
    label: group.label,
    links: secondary.filter(([path, label]) => group.paths.includes(path) && (!searchText || label.toLocaleLowerCase().includes(searchText))),
  })).filter(group => group.links.length > 0);
  const ungroupedTools = secondary.filter(([path, label]) => !toolGroups.some(group => group.paths.includes(path)) && (!searchText || label.toLocaleLowerCase().includes(searchText)));
  if (ungroupedTools.length) groupedTools.push({ label: 'Other tools', links: ungroupedTools });
  const moreActive = secondary.some(([path]) =>
    pathname === `${w.href}/${path}` || pathname.startsWith(`${w.href}/${path}/`),
  );
  const [moreOpen, setMoreOpen] = useState(moreActive);
  useEffect(() => {
    if (moreActive) setMoreOpen(true);
  }, [pathname, moreActive]);
  return (
    <div className="app-shell" data-client={client || undefined} data-density={w.displayDensity ?? 'comfortable'}>
      {pending && <div className="loading-line" role="progressbar" aria-label="Loading page" />}
      {open && <button type="button" className="pi-sidebar-scrim" aria-label="Close navigation"
        onClick={() => { setOpen(false); toggleRef.current?.focus(); }} />}
      <aside id="portal-sidebar" className={`sidebar ${open ? 'open' : ''}`} aria-label="Workspace navigation">
        <Link className="brand inverse" to="/workspaces">
          ProInspect<span>PROPERTY SERVICES</span>
        </Link>
        {open && <button ref={closeRef} type="button" className="pi-mobile-menu-close"
          onClick={() => { setOpen(false); toggleRef.current?.focus(); }}>Close menu</button>}
        <div className="workspace-label">{client ? "Client Portal" : <>{PORTAL_FAMILIES[portalFamily(w.kind)].name} · {effectiveExperienceLabels(w).join(' · ')}</>}</div>
        <nav className="side-nav">
          {primary.map(([path, label]) => (
            <NavLink className={client && section === path ? 'active' : undefined} end={!path} onClick={() => setOpen(false)} key={path}
              to={`${w.href}${path ? '/' + path : ''}`}>
              {label}
            </NavLink>
          ))}
          {!client && secondary.length > 0 && (
            <details
              className="side-nav-more"
              open={moreOpen}
              onToggle={(event) => setMoreOpen(event.currentTarget.open)}
            >
              <summary aria-label="More tools">
                <span>More tools</span>
                <span className="side-nav-count">{secondary.length}</span>
                <svg className="side-nav-chevron" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <div className="side-nav-more-content">
                {secondary.length > 8 && (
                  <label className="side-nav-search-label" htmlFor="portal-tool-search">
                    Find a tool
                    <input id="portal-tool-search" type="search" value={toolSearch}
                      placeholder="Search workspace tools" onChange={event => setToolSearch(event.target.value)} />
                  </label>
                )}
                {groupedTools.length ? groupedTools.map(group => (
                  <section className="side-nav-group" key={group.label} aria-label={group.label}>
                    <h2>{group.label}</h2>
                    <div className="side-nav-more-links">
                      {group.links.map(([path, label]) => (
                        <NavLink className={client && section === path ? 'active' : undefined} end={!path} key={path} onClick={() => { setOpen(false); setToolSearch(''); }}
                          to={`${w.href}/${path}`}>{label}</NavLink>
                      ))}
                    </div>
                  </section>
                )) : <p className="side-nav-no-results">No matching tools</p>}
              </div>
            </details>
          )}
        </nav>
        <div className="sidebar-foot">
          {!client && <><Link to={w.href+'/experience-settings'}>My portal preferences</Link>
          <Link to="/account">Account &amp; sign-in security</Link></>}
          <Link to="/workspaces">My ProInspect / Switch workspace →</Link>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="actions">
            <button
              ref={toggleRef}
              className="mobile-toggle"
              type="button"
              aria-label="Open navigation"
              aria-expanded={open}
              aria-controls="portal-sidebar"
              onClick={() => setOpen(!open)}
            >
              <span aria-hidden="true">☰</span>
            </button>
            <div className="topbar-context">
              {w.name}
              <span>{PORTAL_FAMILIES[portalFamily(w.kind)].name}</span>
            </div>
          </div>
          <div className="topbar-user">
            <span className="avatar" aria-hidden="true">
              {(user.display_name || user.email).slice(0, 1).toUpperCase()}
            </span>
            <span className="user-name">{user.display_name || user.email}</span>
            <Form action="/signout" method="post">
              <button className="button secondary small">Sign out</button>
            </Form>
          </div>
        </header>
        <main id="main" className="content" tabIndex={-1}>
          <nav className="portal-breadcrumb" aria-label="Breadcrumb">
            <Link to="/workspaces">Workspaces</Link><span aria-hidden="true">/</span>
            <Link to={w.href}>{PORTAL_FAMILIES[portalFamily(w.kind)].name}</Link>
            <span aria-hidden="true">/</span><span aria-current="page">{currentSection}</span>
          </nav>
          {client && section && (related.length > 0 || section === 'account-services') && (
            <nav className="client-context" aria-label="Section links">
              {path !== section && primary.filter(([key]) => key === section).map(([key,label]) =>
                <Link key={key} to={w.href+'/'+key}>{label}</Link>)}
              {related.map(([key,label]) => <NavLink key={key} to={w.href+'/'+key}>{label}</NavLink>)}
              {section === 'account-services' && <Link to="/account">Account &amp; sign-in security</Link>}
            </nav>
          )}
          {(!client || path === 'bookings') && <ClientServiceTabs data={data} />}
          <Outlet context={data} />
        </main>
      </div>
    </div>
  );
}
