import assert from "node:assert/strict";
import test from "node:test";
import { buildCases, eventsOf } from "./opsData.js";

test("does not treat a deceased admission date as a postmortem request date", () => {
  const cases = buildCases([{
    id: 1,
    deceased_id: "DEC-001",
    admission_number: "ADM-001",
    full_name: "Test Case",
    date_admitted: "2026-12-16",
    postmortem_requested: 1,
  }]);

  assert.equal(eventsOf(cases).filter((event) => event.t === "pm").length, 0);
});

test("uses a recorded postmortem request date for register-only requests", () => {
  const cases = buildCases([{
    id: 1,
    deceased_id: "DEC-001",
    admission_number: "ADM-001",
    full_name: "Test Case",
    date_admitted: "2026-12-10",
    postmortem_requested: 1,
    postmortem: { requested_at: "2026-12-15T10:30:00" },
  }]);

  assert.deepEqual(
    eventsOf(cases).filter((event) => event.t === "pm").map((event) => event.date),
    ["2026-12-15"]
  );
});
