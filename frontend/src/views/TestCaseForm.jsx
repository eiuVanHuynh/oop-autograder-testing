// Trang Tạo / Sửa / Nhân bản Test Case – một giao diện duy nhất cho cả ba việc:
//   /testcases/new            tạo mới
//   /testcases/:id/edit       sửa (thay modal "Edit" cũ trong TestCases.jsx)
//   /testcases/new?from=:id   nhân bản: mang steps của case nguồn sang case mới
//   /testcases/:id            XEM (chỉ đọc, mọi vai trò): đúng bố cục 3 phần như form, bỏ nút sửa
// Create / Edit / Clone Test Case – one page for all three.
//
// Thiết kế lại để dễ dùng:
//  - Một trang, 3 phần đánh số theo đúng thứ tự làm: 1 Thông tin -> 2 Các bước -> 3 Dữ liệu.
//  - Cột phải cố định: danh sách "đã đủ chưa" + nút Lưu. Không còn ô Status để đoán:
//      "Save as draft"        = lưu nháp, chỉ cần phần 1.
//      "Save & mark ready"    = lưu và cho phép chạy, chỉ bấm được khi mọi mục đều xanh.
//  - Mỗi bước (step) có 4 nút chọn việc cần làm bằng chữ thường, kèm một câu mô tả tự sinh
//    ("Type data "username" into the input with placeholder “Email”").
//  - Phần Dữ liệu tự liệt kê field mà các bước đang cần, không phải tự nhớ.
//
// Hợp đồng với backend KHÔNG đổi: vẫn POST /catalog/cases (draft) -> PUT steps -> PUT data
// -> PUT /catalog/cases/:id đặt 'ready' (thứ tự bắt buộc, xem handleSave ở TestCases.jsx cũ).
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, Circle, Copy, Pencil, Plus, Trash2, X,
} from "lucide-react";
import toast from "react-hot-toast";
import { CASE_TYPES, CASE_PRIORITIES } from "../models/options";
import {
  LOCATOR_KINDS, isLocatorAction, splitTarget, joinTarget,
  requiredDataFields, stepProblems,
} from "../models/testSteps";
import {
  listSuites, listSpecs, listCases, getCase, createCase, updateCase, saveSteps, saveCaseData,
} from "../services/catalogService";
import { getErrorMessage } from "../services/authService";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";
import { useAuth } from "../controllers/AuthContext";
import { canManageCases } from "../models/permissions";
import { listTemplates } from "../services/templateService";

const inputCls =
  "w-full h-10 px-3 bg-white border border-gray-300 rounded-lg text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-gray-50 disabled:text-gray-500";
const areaCls = inputCls.replace("h-10 ", "py-2 ");
const CODE_MAX = 30; // test_cases.tc_code VARCHAR(30)

// Nhãn thân thiện cho 5 action mà bộ chạy test thật sự hiểu (models/testSteps.js).
const ACTIONS = [
  { value: "NAVIGATE", label: "Go to page", hint: "Open a path, e.g. /login" },
  { value: "FILL", label: "Type text", hint: "Type a value into an input" },
  { value: "CLICK", label: "Click", hint: "Click a button or link" },
  { value: "VERIFY", label: "Check", hint: "Check an element is visible, or check the current URL" },
  { value: "WAIT", label: "Wait", hint: "Pause for some milliseconds, e.g. 6000" },
  { value: "UPLOAD", label: "Upload file", hint: "Pick a file or folder from the fixtures folder into a file input" },
  { value: "DOWNLOAD", label: "Click to download", hint: "Click and check that a non-empty file is downloaded" },
];

const LOCATOR_LABEL = { placeholder: "Placeholder", text: "Visible text", role: "ARIA role", css: "CSS selector" };
const LOCATOR_HELP = {
  placeholder: "The hint text inside the input, e.g. Email",
  text: "Text shown on screen, e.g. Sign In",
  role: "ARIA role, e.g. button",
  css: "CSS selector, e.g. #submit",
};

let uid = 0;
const newStep = (patch = {}) => ({ key: ++uid, action: "", target: "", expected: "", field: "", ...patch });

// Mẫu bước dựng sẵn: chỉ là khung, người dùng điền locator cho đúng giao diện của mình.
const LOGIN_TEMPLATE = () => [
  newStep({ action: "NAVIGATE", target: "/login" }),
  newStep({ action: "FILL", target: "placeholder=", field: "username" }),
  newStep({ action: "FILL", target: "placeholder=", field: "password" }),
  newStep({ action: "CLICK", target: "text=" }),
  newStep({ action: "VERIFY", target: "" }),
];

