import { describe, expect, it } from "vitest";

import { readErrorMessage } from "./api";

describe("readErrorMessage", () => {
  it("reads DRF detail", () => {
    expect(
      readErrorMessage(403, {
        detail: "You do not have household access in this organization.",
      }),
    ).toBe("You do not have household access in this organization.");
  });

  it("reads Care's pydantic error list with the field name", () => {
    expect(
      readErrorMessage(400, {
        errors: [
          { loc: ["phone_number"], msg: "value is not a valid phone number" },
          { loc: ["gender"], msg: "Input should be 'male' or 'female'" },
        ],
      }),
    ).toBe(
      "phone_number: value is not a valid phone number; gender: Input should be 'male' or 'female'",
    );
  });

  it("reads DRF field and non-field errors", () => {
    expect(
      readErrorMessage(400, { address: ["This field is required."] }),
    ).toBe("address: This field is required.");
    expect(
      readErrorMessage(400, {
        non_field_errors: [
          "Supply latitude and longitude together, or clear both.",
        ],
      }),
    ).toBe("Supply latitude and longitude together, or clear both.");
  });

  it("falls back to the status", () => {
    expect(readErrorMessage(502, null)).toBe("Request failed with status 502");
  });
});
