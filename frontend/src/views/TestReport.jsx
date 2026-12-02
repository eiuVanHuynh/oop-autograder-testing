// Trang chi tiết một lần chạy (/runs/:id).
// Mọi số trên trang này phải đến từ API thật:
//   GET /runs/:id        -> thông tin lần chạy
//   GET /runs/:id/results -> pass/fail từng case, đọc THẲNG bảng test_results
//   GET /runs/:id/logs   -> log hiển thị; cũng là nguồn dự phòng cho pass/fail
//   GET /catalog/cases   -> tên test case, vì log chỉ có mã
// Nguồn chuẩn cho trạng thái từng case là /results. Bóc từ log (models/runLog.js) chỉ còn
// là dự phòng cho run đang chạy (runner chưa ghi test_results) hoặc run cũ không có dòng nào.
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Loader2,
  Copy,
  Download,
  FileCode,
  Play,
  RotateCcw,
  Terminal,
  ListChecks,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../controllers/AuthContext";
import { canRunTest, canRequestRerun } from "../models/permissions";
import { getRun, fetchAllRunLogs, rerunRun, getRunResults, getEvidenceDataUrl } from "../services/runService";
import { requestRerun } from "../services/rerunRequestService";
import { listCases } from "../services/catalogService";
import { parseCaseResults, msLabel, logTone } from "../models/runLog";
import { buildReportHtml, isEvidenceUrl } from "../models/reportHtml";
import { getErrorMessage } from "../services/authService";
import StatusBadge from "../components/ui/StatusBadge";

// Trạng thái của RUN: running | passed | failed | interrupted (RunRepository tính ra).
// Trạng thái của CASE: thêm timedOut | skipped (status của Playwright, xem models/runLog.js).
// Màu nằm ở components/ui/StatusBadge.jsx — thiếu một khoá ở đó thì badge rơi về màu xám,
// trông như "chưa chạy", sai hẳn với timeout.

const StatusIcon = ({ status, size = 14 }) => {
  if (status === "PASSED") return <CheckCircle2 size={size} />;
  if (status === "RUNNING") return <Loader2 size={size} className="animate-spin" />;
  return <AlertTriangle size={size} />;
};