const EMPTY = {
  suiteId: "", specId: "", code: "", title: "", type: "functional", priority: "medium",
  preconditions: "", expectedResult: "",
};

// Câu mô tả bước bằng lời, sinh từ chính dữ liệu form.
function locatorText(target) {
  const { kind, value } = splitTarget(target);
  const v = value.trim() || "…";
  if (kind === "placeholder") return `the input with placeholder “${v}”`;
  if (kind === "text") return `the element showing “${v}”`;
  if (kind === "role") return `the ${v} (ARIA role)`;
  return `the element ${v}`;
}
function describeStep(s) {
  const a = s.action;
  if (a === "NAVIGATE") return `Open ${s.target.trim() || "…"}`;
  if (a === "FILL") return `Type data “${s.field?.trim() || "?"}” into ${locatorText(s.target)}`;
  if (a === "CLICK") return `Click ${locatorText(s.target)}`;
  if (a === "VERIFY") {
    return splitTarget(s.target).value.trim()
      ? `Check that ${locatorText(s.target)} is visible`
      : "Check that the page URL equals data “expected_url”";
  }
  if (a === "UPLOAD") return `Upload the file in data “${s.field?.trim() || "?"}” into ${locatorText(s.target)}`;
  if (a === "DOWNLOAD") return `Click ${locatorText(s.target)} and check a file is downloaded`;
  if (a === "WAIT") return `Wait ${s.target.trim() || "…"} ms`;
  return "";
}

// Lỗi/cảnh báo của MỘT bước, bằng tiếng Anh cho khớp giao diện. Cùng luật với stepProblems()
// trong models/testSteps.js (nguồn chuẩn, dùng để đếm lỗi); sửa luật ở đó thì sửa cả ở đây.
function explain(s) {
  const out = [];
  const val = isLocatorAction(s.action) ? splitTarget(s.target).value.trim() : s.target.trim();
  if (s.action === "NAVIGATE" && !val) out.push({ level: "error", text: "Enter a path, e.g. /login." });
  if (s.action === "WAIT" && !(Number(val) >= 1 && Number(val) <= 60000))
    out.push({ level: "error", text: "Enter milliseconds from 1 to 60000, e.g. 6000." });
  if ((s.action === "FILL" || s.action === "CLICK" || s.action === "UPLOAD" || s.action === "DOWNLOAD") && !val)
    out.push({ level: "error", text: "Tell the runner which element to use." });
  if ((s.action === "FILL" || s.action === "UPLOAD") && !s.field?.trim())
    out.push({ level: "warn", text: "No data field set — the runner will guess “username” or “password”." });
  return out;
}

