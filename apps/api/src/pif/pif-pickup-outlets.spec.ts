import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CheckoutDto } from './dto/pif-order.dto';
import {
  PICKUP_OUTLET_CODES,
  PICKUP_OUTLET_NAME,
  decidePickupOutlet,
  isPickupOutletCode,
  pickupOutletFromNote,
  pickupOutletName,
  pickupOutletNote,
} from './pif-pickup-outlets';

/**
 * The collection outlet a "Collect myself" order carries.
 *
 * These are the rules that need no database: which values are outlets, what
 * a checkout is allowed to store, and that the note written on the placement
 * event reads back as the outlet that was chosen. The end-to-end proof that
 * a real checkout stores it and the order desk reads it is in
 * pif.integration.spec.ts, which needs a real PostgreSQL.
 */
describe('PIF pickup outlets', () => {
  it('knows exactly two outlets, with the names the customer is shown', () => {
    expect([...PICKUP_OUTLET_CODES]).toEqual(['NAVAL_PARK', 'DOLPHIN_HILL']);
    expect(PICKUP_OUTLET_NAME.NAVAL_PARK).toBe('Naval Park Outlet');
    expect(PICKUP_OUTLET_NAME.DOLPHIN_HILL).toBe('Dolphin Hill Outlet');
    expect(pickupOutletName('NAVAL_PARK')).toBe('Naval Park Outlet');
    expect(pickupOutletName(null)).toBeNull();
  });

  it('recognises only those two codes', () => {
    expect(isPickupOutletCode('NAVAL_PARK')).toBe(true);
    expect(isPickupOutletCode('DOLPHIN_HILL')).toBe(true);
    for (const value of ['naval_park', 'Naval Park Outlet', 'OTHER', '', null, undefined, 7]) {
      expect(isPickupOutletCode(value)).toBe(false);
    }
  });

  describe('what a checkout may store', () => {
    it('a PICKUP checkout stores the outlet it names', () => {
      expect(decidePickupOutlet('PICKUP', 'NAVAL_PARK')).toEqual({ ok: true, outlet: 'NAVAL_PARK' });
      expect(decidePickupOutlet('PICKUP', 'DOLPHIN_HILL')).toEqual({
        ok: true,
        outlet: 'DOLPHIN_HILL',
      });
    });

    it('a PICKUP checkout without a valid outlet is refused, never defaulted', () => {
      for (const value of [null, undefined, '', 'OTHER', 'naval_park']) {
        expect(decidePickupOutlet('PICKUP', value)).toEqual({ ok: false });
      }
    });

    it('a DELIVERY checkout stores no outlet, whatever was sent', () => {
      for (const value of [null, undefined, 'NAVAL_PARK', 'DOLPHIN_HILL', 'OTHER']) {
        expect(decidePickupOutlet('DELIVERY', value)).toEqual({ ok: true, outlet: null });
      }
    });
  });

  describe('the note on the placement event', () => {
    it('reads back as the outlet that was written', () => {
      for (const code of PICKUP_OUTLET_CODES) {
        expect(pickupOutletFromNote(pickupOutletNote(code))).toBe(code);
      }
    });

    it('names the outlet in words, for the order history', () => {
      expect(pickupOutletNote('NAVAL_PARK')).toBe(
        '[OUTLET:NAVAL_PARK] Customer collects from Naval Park Outlet'
      );
      expect(pickupOutletNote('DOLPHIN_HILL')).toBe(
        '[OUTLET:DOLPHIN_HILL] Customer collects from Dolphin Hill Outlet'
      );
    });

    it('reads as no outlet for an order that has none', () => {
      // A delivery order, and every order placed before the choice existed.
      expect(pickupOutletFromNote(null)).toBeNull();
      expect(pickupOutletFromNote(undefined)).toBeNull();
      expect(pickupOutletFromNote('')).toBeNull();
    });

    it('ignores anything that is not the marker at the start of the note', () => {
      expect(pickupOutletFromNote('[ACK] Incoming-order alert acknowledged')).toBeNull();
      expect(pickupOutletFromNote('Please call first [OUTLET:NAVAL_PARK]')).toBeNull();
      expect(pickupOutletFromNote('[OUTLET:SOMEWHERE_ELSE] x')).toBeNull();
      expect(pickupOutletFromNote('[OUTLET:] x')).toBeNull();
    });
  });

  describe('the checkout request', () => {
    const base = {
      lines: [{ productId: '018f4a8e-7c1b-7000-8000-000000000001', qty: 1 }],
      fulfillmentMode: 'PICKUP',
    };

    async function problems(body: Record<string, unknown>): Promise<string[]> {
      const errors = await validate(plainToInstance(CheckoutDto, body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      return errors.map((error) => error.property);
    }

    it('accepts each outlet', async () => {
      expect(await problems({ ...base, pickupOutlet: 'NAVAL_PARK' })).toEqual([]);
      expect(await problems({ ...base, pickupOutlet: 'DOLPHIN_HILL' })).toEqual([]);
    });

    it('accepts a request with no outlet, as every delivery checkout is', async () => {
      expect(await problems({ ...base, fulfillmentMode: 'DELIVERY' })).toEqual([]);
      expect(await problems({ ...base, fulfillmentMode: 'DELIVERY', pickupOutlet: null })).toEqual(
        []
      );
    });

    it('refuses a value that is not one of the two outlets', async () => {
      expect(await problems({ ...base, pickupOutlet: 'OTHER' })).toEqual(['pickupOutlet']);
      expect(await problems({ ...base, pickupOutlet: 'Naval Park Outlet' })).toEqual([
        'pickupOutlet',
      ]);
    });
  });
});
