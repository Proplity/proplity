// The 36 states and the Federal Capital Territory, for choosing where a property is.
export const FCT_LABEL = 'Abuja (FCT)';

export const NIGERIAN_STATES = [
  'Abia',
  FCT_LABEL,
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
] as const;

// The ways people write the capital territory (forms, imports, the admin's rules).
const FCT_NAMES = new Set([
  'fct',
  'abuja',
  'federal capital territory',
  'abuja (fct)',
  'fct (abuja)',
  'fct - abuja',
  'fct abuja',
]);

/** A state name in one comparable form, so every spelling of the FCT matches. */
export function normalizeState(state: string | null | undefined): string {
  const s = (state ?? '').trim().toLowerCase();
  return FCT_NAMES.has(s) ? 'fct' : s;
}
