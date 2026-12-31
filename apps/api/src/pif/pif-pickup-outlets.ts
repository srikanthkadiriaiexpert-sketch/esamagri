/**
 * THE TWO PIF COLLECTION OUTLETS, and how a customer's choice is kept.
 *
 * A customer who chooses "Collect myself" at checkout must say WHERE: Naval
 * Park or Dolphin Hill. That choice is display information for the order
 * desk and nothing more. It does not route the order, it does not restrict
 * who may accept or prepare it, and it changes no step of the existing
 * workflow. Home delivery is untouched: a delivery order never carries one.
 *
 * WHERE IT IS STORED, and why there. The choice is written into the `notes`
 * of the order's own PLACEMENT event, behind the marker below. That event is
 * written in the same transaction as the order, is append-only (the
 * application holds no UPDATE or DELETE on pif.order_events, and a trigger
 * refuses both), and exists exactly once per order. So the outlet is saved
 * against the order permanently, with no new table, no new column and no
 * migration. It is the same technique the incoming-order acknowledgement
 * already uses (ORDER_ACK_MARKER in pif-orders.repository.ts).
 *
 * An order placed before this existed, and every delivery order, has no
 * marker and reads as "no outlet". Nothing about those orders changes.
 *
 * PIF ONLY. Nothing here touches a RIK table or RIK's own pickup locations.
 */

export const PICKUP_OUTLET_CODES = ['NAVAL_PARK', 'DOLPHIN_HILL'] as const;

export type PickupOutletCode = (typeof PICKUP_OUTLET_CODES)[number];

/** The name a person reads. The code is what is stored and sent. */
export const PICKUP_OUTLET_NAME: Readonly<Record<PickupOutletCode, string>> = {
  NAVAL_PARK: 'Naval Park Outlet',
  DOLPHIN_HILL: 'Dolphin Hill Outlet',
};

export function isPickupOutletCode(value: unknown): value is PickupOutletCode {
  return typeof value === 'string' && (PICKUP_OUTLET_CODES as readonly string[]).includes(value);
}

export function pickupOutletName(code: PickupOutletCode | null): string | null {
  return code === null ? null : PICKUP_OUTLET_NAME[code];
}

/**
 * The prefix that marks a placement note as carrying the outlet. Written by
 * pickupOutletNote() and read by pickupOutletFromNote(); nothing else should
 * construct or parse it.
 */
export const PICKUP_OUTLET_MARKER = '[OUTLET:';

const PICKUP_OUTLET_NOTE = /^\[OUTLET:([A-Z_]+)\]/;

/** What is written on the PLACEMENT event of a "Collect myself" order. */
export function pickupOutletNote(code: PickupOutletCode): string {
  return `${PICKUP_OUTLET_MARKER}${code}] Customer collects from ${PICKUP_OUTLET_NAME[code]}`;
}

/**
 * The outlet a placement note carries, or null.
 *
 * Null for no note, for a note without the marker, and for a marker naming a
 * code this application does not know: an unrecognised outlet is shown as no
 * outlet rather than as a name nobody can vouch for.
 */
export function pickupOutletFromNote(notes: string | null | undefined): PickupOutletCode | null {
  if (notes === null || notes === undefined) return null;
  const match = PICKUP_OUTLET_NOTE.exec(notes);
  if (match === null) return null;
  const code = match[1];
  return isPickupOutletCode(code) ? code : null;
}

export type PickupOutletDecision =
  | { ok: true; outlet: PickupOutletCode | null }
  | { ok: false };

/**
 * What a checkout stores, decided in one place.
 *
 * PICKUP must name one of the two outlets, and a missing or unknown value is
 * refused rather than defaulted: the server never chooses an outlet for a
 * customer. DELIVERY stores none, whatever was sent, so the existing home
 * delivery checkout behaves exactly as it did.
 */
export function decidePickupOutlet(
  fulfillmentMode: 'PICKUP' | 'DELIVERY',
  requested: string | null | undefined
): PickupOutletDecision {
  if (fulfillmentMode === 'DELIVERY') return { ok: true, outlet: null };
  return isPickupOutletCode(requested) ? { ok: true, outlet: requested } : { ok: false };
}
