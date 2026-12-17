import { configureStore, createSlice, createAsyncThunk, createSelector } from "@reduxjs/toolkit";

export const fetchStudents = createAsyncThunk("students/fetch", async () => {
  const res = await fetch("/students.json");
  if (!res.ok) throw new Error("Could not load students");
  return res.json();
});

// Simulated API save
export const saveAttendance = createAsyncThunk("attendance/save", async (records) => {
  await new Promise((r) => setTimeout(r, 500));
  if (!records.length) throw new Error("Mark at least one student");
  return records;
});

const students = createSlice({
  name: "students",
  initialState: { list: [], loaded: false, status: "idle", error: null },
  reducers: {
    saveStudent: (state, { payload: { student, oldId } }) => {
      const i = state.list.findIndex((s) => s.id === oldId);
      if (state.list.some((s, j) => s.id === student.id && j !== i)) return;
      if (i >= 0) state.list[i] = student;
      else state.list.push(student);
    },
    deleteStudent: (state, { payload }) => { state.list = state.list.filter((s) => s.id !== payload); },
  },
  extraReducers: (b) => {
    b.addCase(fetchStudents.pending, (s) => { s.status = "loading"; s.error = null; })
      .addCase(fetchStudents.fulfilled, (s, a) => { s.status = "succeeded"; s.list = a.payload; s.loaded = true; })
      .addCase(fetchStudents.rejected, (s, a) => { s.status = "failed"; s.error = a.error.message; });
  },
});

// One key per student, subject and date, so duplicates are impossible
export const recordKey = (r) => `${r.date}|${r.subject}|${r.studentId}`;

const attendance = createSlice({
  name: "attendance",
  initialState: { records: {}, status: "idle", error: null },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(saveAttendance.pending, (s) => { s.status = "loading"; s.error = null; })
      .addCase(saveAttendance.fulfilled, (s, a) => {
        s.status = "succeeded";
        a.payload.forEach((r) => { s.records[recordKey(r)] = r; });
      })
      .addCase(saveAttendance.rejected, (s, a) => { s.status = "failed"; s.error = a.error.message; })
      .addCase(students.actions.deleteStudent, (s, a) => {
        Object.keys(s.records).forEach((k) => { if (s.records[k].studentId === a.payload) delete s.records[k]; });
      })
      .addCase(students.actions.saveStudent, (s, { payload: { student, oldId } }) => {
        if (!oldId || oldId === student.id) return;
        Object.values(s.records).filter((r) => r.studentId === oldId).forEach((r) => {
          delete s.records[recordKey(r)];
          const moved = { ...r, studentId: student.id };
          s.records[recordKey(moved)] = moved;
        });
      });
  },
});

const filters = createSlice({
  name: "filters",
  initialState: { search: "", department: "", semester: "", section: "", student: "", subject: "", from: "", to: "", period: "day", threshold: 45 },
  reducers: { setFilter: (s, { payload }) => ({ ...s, ...payload }) },
});

const subjects = createSlice({ name: "subjects", initialState: ["React", "Python", "DBMS"], reducers: {} });

export const { saveStudent, deleteStudent } = students.actions;
export const { setFilter } = filters.actions;

const logger = (store) => (next) => (action) => {
  const result = next(action);
  if (import.meta.env.MODE !== "test") console.log("[action]", action.type, store.getState());
  return result;
};

const persist = (store) => (next) => (action) => {
  const result = next(action);
  const { students, attendance, filters } = store.getState();
  try {
    localStorage.setItem("attendance-app", JSON.stringify({
      students: { ...students, status: "idle", error: null },
      attendance: { ...attendance, status: "idle", error: null },
      filters,
    }));
  } catch { /* storage unavailable */ }
  return result;
};

export function loadState() {
  try {
    return JSON.parse(localStorage.getItem("attendance-app")) ?? undefined;
  } catch {
    return undefined;
  }
}

export const makeStore = (preloadedState) =>
  configureStore({
    reducer: { students: students.reducer, attendance: attendance.reducer, filters: filters.reducer, subjects: subjects.reducer },
    preloadedState,
    middleware: (d) => d().concat(logger, persist),
  });

// P, PL and E count as attended
export function summarise(records, keyOf) {
  const out = {};
  records.forEach((r) => {
    const key = keyOf(r);
    const row = (out[key] ??= { key, total: 0, P: 0, A: 0, PL: 0, E: 0 });
    row[r.status]++;
    row.total++;
  });
  return Object.values(out).map((r) => ({ ...r, percent: Math.round(((r.total - r.A) / r.total) * 100) }));
}

export const selectReport = createSelector(
  [(s) => s.attendance.records, (s) => s.filters],
  (records, f) => {
    const list = Object.values(records).filter(
      (r) =>
        (!f.student || r.studentId === f.student) && (!f.subject || r.subject === f.subject) &&
        (!f.semester || r.semester === f.semester) &&
        (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to)
    );
    return {
      student: summarise(list, (r) => r.studentId),
      subject: summarise(list, (r) => r.subject),
      period: summarise(list, (r) => (f.period === "month" ? r.date.slice(0, 7) : r.date)),
    };
  }
);
