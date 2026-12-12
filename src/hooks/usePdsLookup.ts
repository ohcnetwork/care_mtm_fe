import { useEffect, useRef, useState } from "react";

import { toIndianMobile } from "@/lib/person";
import type { PdsHouseholdPreview, PdsMemberDetails } from "@/types";
import { API } from "@/utils/api";

export type PdsLookupMethod = "aadhaar" | "ration-card";

const MIN_BIRTH_DATE = "1900-01-01";
const indianDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function validBirthDate(value: string | undefined, today: string) {
  return !!value && value >= MIN_BIRTH_DATE && value <= today;
}

export function usePdsLookup(areaId: string, householdId?: string) {
  const controller = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<PdsHouseholdPreview | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [isPending, setIsPending] = useState(false);
  const [details, setDetails] = useState<Record<number, PdsMemberDetails>>({});
  const [phone, setPhone] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const today = indianDateFormat.format(new Date());
  const missingPhone = !!preview?.members.every(
    (member) => !member.phone_number,
  );
  const mobile = missingPhone ? toIndianMobile(phone) : null;

  useEffect(() => () => controller.current?.abort(), []);

  const find = async (method: PdsLookupMethod, identifier: string) => {
    if (controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setIsPending(true);
    setError(null);
    try {
      // Keep the identifier and preview outside the shared query cache.
      const fetchPreview =
        method === "ration-card"
          ? API.lookupRationCardHousehold
          : API.lookupAadhaarHousehold;
      const result = await fetchPreview(
        areaId,
        identifier,
        householdId,
        request.signal,
      );
      if (!request.signal.aborted) setPreview(result);
    } catch (failure) {
      if (!request.signal.aborted) setError(failure);
    } finally {
      controller.current = null;
      if (!request.signal.aborted) setIsPending(false);
    }
  };

  const clear = () => {
    setPreview(null);
    setError(null);
    setDetails({});
    setPhone("");
    setShowErrors(false);
  };

  const updateMember = (index: number, update: PdsMemberDetails) =>
    setDetails((current) => ({
      ...current,
      [index]: { ...current[index], ...update },
    }));

  const missingGender = (index: number) =>
    !preview?.members[index]?.gender && !details[index]?.gender;
  const invalidBirthDate = (index: number) =>
    !preview?.members[index]?.date_of_birth &&
    !validBirthDate(details[index]?.date_of_birth, today);

  const buildConfirmation = () => {
    if (!preview) return null;
    setShowErrors(true);
    if (
      (missingPhone && !mobile) ||
      preview.members.some(
        (_, index) => missingGender(index) || invalidBirthDate(index),
      )
    ) {
      return null;
    }
    const memberDetails = Object.entries(details).map(([index, values]) => ({
      index: Number(index),
      ...values,
    }));
    return {
      token: preview.token,
      ...(mobile ? { phone_number: mobile } : {}),
      ...(memberDetails.length ? { member_details: memberDetails } : {}),
    };
  };

  return {
    preview,
    error,
    isPending,
    find,
    clear,
    buildConfirmation,
    details,
    updateMember,
    showErrors,
    missingGender,
    invalidBirthDate,
    missingPhone,
    invalidPhone: missingPhone && !mobile,
    phone,
    setPhone,
    minBirthDate: MIN_BIRTH_DATE,
    maxBirthDate: today,
  };
}
