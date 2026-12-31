/**
 * The collection outlet of a PIF order, for the order desk.
 *
 * A customer who chooses "Collect myself" names one of two outlets, and the
 * desk has to see which at a glance: in the incoming-order alert, in the
 * order list and at the top of the order itself. This is that one mark, so
 * all three places say it the same way.
 *
 * THE NAME IS TEXT, IN CAPITALS. The two outlets also differ in colour, but
 * the colour only helps the eye find it; the words carry the meaning, so it
 * reads the same in greyscale, in a screenshot and to a screen reader.
 *
 * IT RENDERS NOTHING WHEN THERE IS NO OUTLET. A home-delivery order has
 * none, and neither has an order placed before the choice existed. Those
 * rows look exactly as they always did.
 *
 * DISPLAY ONLY. It says where the customer will collect. It does not decide
 * who may accept, prepare or hand over the order.
 */

/**
 * The outlet name as the order desk shows it: "NAVAL PARK OUTLET" or
 * "DOLPHIN HILL OUTLET", or null when the order has no outlet.
 *
 * Takes undefined as well as null: an order payload from a server that
 * predates the outlet carries neither field, and that must read as "no
 * outlet" rather than print "UNDEFINED" on the order desk. The name comes
 * from the server; the code is only a fallback, should a name ever be
 * missing, so that an outlet is never shown as blank.
 */
export function outletLabel(
  outlet: string | null | undefined,
  name: string | null | undefined
): string | null {
  const shown = name?.trim() || outlet?.trim().replace(/_/g, ' ') || '';
  return shown === '' ? null : shown.toUpperCase();
}

const TONE: Readonly<Record<string, string>> = {
  NAVAL_PARK: 'bg-sky-700 text-white',
  DOLPHIN_HILL: 'bg-amber-400 text-slate-900',
};

/** An outlet this screen has no colour for still reads clearly. */
const FALLBACK_TONE = 'bg-slate-800 text-white';

export function PifOutletBadge({
  outlet,
  name,
  size = 'sm',
}: {
  /** 'NAVAL_PARK' | 'DOLPHIN_HILL', or null/undefined when the order has none. */
  outlet: string | null | undefined;
  /** The outlet's name as the server sent it, e.g. "Naval Park Outlet". */
  name: string | null | undefined;
  size?: 'sm' | 'lg';
}) {
  const label = outletLabel(outlet, name);
  if (label === null) return null;

  return (
    <span
      data-outlet={outlet ?? undefined}
      className={[
        'inline-flex items-center rounded-md font-extrabold uppercase tracking-wide',
        size === 'lg' ? 'px-3 py-1.5 text-base' : 'px-2 py-0.5 text-xs',
        TONE[outlet ?? ''] ?? FALLBACK_TONE,
      ].join(' ')}
    >
      {label}
    </span>
  );
}
