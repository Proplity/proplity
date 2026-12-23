import type { Property } from '@/lib/api/types';
import { rentPeriod } from '@/lib/paymentFrequency';

export const FEATURED_GRADIENTS = [
  'bg-linear-to-br from-blue-400 to-blue-600',
  'bg-linear-to-br from-green-400 to-green-600',
  'bg-linear-to-br from-purple-400 to-purple-600',
  'bg-linear-to-br from-orange-400 to-orange-600',
  'bg-linear-to-br from-pink-400 to-pink-600',
  'bg-linear-to-br from-teal-400 to-teal-600',
];

// Cards and the preview use the cheapest unit when a property has multiple units.
export function featuredFields(property: Property) {
  const cheapestUnit = [...property.units].sort((a, b) => a.rentAmount - b.rentAmount)[0];
  const period = rentPeriod(cheapestUnit?.listedPaymentFrequency);
  return {
    price: cheapestUnit
      ? `₦${cheapestUnit.rentAmount.toLocaleString()}${period}`
      : 'Price on request',
    bedrooms: cheapestUnit?.bedrooms ?? 0,
    bathrooms: cheapestUnit?.bathrooms ?? 0,
    sqft: cheapestUnit?.sqft ? `${cheapestUnit.sqft.toLocaleString()} sq ft` : null,
    amenities: (cheapestUnit?.amenities ?? []).filter((a) => !a.startsWith('visibility:')),
    verified: property.moderationStatus === 'APPROVED',
  };
}
