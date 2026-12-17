import { describe, it, expect } from "vitest";
import { makeStore, saveAttendance, deleteStudent, selectReport, summarise } from "./store.js";

const rec = { date: "2026-12-01", subject: "React", semester: "5", section: "A", studentId: "S001", status: "A" };

describe("attendance", () => {
  it("updates instead of duplicating", async () => {
    const store = makeStore();
    await store.dispatch(saveAttendance([rec]));
    await store.dispatch(saveAttendance([{ ...rec, status: "P" }]));
    const saved = Object.values(store.getState().attendance.records);
    expect(saved).toHaveLength(1);
    expect(saved[0].status).toBe("P");
    expect(selectReport(store.getState()).student[0].percent).toBe(100);
  });

  it("calculates percentage", () => {
    const rows = summarise([rec, { ...rec, status: "PL" }], (r) => r.studentId);
    expect(rows[0].percent).toBe(50);
  });

  it("removes records with the student", async () => {
    const store = makeStore();
    await store.dispatch(saveAttendance([rec]));
    store.dispatch(deleteStudent("S001"));
    expect(store.getState().attendance.records).toEqual({});
  });
});
