import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchStudents, saveStudent, deleteStudent, saveAttendance, setFilter, selectReport, recordKey } from "./store/store.js";

const blank = { id: "", name: "", department: "", semester: "", section: "", email: "" };
const unique = (list, key) => [...new Set(list.map((s) => s[key]))];

function Select({ label, value, options, onChange }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}

function Students() {
  const dispatch = useDispatch();
  const { list } = useSelector((s) => s.students);
  const f = useSelector((s) => s.filters);
  const [form, setForm] = useState(blank);
  const [oldId, setOldId] = useState(null);
  const [error, setError] = useState("");
  const set = (key) => (value) => dispatch(setFilter({ [key]: value }));
  const text = f.search.toLowerCase();
  const shown = list.filter(
    (s) => `${s.id} ${s.name}`.toLowerCase().includes(text) &&
      ["department", "semester", "section"].every((k) => !f[k] || s[k] === f[k])
  );

  function submit(e) {
    e.preventDefault();
    if (list.some((s) => s.id === form.id && s.id !== oldId)) return setError("Student ID already exists");
    dispatch(saveStudent({ student: form, oldId }));
    setForm(blank); setOldId(null); setError("");
  }

  return (
    <section>
      <h2>Students</h2>
      <form onSubmit={submit}>
        {Object.keys(blank).map((k) => (
          <input key={k} aria-label={k} placeholder={k} type={k === "email" ? "email" : "text"} required
            value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
        ))}
        <button>{oldId ? "Update student" : "Add student"}</button>
      </form>
      {error && <p className="error">{error}</p>}
      <input aria-label="Search" placeholder="Search by ID or name" value={f.search} onChange={(e) => set("search")(e.target.value)} />
      {["department", "semester", "section"].map((k) => <Select key={k} label={`All ${k}`} value={f[k]} options={unique(list, k)} onChange={set(k)} />)}
      {shown.map((s) => (
        <p key={s.id}>
          {s.id}, {s.name}, {s.department}, Sem {s.semester}, Sec {s.section}, {s.email}{" "}
          <button onClick={() => { setForm(s); setOldId(s.id); }}>Edit</button>
          <button onClick={() => window.confirm("Delete student and attendance?") && dispatch(deleteStudent(s.id))}>Delete</button>
        </p>
      ))}
    </section>
  );
}

function Mark() {
  const dispatch = useDispatch();
  const { list } = useSelector((s) => s.students);
  const { records, status, error } = useSelector((s) => s.attendance);
  const subjects = useSelector((s) => s.subjects);
  const [cls, setCls] = useState({ date: new Date().toLocaleDateString("en-CA"), subject: "", semester: "", section: "" });
  const [marks, setMarks] = useState({});
  const set = (key) => (value) => { setCls({ ...cls, [key]: value }); setMarks({}); };
  const ready = Object.values(cls).every(Boolean);
  const group = ready ? list.filter((s) => s.semester === cls.semester && s.section === cls.section) : [];
  const current = (id) => marks[id] ?? records[recordKey({ ...cls, studentId: id })]?.status ?? "";
  const chosen = group.filter((s) => current(s.id)).map((s) => ({ ...cls, studentId: s.id, status: current(s.id) }));
  const count = (code) => chosen.filter((r) => r.status === code).length;

  return (
    <section>
      <h2>Mark attendance</h2>
      <input type="date" aria-label="Date" value={cls.date} onChange={(e) => set("date")(e.target.value)} />
      <Select label="Subject" value={cls.subject} options={subjects} onChange={set("subject")} />
      <Select label="Semester" value={cls.semester} options={unique(list, "semester")} onChange={set("semester")} />
      <Select label="Section" value={cls.section} options={unique(list, "section")} onChange={set("section")} />
      {!ready && <p>Select date, subject, semester and section.</p>}
      {group.map((s) => (
        <p key={s.id}>{s.id}, {s.name} <Select label="Mark" value={current(s.id)} options={["P", "A", "PL", "E"]} onChange={(v) => setMarks({ ...marks, [s.id]: v })} /></p>
      ))}
      <p>Total: {group.length} | Present: {count("P")} | Absent: {count("A")} | Placement: {count("PL")} | Official: {count("E")}</p>
      <button disabled={!ready || status === "loading"} onClick={() => dispatch(saveAttendance(chosen))}>
        {status === "loading" ? "Saving..." : "Save / update"}
      </button>
      {status === "succeeded" && <p>Attendance saved.</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

function Reports() {
  const dispatch = useDispatch();
  const { list } = useSelector((s) => s.students);
  const subjects = useSelector((s) => s.subjects);
  const f = useSelector((s) => s.filters);
  const report = useSelector(selectReport);
  const set = (key) => (value) => dispatch(setFilter({ [key]: value }));
  const name = (id) => list.find((s) => s.id === id)?.name ?? id;

  const table = (title, rows, label = (k) => k) => (
    <div className="scroll">
      <h3>{title}</h3>
      <table>
        <thead><tr>{["Name", "Total", "P", "A", "PL", "E", "%"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.percent < f.threshold ? "low" : ""}>
              <td>{label(r.key)}{r.percent < f.threshold && " (low)"}</td>
              <td>{r.total}</td><td>{r.P}</td><td>{r.A}</td><td>{r.PL}</td><td>{r.E}</td><td>{r.percent}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <section>
      <h2>Reports</h2>
      <Select label="All students" value={f.student} options={list.map((s) => s.id)} onChange={set("student")} />
      <Select label="All subjects" value={f.subject} options={subjects} onChange={set("subject")} />
      <Select label="All semester" value={f.semester} options={unique(list, "semester")} onChange={set("semester")} />
      <label>From <input type="date" value={f.from} onChange={(e) => set("from")(e.target.value)} /></label>
      <label>To <input type="date" value={f.to} onChange={(e) => set("to")(e.target.value)} /></label>
      <label>Threshold % <input type="number" min="0" max="100" value={f.threshold} onChange={(e) => set("threshold")(Number(e.target.value))} /></label>
      <select aria-label="Report type" value={f.period} onChange={(e) => set("period")(e.target.value)}>
        <option value="day">Daily</option><option value="month">Monthly</option>
      </select>
      {table("By student", report.student, name)}
      {table("By subject", report.subject)}
      {table(f.period === "day" ? "By date" : "By month", report.period)}
    </section>
  );
}

export default function App() {
  const dispatch = useDispatch();
  const { loaded, status, error } = useSelector((s) => s.students);
  useEffect(() => { if (!loaded) dispatch(fetchStudents()); }, [loaded, dispatch]);

  return (
    <main>
      <h1>Student Attendance Management</h1>
      {status === "loading" && <p>Loading students...</p>}
      {error && <p className="error">{error} <button onClick={() => dispatch(fetchStudents())}>Retry</button></p>}
      {loaded && <><Students /><Mark /><Reports /></>}
    </main>
  );
}
