/**
 * Pure authorization helpers for customer/guest booking resources.
 * Routes derive the authenticated profile and booking first, then use these
 * predicates so cross-customer access rules stay consistent and testable.
 */
export type BookingAccessInput = {
  profileRole: string | null | undefined;
  profileCustomerId: string | null | undefined;
  bookingCustomerId: string | null | undefined;
  guestTokenValid: boolean;
};

export function isCustomerBookingOwner(
  profileRole: string | null | undefined,
  profileCustomerId: string | null | undefined,
  bookingCustomerId: string | null | undefined,
): boolean {
  return (
    profileRole === 'CUSTOMER' &&
    typeof profileCustomerId === 'string' &&
    profileCustomerId.length > 0 &&
    profileCustomerId === bookingCustomerId
  );
}

export function canAccessBookingAsCustomerOrGuest(
  input: BookingAccessInput,
): boolean {
  return (
    isCustomerBookingOwner(
      input.profileRole,
      input.profileCustomerId,
      input.bookingCustomerId,
    ) || input.guestTokenValid
  );
}
