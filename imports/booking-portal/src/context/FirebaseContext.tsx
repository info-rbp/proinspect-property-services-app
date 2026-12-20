import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BLUEPRINT_LIMITS,
  BLUEPRINT_PATTERNS,
  clampInt,
  clampString,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeDocId,
  sanitizePhone,
  sanitizePostcode,
} from '../lib/firebase';
import type { BookingSummary, SectorType } from '../shared/types';

export interface CloudBookingSummary {
  id: string;
  ownerUid: string;
  bookingReference: string;
  serviceCode: string;
  serviceName: string;
  sector: SectorType;
  propertyAddress: string;
  suburb: string;
  postcode: string;
  pathway: 'GUEST' | 'SUBSCRIPTION' | 'AGENCY';
  bookingStatus: string;
  paymentStatus: string;
  schedulingStatus: string;
  scheduledStartUtc: string | null;
  scheduledEndUtc: string | null;
  totalCents: number;
  currency: 'AUD';
}

export interface CloudSavedProperty {
  id: string;
  ownerUid: string;
  addressLine1: string;
  suburb: string;
  state: 'WA';
  postcode: string;
  sector: SectorType;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  propertyNotes: string;
}

interface FirebaseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  cloudBookings: CloudBookingSummary[];
  savedProperties: CloudSavedProperty[];
  cloudError: string | null;
  syncCloudBooking: (booking: BookingSummary) => Promise<void>;
  updateCloudBookingScheduleOrCancel: (booking: BookingSummary) => Promise<void>;
  saveCloudProperty: (input: {
    id?: string;
    addressLine1: string;
    suburb: string;
    postcode: string;
    sector: SectorType;
    bedrooms?: number;
    bathrooms?: number;
    parking?: number;
    propertyNotes?: string;
  }) => Promise<void>;
  refreshSavedProperties: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudBookings, setCloudBookings] = useState<CloudBookingSummary[]>([]);
  const [savedProperties, setSavedProperties] = useState<CloudSavedProperty[]>([]);
  const [cloudError, setCloudError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudBookings([]);
        setSavedProperties([]);
        setCloudError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const ensureUserProfileDocs = useCallback(async (user: User): Promise<void> => {
    if (!user.emailVerified || !user.email) return;
    const uid = sanitizeDocId(user.uid);
    const userPath = `users/${uid}`;
    const privatePath = `users/${uid}/private/info`;

    const displayName =
      clampString(user.displayName || user.email.split('@')[0] || 'ProInspect Client', BLUEPRINT_LIMITS.displayNameMax) ||
      'ProInspect Client';
    const cleanEmail = clampString(user.email, BLUEPRINT_LIMITS.emailMax);
    if (!BLUEPRINT_PATTERNS.email.test(cleanEmail)) return;

    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (!userSnap.exists()) {
        await setDoc(doc(db, 'users', uid), {
          ownerUid: uid,
          displayName,
          role: 'CUSTOMER',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (userSnap.data()?.displayName !== displayName) {
        await updateDoc(doc(db, 'users', uid), {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    try {
      const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      const cleanPhone = sanitizePhone(user.phoneNumber || '');
      if (!privSnap.exists()) {
        await setDoc(doc(db, 'users', uid, 'private', 'info'), {
          ownerUid: uid,
          email: cleanEmail,
          phone: cleanPhone,
          preferredSuburb: '',
          updatedAt: serverTimestamp(),
        });
      } else if (privSnap.data()?.email !== cleanEmail) {
        await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }, []);

  const refreshSavedProperties = useCallback(async () => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;
    const uid = sanitizeDocId(user.uid);
    const propsPath = `users/${uid}/properties`;
    try {
      const q = query(
        collection(db, 'users', uid, 'properties'),
        where('ownerUid', '==', uid),
        limit(25)
      );
      const snap = await getDocs(q);
      const rows: CloudSavedProperty[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerUid: String(data.ownerUid || uid),
          addressLine1: String(data.addressLine1 || ''),
          suburb: String(data.suburb || ''),
          state: 'WA',
          postcode: String(data.postcode || '6000'),
          sector: (data.sector as SectorType) || 'RESIDENTIAL',
          bedrooms: Number(data.bedrooms ?? 0),
          bathrooms: Number(data.bathrooms ?? 0),
          parking: Number(data.parking ?? 0),
          propertyNotes: String(data.propertyNotes || ''),
        };
      });
      setSavedProperties(rows);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, propsPath);
    }
  }, []);

  const uid = firebaseUser?.uid || null;
  const emailVerified = Boolean(firebaseUser?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !firebaseUser) return;
    let active = true;

    void (async () => {
      try {
        await ensureUserProfileDocs(firebaseUser);
        if (active) {
          await refreshSavedProperties();
        }
      } catch (err) {
        if (active) {
          setCloudError(err instanceof Error ? err.message : 'Unable to sync Firebase profile.');
        }
      }
    })();

    const bookingsPath = 'bookings';
    const liveBookingsQuery = query(
      collection(db, bookingsPath),
      where('ownerUid', '==', sanitizeDocId(uid)),
      limit(50)
    );
    const unsubscribeBookings = onSnapshot(
      liveBookingsQuery,
      (snapshot) => {
        const records: CloudBookingSummary[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
            bookingReference: String(data.bookingReference || d.id),
            serviceCode: String(data.serviceCode || ''),
            serviceName: String(data.serviceName || ''),
            sector: (data.sector as SectorType) || 'RESIDENTIAL',
            propertyAddress: String(data.propertyAddress || ''),
            suburb: String(data.suburb || ''),
            postcode: String(data.postcode || '6000'),
            pathway: (data.pathway as CloudBookingSummary['pathway']) || 'GUEST',
            bookingStatus: String(data.bookingStatus || 'CONFIRMED'),
            paymentStatus: String(data.paymentStatus || 'UNPAID'),
            schedulingStatus: String(data.schedulingStatus || 'UNSCHEDULED'),
            scheduledStartUtc: data.scheduledStartUtc ? String(data.scheduledStartUtc) : null,
            scheduledEndUtc: data.scheduledEndUtc ? String(data.scheduledEndUtc) : null,
            totalCents: Number(data.totalCents ?? 0),
            currency: 'AUD',
          };
        });
        setCloudBookings(records);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, bookingsPath);
      }
    );

    return () => {
      active = false;
      unsubscribeBookings();
    };
  }, [authReady, uid, emailVerified, firebaseUser, ensureUserProfileDocs, refreshSavedProperties]);

  const syncCloudBooking = useCallback(async (booking: BookingSummary) => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;
    await ensureUserProfileDocs(user);

    const cleanUid = sanitizeDocId(user.uid);
    const docId = sanitizeDocId(booking.bookingReference || booking.id);
    const docPath = `bookings/${docId}`;

    const cleanRef = clampString(booking.bookingReference, BLUEPRINT_LIMITS.bookingRefMax).toUpperCase();
    const cleanServiceCode = clampString(booking.serviceCode, BLUEPRINT_LIMITS.serviceCodeMax).toUpperCase();
    const bookingRef = BLUEPRINT_PATTERNS.bookingReference.test(cleanRef) ? cleanRef : 'PI-WA-SYNCED';
    const serviceCode = BLUEPRINT_PATTERNS.serviceCode.test(cleanServiceCode) ? cleanServiceCode : 'PRO-RES-001';
    const serviceName = clampString(booking.serviceName, BLUEPRINT_LIMITS.serviceNameMax) || 'ProInspect Service';
    const propertyAddress =
      clampString(booking.propertyAddress, BLUEPRINT_LIMITS.propertyAddressMax) || 'Western Australia';
    const suburb = clampString(booking.suburb, BLUEPRINT_LIMITS.suburbMax) || 'Perth';
    const postcode = sanitizePostcode(booking.postcode);

    const allowedInitialStatus = ['DRAFT', 'AWAITING_PAYMENT', 'AWAITING_QUOTE', 'CONFIRMED', 'SCHEDULED'].includes(
      booking.bookingStatus
    )
      ? booking.bookingStatus
      : 'CONFIRMED';

    const startUtc = booking.scheduledStartUtc
      ? clampString(booking.scheduledStartUtc, BLUEPRINT_LIMITS.isoDateMax)
      : null;
    const endUtc = booking.scheduledEndUtc
      ? clampString(booking.scheduledEndUtc, BLUEPRINT_LIMITS.isoDateMax)
      : null;

    try {
      const targetRef = doc(db, 'bookings', docId);
      const existingSnap = await getDoc(targetRef);
      if (!existingSnap.exists()) {
        await setDoc(targetRef, {
          ownerUid: cleanUid,
          bookingReference: bookingRef,
          serviceCode,
          serviceName,
          sector: booking.sector,
          propertyAddress,
          suburb,
          postcode,
          pathway: booking.pathway,
          bookingStatus: allowedInitialStatus,
          paymentStatus: booking.paymentStatus,
          schedulingStatus: booking.schedulingStatus,
          scheduledStartUtc: startUtc,
          scheduledEndUtc: endUtc,
          totalCents: clampInt(booking.totalCents, 0, 100000000, 0),
          currency: 'AUD',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }, [ensureUserProfileDocs]);

  const updateCloudBookingScheduleOrCancel = useCallback(async (booking: BookingSummary) => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;

    const docId = sanitizeDocId(booking.bookingReference || booking.id);
    const docPath = `bookings/${docId}`;
    try {
      const targetRef = doc(db, 'bookings', docId);
      const existingSnap = await getDoc(targetRef);
      if (!existingSnap.exists()) {
        await syncCloudBooking(booking);
        return;
      }
      const currentStatus = String(existingSnap.data()?.bookingStatus || '');
      if (currentStatus === 'COMPLETED' || currentStatus === 'CANCELLED') {
        return;
      }

      if (booking.bookingStatus === 'CANCELLED') {
        await updateDoc(targetRef, {
          bookingStatus: 'CANCELLED',
          schedulingStatus: 'CANCELLED',
          updatedAt: serverTimestamp(),
        });
      } else if (
        ['CONFIRMED', 'SCHEDULED', 'RESCHEDULED'].includes(currentStatus) &&
        ['RESCHEDULED', 'SCHEDULED'].includes(booking.bookingStatus)
      ) {
        await updateDoc(targetRef, {
          bookingStatus: booking.bookingStatus,
          schedulingStatus: booking.schedulingStatus === 'RESCHEDULED' ? 'RESCHEDULED' : 'SCHEDULED',
          scheduledStartUtc: booking.scheduledStartUtc
            ? clampString(booking.scheduledStartUtc, BLUEPRINT_LIMITS.isoDateMax)
            : null,
          scheduledEndUtc: booking.scheduledEndUtc
            ? clampString(booking.scheduledEndUtc, BLUEPRINT_LIMITS.isoDateMax)
            : null,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  }, [syncCloudBooking]);

  const saveCloudProperty = useCallback(
    async (input: {
      id?: string;
      addressLine1: string;
      suburb: string;
      postcode: string;
      sector: SectorType;
      bedrooms?: number;
      bathrooms?: number;
      parking?: number;
      propertyNotes?: string;
    }) => {
      const user = auth.currentUser;
      if (!user || !user.emailVerified) return;
      await ensureUserProfileDocs(user);

      const cleanUid = sanitizeDocId(user.uid);
      const propId = sanitizeDocId(
        input.id || `${input.suburb}_${input.addressLine1}`.toLowerCase()
      );
      const propPath = `users/${cleanUid}/properties/${propId}`;

      const addressLine1 = clampString(input.addressLine1, BLUEPRINT_LIMITS.addressLine1Max);
      const suburb = clampString(input.suburb, BLUEPRINT_LIMITS.suburbMax);
      if (addressLine1.length < 5 || suburb.length < 2) return;

      const postcode = sanitizePostcode(input.postcode);
      const bedrooms = clampInt(input.bedrooms, 0, 50, 0);
      const bathrooms = clampInt(input.bathrooms, 0, 50, 0);
      const parking = clampInt(input.parking, 0, 100, 0);
      const propertyNotes = clampString(input.propertyNotes || '', BLUEPRINT_LIMITS.propertyNotesMax);

      try {
        const ref = doc(db, 'users', cleanUid, 'properties', propId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            ownerUid: cleanUid,
            addressLine1,
            suburb,
            state: 'WA',
            postcode,
            sector: input.sector,
            bedrooms,
            bathrooms,
            parking,
            propertyNotes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            addressLine1,
            suburb,
            postcode,
            sector: input.sector,
            bedrooms,
            bathrooms,
            parking,
            propertyNotes,
            updatedAt: serverTimestamp(),
          });
        }
        await refreshSavedProperties();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, propPath);
      }
    },
    [ensureUserProfileDocs, refreshSavedProperties]
  );

  const value = useMemo<FirebaseContextValue>(
    () => ({
      authReady,
      firebaseUser,
      cloudBookings,
      savedProperties,
      cloudError,
      syncCloudBooking,
      updateCloudBookingScheduleOrCancel,
      saveCloudProperty,
      refreshSavedProperties,
    }),
    [
      authReady,
      firebaseUser,
      cloudBookings,
      savedProperties,
      cloudError,
      syncCloudBooking,
      updateCloudBookingScheduleOrCancel,
      saveCloudProperty,
      refreshSavedProperties,
    ]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside a FirebaseProvider.');
  }
  return ctx;
}
