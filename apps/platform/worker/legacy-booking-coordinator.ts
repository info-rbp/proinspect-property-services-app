/**
 * Historical coordinator endpoint retained as an explicit unavailable response.
 * The old D1-backed booking contract is intentionally not forwarded to the
 * current PostgreSQL scheduler or exposed as a second booking engine.
 *
 * BookingCoordinator and BookingScheduler have different booking contracts.
 * No new application code routes requests to this historical class.
 */
export class BookingCoordinator {
  async fetch(_request: Request): Promise<Response> {
    return Response.json(
      {
        code: 'LEGACY_BOOKING_COORDINATOR_UNAVAILABLE',
        message: 'This former booking service is no longer available. Please use the current ProInspect application.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
