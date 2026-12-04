// A listing's photos in display order (cover, exterior, then the rest), without repeats.
export function propertyPhotos(property: {
  imageUrl?: string | null;
  exteriorPhotoUrl?: string | null;
  photoUrls?: string[] | null;
}): string[] {
  return [
    ...new Set(
      [property.imageUrl, property.exteriorPhotoUrl, ...(property.photoUrls ?? [])].filter(
        (url): url is string => Boolean(url),
      ),
    ),
  ];
}
