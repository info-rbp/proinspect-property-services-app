import { ClientPropertyFilter } from '../components/ClientPropertyFilter';
import { Link, useSearchParams } from 'react-router';
import { isClientPortal } from '../lib/workspace-sidebar';
import { useWorkspace } from '../lib/workspace';
import { PageHeading, Badge, EmptyState } from '../../../../packages/ui/components';
import { displayDate, money } from '../../../../packages/domain/index';
export default function Bookings() {
  const d = useWorkspace();
  const [search] = useSearchParams(),
    propertyId = search.get('propertyId') ?? search.get('property');
  const client = isClientPortal(d.workspace.kind);
  const canBook = client && d.workspace.role !== 'viewer';
  const records = propertyId ? d.bookings.filter((b) => b.property_id === propertyId) : d.bookings;
  return (
    <>
      <PageHeading
        eyebrow="Property visits"
        title="Bookings"
        description="Confirmed appointments and your service history."
      >
        {canBook && (
          <Link
            className="button"
            to={
              d.workspace.href +
              '/book' +
              (propertyId ? '?property=' + encodeURIComponent(propertyId) : '')
            }
          >
            + Book a service
          </Link>
        )}
        {d.workspace.kind === 'landlord' && ['owner', 'admin'].includes(d.workspace.role) && (
          <Link className="button secondary" to={d.workspace.href + '/properties#add-property'}>
            Add Property
          </Link>
        )}
      </PageHeading>
      <ClientPropertyFilter />
      {propertyId && (
        <p>
          <Link to={d.workspace.href + '/properties/' + encodeURIComponent(propertyId)}>
            Return to selected property
          </Link>{' '}
          · {records.length} bookings
        </p>
      )}
      {records.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Booking</th>
                <th>Property</th>
                <th>Appointment</th>
                <th>Price ex GST</th>
                <th>Status</th>
                <th>Next step</th>
              </tr>
            </thead>
            <tbody>
              {records.map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.service_name}</strong>
                    <p>{b.reference}</p>
                  </td>
                  <td>{b.address}</td>
                  <td>{displayDate(b.starts_at)}</td>
                  <td>{money(b.price_ex_gst_cents)}</td>
                  <td>
                    <Badge
                      status={
                        b.payment_status === 'payment_required' || b.payment_status === 'failed'
                          ? 'payment_required'
                          : b.status
                      }
                    />
                    {b.payment_id &&
                      ['payment_required', 'failed'].includes(b.payment_status ?? '') && (
                        <p>
                          <Link
                            to={
                              d.workspace.href +
                              '/finance?payment=' +
                              encodeURIComponent(b.payment_id)
                            }
                          >
                            Review payment
                          </Link>
                        </p>
                      )}
                  </td>
                  <td>
                    {(!client || canBook) &&
                    b.status === 'confirmed' &&
                    b.starts_at > new Date().toISOString() ? (
                      <Link
                        to={
                          d.workspace.href + '/booking-changes?booking=' + encodeURIComponent(b.id)
                        }
                      >
                        Change or cancel
                      </Link>
                    ) : (
                      <Link
                        to={
                          d.workspace.href +
                          '/work-orders?propertyId=' +
                          encodeURIComponent(b.property_id)
                        }
                      >
                        View progress
                      </Link>
                    )}
                    {client && (
                      <p>
                        <Link
                          to={
                            d.workspace.href +
                            '/documents?propertyId=' +
                            encodeURIComponent(b.property_id)
                          }
                        >
                          Property documents
                        </Link>
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <section className="panel">
          <EmptyState
            title="No bookings yet"
            description={canBook ? 'Book your first service and track the appointment here.' : 'Appointments will appear here once booked.'}
          />
        </section>
      )}
    </>
  );
}