export default function TestReport() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [run, setRun] = useState(null);
  const [logs, setLogs] = useState([]);
  const [titles, setTitles] = useState(new Map()); // tc_code -> title
  const [caseIds, setCaseIds] = useState(new Map()); // tc_code -> id (để mở nhanh trang chi tiết)
  const [apiResults, setApiResults] = useState(null); // tc_code -> kết quả từ /results
  // token -> data: URL của file bằng chứng; <img> không gửi được Authorization nên phải tải riêng.
  const [evidenceSrc, setEvidenceSrc] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rerunning, setRerunning] = useState(false);
  // Dev không chạy được test nên XIN chạy lại (issue #97): mở hộp ghi lý do rồi POST.
  const [askReason, setAskReason] = useState(false);
  const [reason, setReason] = useState("");

  // Tên test case chỉ có ở catalog; log và config của run chỉ mang mã.
  // Hỏng cái này thì bảng vẫn chạy, chỉ thiếu tên -> bắt lỗi riêng, không làm trắng trang.
  useEffect(() => {
    let off = false;
    listCases()
      .then((l) => {
        if (off) return;
        setTitles(new Map(l.map((c) => [c.code.toUpperCase(), c.title])));
        setCaseIds(new Map(l.map((c) => [c.code.toUpperCase(), c.id])));
      })
      .catch(() => { });
    return () => { off = true; };
  }, []);

  useEffect(() => {
    let off = false;
    setLoading(true);
    setError("");
    setApiResults(null);
    // Kết quả từng case đọc thẳng bảng test_results. Lỗi ở đây KHÔNG làm trắng trang:
    // rơi về bóc log như trước.
    getRunResults(id)
      .then((list) => {
        if (off || !list.length) return;
        setApiResults(new Map(list.map((r) => [r.code, r])));
      })
      .catch(() => { });
    getRun(id)
      .then((r) => {
        if (off) return;
        setRun(r);
        // Log chỉ để hiển thị (và dự phòng pass/fail); lỗi đọc log không được
        // làm trắng cả trang nên bắt riêng.
        return fetchAllRunLogs(id).then((d) => !off && setLogs(d.lines)).catch(() => {});
      })
      .catch((e) => !off && setError(getErrorMessage(e, "Cannot load this run.")))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [id]);

  // Ảnh bằng chứng phải tải bằng API (route /evidences/:token đòi đăng nhập, dev trở lên), rồi
  // giữ dưới dạng data: URL — dùng được cho cả ảnh trên trang lẫn báo cáo HTML xuất ra.
  // Tải một lần cho mỗi run: ảnh không đổi, mà mỗi cái khoảng 75KB.
  useEffect(() => {
    if (!apiResults) return undefined;
    const tokens = [...apiResults.values()]
      .flatMap((r) => r.evidences || [])
      .map((e) => e.token)
      .filter(Boolean);
    if (!tokens.length) return undefined;

    let off = false;
    Promise.all(tokens.map(async (t) => [t, await getEvidenceDataUrl(t)])).then((pairs) => {
      if (!off) setEvidenceSrc(Object.fromEntries(pairs.filter(([, src]) => src)));
    });
    return () => {
      off = true;
    };
  }, [apiResults]);

  // /results thắng log vì đọc thẳng bảng, NHƯNG dự phòng theo TỪNG case chứ không phải
  // tất-cả-hoặc-không: run.testCodes dựng từ COALESCE(automation_ref, tc_code) còn /results
  // chỉ trả tc_code, nên case có automation_ref riêng sẽ không khớp và phải rơi về log.
  const fromLogs = parseCaseResults(logs);
  const cases = (run?.testCodes ?? []).map((code) => {
    const key = String(code).toUpperCase();
    const hit = apiResults?.get(key) ?? fromLogs.get(key);
    return {
      code,
      // Tên từ /results (backend join test_cases) chuẩn hơn; thiếu thì tra catalog.
      title: hit?.title || titles.get(key) || "",
      caseId: caseIds.get(key) ?? null,
      ...(hit ?? { status: null, ms: null, error: null }),
      // Sau phần spread: file_path thành data: URL đã tải, để ảnh trên trang và ảnh trong báo cáo
      // xuất ra dùng chung một nguồn. Chưa tải xong thì giữ nguyên, lúc đó chưa hiện ảnh.
      evidences: (hit?.evidences ?? []).map((e) => ({
        ...e,
        file_path: evidenceSrc[e.token] || e.file_path,
      })),
    };
  });

  // Tổng kết chỉ tính trên các case ĐÃ có trạng thái; case chưa chạy tới không được đếm
  // là pass cũng không được đếm là fail.
  const done = cases.filter((c) => c.status);
  const passedCount = done.filter((c) => c.status === "PASSED").length;
  const failedCount = done.filter((c) => c.status === "FAILED" || c.status === "TIMEDOUT").length;

  const handleExportHTML = () => {
    const blob = new Blob([buildReportHtml(run, cases, logs)], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `run-${run.id}-report.html`;
    a.click();
    // Thu hồi ở lần tick sau: thu hồi ngay trong cùng nhịp có thể cắt ngang việc tải.
    setTimeout(() => URL.revokeObjectURL(url), 0);
    toast.success("Đã tải báo cáo HTML.");
  };

  // Dự án không có thư viện PDF nào; mở bản HTML rồi để trình duyệt "Save as PDF" —
  // PDF thật, không thêm dependency. Script in nằm cuối body nên DOM đã dựng xong khi chạy.
  const handleExportPDF = () => {
    const win = window.open("", "_blank");
    if (!win) return toast.error("Trình duyệt đã chặn cửa sổ bật lên — hãy cho phép pop-up.");
    win.document.write(buildReportHtml(run, cases, logs, { autoPrint: true }));
    win.document.close();
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Report link copied to clipboard!");
    } catch {
      toast.error("Could not copy the link.");
    }
  };

  // POST /runs/:id/rerun tạo một run MỚI -> điều hướng sang run đó.
  const handleRerun = async () => {
    setRerunning(true);
    try {
      const { runId } = await rerunRun(id);
      toast.success(`Re-run started (#${runId}).`);
      navigate(`/runs/${runId}`);
    } catch (e) {
      toast.error(getErrorMessage(e, "Could not start the re-run."));
    } finally {
      setRerunning(false);
    }
  };

  // POST /runs/:id/rerun-requests — chỉ GHI yêu cầu, Admin/Tester duyệt ở /rerun-requests.
  const handleRequestRerun = async () => {
    setRerunning(true);
    try {
      await requestRerun(id, reason);
      setAskReason(false);
      setReason("");
      toast.success("Re-run requested — a reviewer has to approve it.");
    } catch (e) {
      // 409 = lần chạy này đã có một yêu cầu đang chờ duyệt.
      toast.error(getErrorMessage(e, "Could not send the request."));
    } finally {
      setRerunning(false);
    }
  };

  if (loading) return <p className="text-sm text-gray-500">Loading run…</p>;

  if (error || !run)
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button
          onClick={() => navigate("/history")}
          className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-brand-600 transition"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <AlertTriangle size={32} className="mx-auto mb-3 text-orange-400" />
          <p className="text-sm text-gray-600">{error || "Run not found."}</p>
        </div>
      </div>
    );

  return (
    <div className="page page--narrow">
      {/* Thanh điều hướng + hành động */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-4">
        <button
          onClick={() => navigate("/history")}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {canRequestRerun(user?.role) && (
            <button
              onClick={() => setAskReason(true)}
              className="px-4 py-2 bg-white border border-gray-200 hover:border-brand-600 hover:text-brand-600 text-gray-700 font-semibold rounded-xl text-sm shadow-sm transition flex items-center gap-2"
            >
              <RotateCcw size={16} /> Request re-run
            </button>
          )}
          {canRunTest(user?.role) && (
            <button
              onClick={handleRerun}
              disabled={rerunning}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-sm transition flex items-center gap-2"
            >
              <Play size={16} /> {rerunning ? "Starting…" : "Re-run"}
            </button>
          )}
          <button
            onClick={handleShare}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition"
          >
            <Copy size={16} /> Copy 
          </button>
          {/* Dropdown Report khi hover */}
          <div className="relative group">
            <button
              type="button"
              className="flex items-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-medium shadow-lg shadow-brand-500/20 transition"
            >
              <Download size={16} /> Export
              {/* Icon mũi tên xoay nhẹ khi hover */}
              <span className="text-xs ml-1 opacity-80 group-hover:rotate-180 transition-transform duration-200">
                ▼
              </span>
            </button>

            {/* Menu xổ ra khi hover vào nút cha */}
            <div className="absolute w-full right-0 top-full pt-2 hidden group-hover:block z-50 animate-in min-w-x fade-in slide-in-from-top-2 duration-150">
              <div className="bg-white rounded-xl shadow-xl border border-gray-100 p-1.5 space-y-1">
                <button
                  onClick={handleExportPDF}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-brand-50 hover:text-brand-600 rounded-lg transition text-left"
                >
                  <Download size={14} /> PDF
                </button>
                <button
                  onClick={handleExportHTML}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-brand-50 hover:text-brand-600 rounded-lg transition text-left"
                >
                  <FileCode size={14} />  HTML
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Thông tin run */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-gray-200 pb-3">
            <h1 className="m-0 min-w-0 break-words text-xl font-bold text-gray-900">{run.name}</h1>
            <StatusBadge
              status={run.status}
              className="shrink-0 px-3 py-1"
              label={<><StatusIcon status={run.status} /> {run.status}</>}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-gray-500">
            <span className="whitespace-nowrap">
              ID: <strong className="text-gray-700">{run.id}</strong>
            </span>
            <span className="whitespace-nowrap">
              Env: <strong className="text-gray-700">{run.environment}</strong>
            </span>
            {run.executedAt && (
              <span className="whitespace-nowrap">
                At: <strong className="text-gray-700">{run.executedAt}</strong>
              </span>
            )}
            <span className="whitespace-nowrap">
              By: <strong className="text-gray-700">{run.runBy}</strong>
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 self-start lg:self-auto bg-gray-50 p-4 rounded-xl border border-gray-100">
          <div className="text-center px-3">
            <p className="text-xs text-gray-500">Total</p>
            <p className="text-lg font-bold text-gray-900">
              {run.testCodes.length || "—"}
            </p>
          </div>
          <div className="w-px h-8 bg-gray-200" />
          <div className="text-center px-3">
            <p className="text-xs text-emerald-600 font-medium">Passed</p>
            <p className="text-lg font-bold text-emerald-600">
              {done.length ? passedCount : "—"}
            </p>
          </div>
          <div className="w-px h-8 bg-gray-200" />
          <div className="text-center px-3">
            <p className="text-xs text-red-500 font-medium">Failed</p>
            <p className="text-lg font-bold text-red-500">
              {done.length ? failedCount : "—"}
            </p>
          </div>
          <div className="w-px h-8 bg-gray-200" />
          <div className="text-center px-3">
            <p className="text-xs text-gray-500">Duration</p>
            <p className="text-lg font-bold text-gray-900 flex items-center justify-center gap-1">
              <Clock size={14} className="text-gray-400" />{" "}
              {run.duration ?? "—"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Các test case trong kế hoạch của run này */}
        <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-5 border-b border-gray-100">
            <h3 className="text-base font-semibold text-gray-800 flex items-center gap-2">
              <ListChecks size={18} className="text-brand-600" /> Test cases
            </h3>
          </div>
          {cases.length === 0 ? (
            <p className="p-5 text-sm text-gray-500">
              Config của lần chạy này không có mã test nào.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100 max-h-[420px] overflow-auto">
              {cases.map((c) => (
                <li
                  key={c.code}
                  onClick={c.caseId ? () => navigate(`/testcases/${c.caseId}`) : undefined}
                  className={`flex items-start justify-between gap-3 px-5 py-3 ${
                    c.caseId ? "cursor-pointer hover:bg-gray-50" : ""
                  }`}
                >
                  {/* Thông báo lỗi KHÔNG lặp lại ở đây: nó đã nằm nguyên văn trong Execution log
                      ngay bên cạnh, in hai lần chỉ làm danh sách khó đọc. */}
                  <div className="min-w-0">
                    <p className="font-mono text-sm text-brand-600">{c.code}</p>
                    <p className="text-sm text-gray-800 break-words">
                      {c.title || <span className="text-gray-500 italic">chưa lấy được tên</span>}
                    </p>
                    {/* Bằng chứng của case: ảnh hiện ngay, bấm thì tải file về. Trace là zip nằm trong
                        artifact của CI, không tải được từ trang này, nên chỉ ghi tên loại.
                        Ảnh chưa tải xong, hoặc tài khoản không đủ quyền (viewer), cũng rơi vào
                        nhánh tên loại — không có ô vỡ, không có thông báo lỗi giữa danh sách. */}
                    {c.evidences?.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {c.evidences.map((e) =>
                          isEvidenceUrl(e.file_path) ? (
                            <a
                              key={e.evidence_id}
                              href={e.file_path}
                              // download chứ không target="_blank": trình duyệt chặn mở tab mới bằng data: URL.
                              // Đuôi lấy từ chính data: URL — ảnh local là JPEG, ảnh từ CI là PNG.
                              download={`${c.code}-${e.evidence_type}.${
                                e.file_path.slice(11, e.file_path.indexOf(";")) || "png"
                              }`}
                              // Cả <li> có onClick sang trang test case: không chặn thì bấm ảnh lại nhảy trang.
                              onClick={(ev) => ev.stopPropagation()}
                              title={`Tải ${e.evidence_type} về`}
                              className="block max-w-[220px] overflow-hidden rounded border border-gray-200 hover:border-brand-500"
                            >
                              <img src={e.file_path} alt={e.evidence_type} className="block w-full" />
                            </a>
                          ) : (
                            <span
                              key={e.evidence_id}
                              title={e.file_path}
                              className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600"
                            >
                              {e.evidence_type}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    {c.status ? (
                      <StatusBadge
                        status={c.status}
                        label={<><StatusIcon status={c.status} size={12} /> {c.status}</>}
                      />
                    ) : (
                      <span className="text-xs text-gray-500">—</span>
                    )}
                    {msLabel(c.ms) && (
                      <p className="mt-0.5 font-mono text-[11px] text-gray-500">{msLabel(c.ms)}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Log thật của run */}
        <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-5 border-b border-gray-100">
            <h3 className="text-base font-semibold text-gray-800 flex items-center gap-2">
              <Terminal size={18} className="text-brand-600" /> Execution log
            </h3>
          </div>
          {logs.length === 0 ? (
            <p className="p-5 text-sm text-gray-500">No log lines recorded.</p>
          ) : (
            <div className="max-h-[420px] overflow-auto bg-gray-50 p-4 font-mono text-xs leading-relaxed">
              {logs.map((line, i) => (
                <div key={i} className={`whitespace-pre-wrap ${logTone(line)}`}>{line}</div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Hộp xin chạy lại của Dev. Lý do là tuỳ chọn (backend cho phép bỏ trống, tối đa 500 ký tự),
          nhưng người duyệt chỉ có đúng dòng này để biết vì sao cần chạy lại. */}
      {askReason && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-lg">
            <h3 className="text-base font-semibold text-gray-900">Request a re-run</h3>
            <p className="mt-1 text-xs text-gray-500">
              Run #{id} will not start now: an Admin or Tester has to approve the request first.
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Why does this run need to be executed again? (optional)"
              className="mt-3 w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAskReason(false)}
                className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRequestRerun}
                disabled={rerunning}
                className="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
              >
                <RotateCcw size={16} /> {rerunning ? "Sending…" : "Send request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
