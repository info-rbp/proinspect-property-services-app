import { ClientPropertyFilter } from '../components/ClientPropertyFilter';
import { isClientPortal } from '../lib/workspace-sidebar';
import { Link, useSearchParams } from 'react-router';
import { useWorkspace } from '../lib/workspace';
import { PageHeading, Badge, EmptyState } from '../../../../packages/ui/components';
import { displayDate } from '../../../../packages/domain/index';
export default function Documents() {
  const d = useWorkspace();
  const [search] = useSearchParams();
  const client = isClientPortal(d.workspace.kind);
  const property = client && (search.get('propertyId') ?? search.get('property'));
  const documents = property ? d.documents.filter(doc => doc.property_id === property) : d.documents;
  return (
    <>
      {!client && <div className="actions">
        {['landlord', 'property-manager', 'commercial', 'strata-manager', 'staff'].includes(
          d.workspace.kind,
        ) && (
          <Link className="button secondary" to={`${d.workspace.href}/document-operations`}>
            Prepare or request a document
          </Link>
        )}
      </div>}
      <PageHeading
        eyebrow="Your property record"
        title="Documents & reports"
        description="Files issued to your authorised account or tenancy. Document access is checked whenever you download."
      />
      <ClientPropertyFilter />
      {documents.length ? (
        <div className="grid-3">
          {documents.map((doc) => (
            <article className="panel stack" key={doc.id}>
              <div className="actions" style={{ justifyContent: 'space-between' }}>
                <span className="eyebrow">PDF document</span>
                <Badge status={doc.status} />
              </div>
              <h2>{doc.title}</h2>
              <p className="small">{doc.address}</p>
              <p className="small">
                {displayDate(doc.issued_at || doc.created_at)}
                <br />
                Version {doc.version} · {(doc.size / 1024).toFixed(0)} KB
              </p>
              <a
                className="button secondary"
                href={`/api${d.workspace.href}/documents/${doc.id}/download`}
              >
                Download PDF
              </a>
            </article>
          ))}
        </div>
      ) : (
        <section className="panel">
          <EmptyState
            title="No documents have been issued yet"
            description="When a report or document is made available to you, it will appear here. You will also receive a notification."
          />
        </section>
      )}
    </>
  );
}
