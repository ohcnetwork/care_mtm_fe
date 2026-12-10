import { useCallback, useState } from "react";

import { type LocationFailure, type Point, readLocation } from "@/lib/geo";

/** Reads the device location on demand and remembers why it failed. */
export function useLocationReader() {
  const [isReading, setIsReading] = useState(false);
  const [failure, setFailure] = useState<LocationFailure | null>(null);

  const read = useCallback(async (): Promise<Point | null> => {
    setIsReading(true);
    setFailure(null);
    try {
      return await readLocation();
    } catch (reason) {
      setFailure(
        typeof reason === "string"
          ? (reason as LocationFailure)
          : "unavailable",
      );
      return null;
    } finally {
      setIsReading(false);
    }
  }, []);

  return { read, isReading, failure };
}
