export interface Point {
  latitude: string;
  longitude: string;
}

export type LocationFailure =
  "unsupported" | "denied" | "unavailable" | "timeout";

/** Six decimal places is about 11 cm, well inside what a phone can measure. */
export function toPoint(latitude: number, longitude: number): Point {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    throw new RangeError("Coordinates are out of range");
  }
  return { latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) };
}

/** "11.748200, 79.771600" from the API's long decimal strings. */
export function formatPoint(
  latitude: string | null,
  longitude: string | null,
): string | null {
  if (latitude === null || longitude === null) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function mapsLink(latitude: string, longitude: string): string {
  return `https://www.google.com/maps?q=${Number(latitude)},${Number(longitude)}`;
}

export function failureFromCode(code: number): LocationFailure {
  if (code === 1) return "denied";
  if (code === 3) return "timeout";
  return "unavailable";
}

/** Reads the device location once. Rejects with a LocationFailure. */
export function readLocation(): Promise<Point> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject("unsupported" satisfies LocationFailure);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        try {
          resolve(toPoint(position.coords.latitude, position.coords.longitude));
        } catch {
          reject("unavailable" satisfies LocationFailure);
        }
      },
      (error) => reject(failureFromCode(error.code)),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}