function Section({ n, title, hint, done, children }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white">
      <header className="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            done ? "bg-green-100 text-green-700" : "bg-brand-100 text-brand-700"
          }`}
        >
          {done ? <CheckCircle2 size={14} /> : n}
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-base font-semibold text-gray-900">{title}</h2>
          {hint && <p className="m-0 mt-0.5 text-xs text-gray-500">{hint}</p>}
        </div>
      </header>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function Field({ label, required, hint, error, children, className = "" }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-sm font-medium text-gray-800">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>
      )}
    </div>
  );
}

// Edit / New / Duplicate dùng chung một component và React Router không remount khi đổi
// giữa các route này (vd nút Back) -> state cũ bị giữ lại. Đặt key theo id/from để mỗi
// chế độ luôn bắt đầu từ form sạch.
// mode="view" (route /testcases/:id) = cùng giao diện nhưng chỉ đọc.
export default function TestCaseForm({ mode }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  return (
    <TestCaseFormInner
      key={`${mode ?? ""}|${id ?? ""}|${params.get("from") ?? ""}`}
      viewing={mode === "view"}
    />
  );
}

function TestCaseFormInner({ viewing }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = canManageCases(user?.role);
  const { id } = useParams();                       // có id = đang SỬA
  const [params] = useSearchParams();
  const from = params.get("from");                  // có from = đang NHÂN BẢN
  const editing = !!id;
  const srcId = id ?? from;

  const [form, setForm] = useState(EMPTY);
  const [steps, setSteps] = useState(() => [newStep()]);
  const [testData, setTestData] = useState([]); // [{ field, value, isValid }]
  const [suites, setSuites] = useState([]);
  const [specs, setSpecs] = useState([]);
  const [existing, setExisting] = useState([]); // mã đã dùng, để báo trùng ngay khi gõ
  const [touched, setTouched] = useState(false); // chỉ hiện lỗi đỏ sau lần bấm Lưu đầu tiên
  const [saving, setSaving] = useState(false);
  const [loadingCase, setLoadingCase] = useState(!!srcId);
  const [status, setStatus] = useState("draft");    // trạng thái hiện tại của case đang sửa
  // GET /catalog/cases/:id không trả suite_id (cột đó ở test_specs) nên không dựng lại được
  // 2 ô Suite/Spec; mà tc_code lẫn spec_id đều bất biến sau khi tạo (updateCaseSchema bỏ cả
  // hai). Vì vậy sửa / nhân bản đều hiện spec ở dạng chỉ đọc.
  const [specLabel, setSpecLabel] = useState("");
  const specsReq = useRef(0);

  useEffect(() => {
    if (viewing) return; // chế độ xem không cần danh sách suite / mã đã dùng
    listSuites().then(setSuites).catch((e) => toast.error(getErrorMessage(e, "Cannot load suites.")));
    listCases().then(setExisting).catch(() => setExisting([]));
  }, [viewing]);

  // Chế độ xem: liệt kê template đang dùng case này (lọc ở client, API chưa có endpoint riêng).
  const [templates, setTemplates] = useState([]);
  useEffect(() => {
    if (!viewing) return;
    listTemplates().then(setTemplates).catch(() => setTemplates([]));
  }, [viewing]);

  // Sửa / nhân bản: nạp case nguồn rồi đổ vào đúng form này.
  useEffect(() => {
    if (!srcId) return;
    let off = false;
    getCase(srcId)
      .then((c) => {
        if (off) return;
        setForm({
          suiteId: c.suiteId ? String(c.suiteId) : "",
          specId: c.specId ? String(c.specId) : "",
          code: id ? c.code : "",              // nhân bản: mã phải gõ mới
          title: c.title,
          type: c.type,
          priority: c.priority,
          preconditions: c.preconditions,
          expectedResult: c.expectedResult,
        });
        setSteps(c.steps.length ? c.steps.map((st) => newStep(st)) : [newStep()]);
        setTestData(id ? c.testData : []);     // test_data KHÔNG theo sang bản sao
        setStatus(id ? c.status : "draft");
        // Không có specId thì ĐỪNG đặt nhãn: nhãn rỗng mới cho 2 ô Suite/Spec hiện ra,
        // nếu không form kẹt ở "Finish section 1 first" mà không có chỗ nào chọn spec.
        setSpecLabel(c.specId ? c.specCode || `spec #${c.specId}` : "");
      })
      .catch((e) => {
        toast.error(getErrorMessage(e, "Cannot load the test case."));
        navigate("/testcases");
      })
      .finally(() => !off && setLoadingCase(false));
    return () => { off = true; };
  }, [srcId, id, navigate]);

  const set = (key, v) => setForm((f) => ({ ...f, [key]: v }));

  const pickSuite = async (suiteId) => {
    setForm((f) => ({ ...f, suiteId, specId: "" }));
    setSpecs([]);
    if (!suiteId) return;
    const req = ++specsReq.current; // bỏ kết quả cũ nếu người dùng đổi suite nhanh
    try {
      const list = await listSpecs(suiteId);
      if (req !== specsReq.current) return;
      setSpecs(list);
      if (list.length === 1) set("specId", String(list[0].id)); // chỉ có một spec -> chọn luôn
    } catch (e) {
      toast.error(getErrorMessage(e, "Cannot load specs."));
    }
  };

  // Gợi ý mã kế tiếp theo dạng TC-nn đang dùng nhiều nhất.
  const suggestedCode = useMemo(() => {
    let max = 0;
    let width = 2;
    for (const c of existing) {
      const m = /^TC-(\d+)$/.exec(c.code);
      if (m) { max = Math.max(max, Number(m[1])); width = Math.max(width, m[1].length); }
    }
    return `TC-${String(max + 1).padStart(width, "0")}`;
  }, [existing]);

  const code = form.code.trim();
  const codeTaken = !editing && existing.some((c) => c.code.toLowerCase() === code.toLowerCase());
  const codeError = editing
    ? ""
    : !code
      ? "Test code is required."
      : code.length > CODE_MAX
        ? `At most ${CODE_MAX} characters.`
        : codeTaken
          ? `${code} already exists.`
          : "";

  // ---- steps -------------------------------------------------------------
  const setStep = (key, patch) => setSteps((l) => l.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const changeAction = (s, action) => {
    // Đổi giữa "đường dẫn" và "locator" thì target cũ vô nghĩa: dọn đi để khỏi hiểu nhầm.
    const wasLoc = isLocatorAction(s.action);
    const isLoc = isLocatorAction(action);
    let target = s.target;
    const emptyLoc = isLoc && /^[a-z]+=$/.test(s.target || ""); // chưa gõ gì: đổi tiền tố theo hành động mới
    if (wasLoc !== isLoc || !s.action || emptyLoc) target = isLoc ? `${action === "FILL" ? "placeholder" : action === "UPLOAD" ? "css" : "text"}=` : "";
    else if (!isLoc && s.action !== action) target = ""; // đường dẫn ↔ mili-giây cũng vô nghĩa với nhau
    setStep(s.key, { action, target, field: action === "FILL" || action === "UPLOAD" ? s.field : "" });
  };
  const move = (i, d) =>
    setSteps((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const c = [...l];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const dup = (i) =>
    setSteps((l) => {
      const { key: _k, ...rest } = l[i];
      return [...l.slice(0, i + 1), newStep(rest), ...l.slice(i + 1)];
    });
  const drop = (key) => setSteps((l) => (l.length > 1 ? l.filter((s) => s.key !== key) : [newStep()]));

  const filled = steps.filter((s) => s.action);
  const problems = stepProblems(steps);
  const stepErrors = problems.filter((p) => p.level === "error");
  const stepWarns = problems.filter((p) => p.level === "warn");

  // ---- test data ---------------------------------------------------------
  const required = requiredDataFields(steps);
  const dataRows = useMemo(
    () => [
      ...new Map([
        ...required.map((f) => [f, { field: f, value: "", isValid: true }]),
        ...testData.map((d) => [d.field, d]),
      ]).values(),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [required.join("|"), testData],
  );
  const setData = (field, patch) =>
    setTestData((l) =>
      l.some((d) => d.field === field)
        ? l.map((d) => (d.field === field ? { ...d, ...patch } : d))
        : [...l, { field, value: "", isValid: true, ...patch }],
    );
  const missingData = required.filter((f) => !dataRows.find((d) => d.field === f)?.value);

  // ---- checklist ---------------------------------------------------------
  const basicsOk =
    !!form.specId && !codeError && !!form.title.trim() && !!form.expectedResult.trim();
  const checks = [
    { ok: !!form.specId, text: "Suite and spec chosen" },
    { ok: !codeError, text: editing ? "Test code set" : "Test code is valid and unused" },
    { ok: !!form.title.trim() && !!form.expectedResult.trim(), text: "Title and expected result filled" },
    { ok: filled.length > 0 && stepErrors.length === 0, text: "Steps complete, no errors" },
    { ok: filled.length > 0 && missingData.length === 0, text: "Every data field has a value" },
  ];
  const readyOk = checks.every((c) => c.ok);

  // ---- lưu ---------------------------------------------------------------
  // Thứ tự bắt buộc với backend: (tạo draft ->) steps -> data -> mới đặt test_status.
  // Backend kiểm "chạy được chưa" ngay lúc PUT case, nên đặt 'ready' sớm là chắc chắn 409.
  const handleSave = async (markReady) => {
    setTouched(true);
    if (!basicsOk) return toast.error("Finish section 1 first (fields marked *).");
    if (markReady && !readyOk) return toast.error("Cannot mark ready yet: see the checklist on the right.");

    setSaving(true);
    let caseId = id;
    try {
      if (!caseId) {
        const saved = await createCase({ ...form, code, status: "draft" }); // POST /catalog/cases
        caseId = saved.id;
      }
      // Khi SỬA phải gọi cả hai kể cả khi rỗng: đó là cách duy nhất để xoá bước /
      // xoá giá trị data đã có trong DB. Case mới thì không có gì để xoá, bỏ qua cho nhanh.
      const demoted = [
        editing || filled.length ? await saveSteps(caseId, filled) : "",
        editing || dataRows.some((d) => d.value) ? await saveCaseData(caseId, dataRows) : "",
      ].filter(Boolean);

      // Giữ 'ready' cho case đang sửa, nhưng chỉ khi nó vẫn chạy được — không thì 409.
      // Sửa một case đang 'deprecated' thì GIỮ nguyên deprecated: chỉ "Save & mark ready"
      // mới được mở lại nó. Case 'ready' mà checklist còn thiếu thì hạ về draft.
      const nextStatus = markReady
        ? "ready"
        : editing
          ? (status === "ready" && !readyOk ? "draft" : status)
          : "draft";
      if (markReady || editing) await updateCase(caseId, { ...form, status: nextStatus }); // PUT /catalog/cases/:id
      toast.success(
        editing
          ? `Updated ${code}${nextStatus === "ready" ? "" : ` — ${nextStatus}`}.`
          : `Created ${code}${markReady ? " — ready to run" : " as draft"}.`,
      );
      // Lời nhắn "backend đã hạ case về draft" chỉ ĐÚNG khi case kết thúc ở trạng thái không
      // phải ready — nếu ngay sau đó ta PUT lên 'ready' thành công thì việc hạ đã bị đảo
      // ngược, báo ra là nói sai. Ngược lại, lúc lưu nháp thì đây chính là lý do case chưa
      // chạy được, phải nói cho người dùng biết.
      if (demoted.length && nextStatus !== "ready") toast.error(demoted[0], { duration: 8000 });
      navigate("/testcases");
    } catch (err) {
      toast.error(getErrorMessage(err, "Cannot save the test case."));
      if (!editing && caseId) {
        // Case đã được tạo (draft) nhưng bước sau hỏng: nói rõ, kẻo bấm lại sẽ nhận 409.
        toast.error(`${code} was created as a draft — reopen it to finish.`, { duration: 8000 });
        navigate("/testcases");
      }
    } finally {
      setSaving(false);
    }
  };

  const showErr = (cond, msg) => (touched && cond ? msg : "");

  if (loadingCase) {
    return <p className="p-6 text-sm text-gray-500">Loading test case…</p>;
  }

  return (
    <div className="page page--narrow">
      <PageHeader
        breadcrumb={["Test Cases", viewing ? form.code || "Details" : editing ? form.code || "Edit" : from ? "Duplicate" : "New"]}
        title={viewing ? "Test Case Details" : editing ? "Edit Test Case" : from ? "Duplicate Test Case" : "Create Test Case"}
        description={
          viewing
            ? canEdit
              ? "Read-only. Use Edit to change this case, or Duplicate to start a new one from it."
              : "You have read-only access to this test case."
            : editing
              ? "Change what this case checks, which steps it runs, and which data it uses."
              : "Declare a test case: what it is, which steps it runs, and which data it uses."
        }
        actions={
          viewing && (
            <>
              <button type="button" onClick={() => navigate("/testcases")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-50">
                <ArrowLeft size={15} /> Back to list
              </button>
              {canEdit && (
                <>
                  <button type="button" onClick={() => navigate(`/testcases/new?from=${id}`)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-100">
                    <Copy size={15} /> Duplicate
                  </button>
                  <button type="button" onClick={() => navigate(`/testcases/${id}/edit`)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-700">
                    <Pencil size={15} /> Edit
                  </button>
                </>
              )}
            </>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        {/* ------------------------------- cột trái ------------------------------- */}
        <fieldset disabled={viewing} className={`m-0 min-w-0 space-y-5 border-0 p-0 ${viewing ? "form-readonly" : ""}`}>
          <Section n={1} title="Basic information" hint="Where the case belongs and what it is for." done={basicsOk}>
            {specLabel || viewing ? (
              <Field label="Spec" hint={viewing ? undefined : editing ? "Cannot be changed after creation." : "The copy stays in the source case's spec."}>
                <input className={inputCls} value={specLabel || "—"} disabled readOnly />
              </Field>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Suite" required error={showErr(!form.suiteId, "Choose a suite.")}>
                  <select className={inputCls} value={form.suiteId} onChange={(e) => pickSuite(e.target.value)}>
                    <option value="">Choose a suite…</option>
                    {suites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
                <Field
                  label="Spec"
                  required
                  hint={form.suiteId && specs.length === 0 ? "This suite has no specs yet." : "The screen or feature under test."}
                  error={showErr(form.suiteId && !form.specId, "Choose a spec.")}
                >
                  <select className={inputCls} value={form.specId} disabled={!form.suiteId} onChange={(e) => set("specId", e.target.value)}>
                    <option value="">{form.suiteId ? "Choose a spec…" : "Choose a suite first"}</option>
                    {specs.map((s) => <option key={s.id} value={s.id}>{s.code}{s.screen ? ` – ${s.screen}` : ""}</option>)}
                  </select>
                </Field>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
              <Field
                label="Test code"
                required
                error={showErr(!!codeError, codeError) || (code && codeTaken ? codeError : "")}
                hint={viewing ? undefined : "Cannot be changed after creation."}
              >
                <input className={inputCls} value={form.code} maxLength={CODE_MAX + 10}
                       disabled={editing} placeholder={suggestedCode}
                       onChange={(e) => set("code", e.target.value)} />
                {!editing && !form.code && (
                  <button type="button" onClick={() => set("code", suggestedCode)}
                          className="mt-1 text-xs text-brand-600 hover:underline">
                    Use {suggestedCode}
                  </button>
                )}
              </Field>
              <Field label="Title" required error={showErr(!form.title.trim(), "Title is required.")}>
                <input className={inputCls} placeholder="Login fails with a wrong password"
                       value={form.title} onChange={(e) => set("title", e.target.value)} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <select className={inputCls} value={form.type} onChange={(e) => set("type", e.target.value)}>
                  {CASE_TYPES.map((o) => <option key={o}>{o}</option>)}
                </select>
              </Field>
              <Field label="Priority">
                <div className="flex gap-1">
                  {CASE_PRIORITIES.filter((p) => !viewing || p === form.priority).map((p) => (
                    <button key={p} type="button" onClick={() => set("priority", p)}
                            className={`h-10 flex-1 rounded-lg border text-xs font-medium capitalize transition ${
                              form.priority === p
                                ? "border-brand-600 bg-brand-50 text-brand-700"
                                : "border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
                            }`}>
                      {p}
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <Field label="Expected result" required error={showErr(!form.expectedResult.trim(), "Describe the correct outcome.")}
                   hint={viewing ? undefined : "What the user sees when this test PASSES."}>
              <textarea rows={2} className={areaCls} value={form.expectedResult}
                        onChange={(e) => set("expectedResult", e.target.value)} />
            </Field>
            <Field label="Preconditions" hint={viewing ? undefined : "Optional. State required before the test runs."}>
              <textarea rows={2} className={areaCls} value={form.preconditions}
                        onChange={(e) => set("preconditions", e.target.value)} />
            </Field>
          </Section>

          <Section
            n={2}
            title="Steps"
            hint={viewing ? "What the user does, in order." : "What the user does, in order. Pick an action, then point at the element."}
            done={filled.length > 0 && stepErrors.length === 0}
          >
            {!viewing && steps.length === 1 && !steps[0].action && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
                <span>Quick start:</span>
                <button type="button" onClick={() => setSteps(LOGIN_TEMPLATE())}
                        className="rounded-md bg-white px-2 py-1 font-medium shadow-sm hover:bg-brand-100">
                  Login flow (5 steps)
                </button>
                <span className="text-brand-600/70">A skeleton — just fill in the locators.</span>
              </div>
            )}

            {viewing && filled.length === 0 && <p className="m-0 text-sm text-gray-500">No steps.</p>}
            <ol className="m-0 list-none space-y-3 p-0">
              {(viewing ? filled : steps).map((s, i) => {
                const loc = splitTarget(s.target);
                const probs = explain(s);
                return (
                  <li key={s.key} className="rounded-xl border border-gray-200 bg-gray-50/60 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-gray-500 ring-1 ring-gray-200">
                        {i + 1}
                      </span>
                      <div className="flex flex-1 flex-wrap gap-1">
                        {ACTIONS.filter((a) => !viewing || a.value === s.action).map((a) => (
                          <button key={a.value} type="button" title={a.hint} onClick={() => changeAction(s, a.value)}
                                  className={`h-8 rounded-lg border px-3 text-xs font-medium transition ${
                                    s.action === a.value
                                      ? "border-brand-600 bg-brand-600 text-white"
                                      : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                  }`}>
                            {a.label}
                          </button>
                        ))}
                      </div>
                      {!viewing && (<div className="flex items-center text-gray-400">
                        <button type="button" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="p-1.5 hover:text-gray-700 disabled:opacity-30"><ArrowUp size={15} /></button>
                        <button type="button" title="Move down" disabled={i === steps.length - 1} onClick={() => move(i, 1)} className="p-1.5 hover:text-gray-700 disabled:opacity-30"><ArrowDown size={15} /></button>
                        <button type="button" title="Duplicate step" onClick={() => dup(i)} className="p-1.5 hover:text-gray-700"><Copy size={15} /></button>
                        <button type="button" title="Delete step" onClick={() => drop(s.key)} className="p-1.5 hover:text-red-600"><Trash2 size={15} /></button>
                      </div>)}
                    </div>

                    {!s.action && <p className="mt-2 pl-8 text-xs text-gray-500">Choose what this step does.</p>}

                    {s.action === "NAVIGATE" && (
                      <div className="mt-2 pl-8">
                        <input className={inputCls} placeholder="/login" value={s.target}
                               onChange={(e) => setStep(s.key, { target: e.target.value })} />
                      </div>
                    )}

                    {s.action === "WAIT" && (
                      <div className="mt-2 pl-8">
                        <input className={`${inputCls} font-mono`} inputMode="numeric" placeholder="6000" value={s.target}
                               onChange={(e) => setStep(s.key, { target: e.target.value.replace(/\D/g, "") })} />
                      </div>
                    )}

                    {isLocatorAction(s.action) && (
                      <div className="mt-2 space-y-2 pl-8">
                        <div className="grid gap-2 sm:grid-cols-[190px_minmax(0,1fr)]">
                          <select className={inputCls} value={loc.kind}
                                  onChange={(e) => setStep(s.key, { target: joinTarget(e.target.value, loc.value) })}>
                            {LOCATOR_KINDS.map((k) => <option key={k.value} value={k.value}>{LOCATOR_LABEL[k.value]}</option>)}
                          </select>
                          <input className={inputCls} value={loc.value}
                                 placeholder={s.action === "VERIFY" ? "Leave empty to check the current URL" : LOCATOR_HELP[loc.kind]}
                                 onChange={(e) => setStep(s.key, { target: joinTarget(loc.kind, e.target.value) })} />
                        </div>
                        {(s.action === "FILL" || s.action === "UPLOAD") && (
                          <div className="grid items-center gap-2 sm:grid-cols-[190px_minmax(0,1fr)]">
                            <span className="text-xs font-medium text-gray-600">{s.action === "UPLOAD" ? "File path from data field" : "Value from data field"}</span>
                            <input className={`${inputCls} font-mono`} list="data-names" placeholder={s.action === "UPLOAD" ? "upload_file" : "username"}
                                   value={s.field} onChange={(e) => setStep(s.key, { field: e.target.value.trim() })} />
                          </div>
                        )}
                      </div>
                    )}

                    {s.action && (
                      <div className="mt-2 pl-8">
                        <p className="m-0 text-xs text-gray-500">→ {describeStep(s)}</p>
                        {viewing ? (s.expected ? <p className="m-0 mt-1 text-xs text-gray-600">Note: {s.expected}</p> : null) : (s.expected || s.noteOpen) ? (
                          <input className={`${inputCls} mt-2`} placeholder="Note / expected result for this step (optional)"
                                 value={s.expected} onChange={(e) => setStep(s.key, { expected: e.target.value })} />
                        ) : (
                          <button type="button" onClick={() => setStep(s.key, { noteOpen: true })}
                                  className="mt-1 text-xs text-brand-600 hover:underline">+ Add note</button>
                        )}
                        {!viewing && probs.map((p, k) => (
                          <p key={k} className={`m-0 mt-1 text-xs ${p.level === "error" ? "text-red-600" : "text-amber-600"}`}>
                            {p.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            <datalist id="data-names">
              <option value="username" /><option value="password" /><option value="email" />
            </datalist>

            {!viewing && (
              <button type="button" onClick={() => setSteps((l) => [...l, newStep()])}
                      className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
                <Plus size={15} /> Add step
              </button>
            )}
            {touched && filled.length === 0 && (
              <p className="m-0 text-xs text-gray-500">No steps yet: you can still save a draft, but it cannot run.</p>
            )}
          </Section>

          <Section
            n={3}
            title="Test data"
            hint="Concrete values for the fields your “Type text” steps need. Listed automatically from section 2."
            done={filled.length > 0 && missingData.length === 0 && dataRows.length > 0}
          >
            {dataRows.length === 0 ? (
              <p className="m-0 text-sm text-gray-500">
                {viewing ? "No test data." : "No data needed yet. When you add a “Type text” step, its field appears here."}
              </p>
            ) : (
              <div className="space-y-2">
                {dataRows.map((row) => {
                  const missing = !row.value;
                  return (
                    <div key={row.field} className="grid items-center gap-2 sm:grid-cols-[140px_minmax(0,1fr)_auto]">
                      <span className="font-mono text-sm text-gray-700">{row.field}</span>
                      <input className={`${inputCls} font-mono ${missing ? "border-amber-400" : ""}`}
                             placeholder="Value, or env:VAR_NAME for secrets"
                             value={row.value ?? ""} onChange={(e) => setData(row.field, { value: e.target.value })} />
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1 text-xs text-gray-500" title="Deliberately invalid data (negative test)">
                          <input type="checkbox" checked={row.isValid === false}
                                 onChange={(e) => setData(row.field, { isValid: !e.target.checked })} />
                          Wrong on purpose
                        </label>
                        {!viewing && !required.includes(row.field) && (
                          <button type="button" title="Remove field" className="text-gray-400 hover:text-red-600"
                                  onClick={() => setTestData((l) => l.filter((d) => d.field !== row.field))}>
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {missingData.length > 0 && (
                  <p className="m-0 text-xs text-amber-600">Missing values: {missingData.join(", ")}.</p>
                )}
              </div>
            )}
          </Section>
        </fieldset>

        {/* ------------------------------- cột phải ------------------------------- */}
        <aside className="space-y-4 lg:sticky lg:top-0">
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <h3 className="m-0 mb-3 text-sm font-semibold text-gray-900">
              {readyOk ? "Ready to run" : "Before it can run"}
            </h3>
            <ul className="m-0 list-none space-y-2 p-0">
              {checks.map((c) => (
                <li key={c.text} className={`flex items-start gap-2 text-sm ${c.ok ? "text-gray-700" : "text-gray-500"}`}>
                  {c.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-green-600" /> : <Circle size={16} className="mt-0.5 shrink-0 text-gray-300" />}
                  {c.text}
                </li>
              ))}
            </ul>
            {stepWarns.length > 0 && (
              <p className="m-0 mt-3 text-xs text-amber-600">{stepWarns.length} warning(s) in Steps.</p>
            )}
          </div>

          {viewing && (
            <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="m-0 text-sm font-semibold text-gray-900">Status</h3>
                <StatusBadge status={status} />
              </div>
              <div className="border-t border-gray-100 pt-3">
                <h3 className="m-0 mb-2 text-sm font-semibold text-gray-900">Used in templates</h3>
                {templates.filter((t) => t.targetTestIds?.includes(form.code)).length === 0 ? (
                  <p className="m-0 text-sm text-gray-500">Not used by any template yet.</p>
                ) : (
                  <ul className="m-0 list-none space-y-1 p-0 text-sm">
                    {templates.filter((t) => t.targetTestIds?.includes(form.code)).map((t) => (
                      <li key={t.id}>
                        <Link to={`/templates/${t.id}`} className="text-brand-600 hover:underline">{t.name}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {!viewing && (<>
          <div className="space-y-2">
            <button type="button" disabled={saving || !readyOk} onClick={() => handleSave(true)}
                    title={readyOk ? "" : "Complete every item above to mark ready"}
                    className="h-10 w-full rounded-lg bg-brand-600 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? "Saving…" : "Save & mark ready"}
            </button>
            {/* Edit: lưu giữ nguyên trạng thái hiện tại (ready / draft / deprecated) nên gọi là
                "Save changes". New / Duplicate: luôn tạo bản nháp nên gọi là "Save as draft". */}
            <button type="button" disabled={saving} onClick={() => handleSave(false)}
                    className="h-10 w-full rounded-lg border border-brand-200 bg-brand-50 text-sm font-semibold text-brand-700 transition hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-50">
              {editing ? "Save changes" : "Save as draft"}
            </button>
            <button type="button" disabled={saving} onClick={() => navigate("/testcases")}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50">
              Cancel
            </button>
          </div>
          <p className="m-0 text-xs text-gray-500">
            {editing && status === "ready"
              ? "This case is ready to run. Saving it while the checklist has gaps puts it back to draft."
              : "A draft can be saved any time. Only “ready” cases can be included in a run."}
          </p>
          </>)}
        </aside>
      </div>
    </div>
  );
}
