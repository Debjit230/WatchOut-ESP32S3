import { useState, type ChangeEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { api } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { downloadCsv, parseCsv } from '@/lib/csv';
import { studentFormSchema } from '@/lib/validators';
import type { CreateStudentInput, Department, ImportStudentsResult, StudentProfile } from '@/types';

export interface ImportStudentsModalProps {
  open: boolean;
  onClose: () => void;
  departments: Department[];
  existingStudents: StudentProfile[];
}

interface ParsedStudentRow {
  rowNumber: number;
  raw: Record<string, string>;
  input?: CreateStudentInput;
  error?: string;
}

const MAX_FILE_BYTES = 1024 * 1024; // 1 MB
const MAX_ROWS = 500;

/**
 * 3-step student CSV import wizard (Upload -> Preview & Validate -> Result).
 */
export function ImportStudentsModal({
  open,
  onClose,
  departments,
  existingStudents,
}: ImportStudentsModalProps) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [parsedRows, setParsedRows] = useState<ParsedStudentRow[]>([]);
  const [result, setResult] = useState<ImportStudentsResult | null>(null);

  const resetWizard = () => {
    setStep(1);
    setParsedRows([]);
    setResult(null);
  };

  const handleClose = () => {
    resetWizard();
    onClose();
  };

  const handleDownloadTemplate = () => {
    downloadCsv('students-import-template.csv', [
      {
        name: 'Ayan Chatterjee',
        email: 'ayan.chatterjee@gcelt.edu',
        rollNo: 'CSE2024010',
        departmentCode: 'CSE',
        semester: 3,
        batchYear: 2024,
        phone: '9830012345',
      },
    ]);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      showToast({ message: 'File exceeds the 1 MB limit', variant: 'danger' });
      return;
    }

    const text = await file.text();
    const grid = parseCsv(text);
    if (grid.length < 2) {
      showToast({
        message: 'CSV must include headers and at least one student row',
        variant: 'danger',
      });
      return;
    }

    if (grid.length - 1 > MAX_ROWS) {
      showToast({
        message: `CSV exceeds maximum of ${MAX_ROWS} data rows`,
        variant: 'danger',
      });
      return;
    }

    const headers = grid[0].map((h) => h.toLowerCase());
    const idx = (name: string) => headers.indexOf(name.toLowerCase());
    const requiredCols = ['name', 'email', 'rollno', 'departmentcode', 'semester', 'batchyear'];
    if (requiredCols.some((c) => idx(c) === -1)) {
      showToast({
        message:
          'Missing required columns: name, email, rollNo, departmentCode, semester, batchYear',
        variant: 'danger',
      });
      return;
    }

    const deptByCode = new Map(departments.map((d) => [d.code.toUpperCase(), d]));
    const seenEmails = new Set(existingStudents.map((s) => s.email.toLowerCase()));
    const seenRolls = new Set(existingStudents.map((s) => s.rollNo.toUpperCase()));

    const evaluated: ParsedStudentRow[] = [];

    for (let i = 1; i < grid.length; i++) {
      const cells = grid[i];
      const getVal = (col: string) => {
        const colIdx = idx(col);
        return colIdx >= 0 ? (cells[colIdx] ?? '').trim() : '';
      };

      const name = getVal('name');
      const email = getVal('email');
      const rollNo = getVal('rollNo');
      const deptCode = getVal('departmentCode').toUpperCase();
      const semester = getVal('semester');
      const batchYear = getVal('batchYear');
      const phone = getVal('phone');

      const rawObj = {
        name,
        email,
        rollNo,
        departmentCode: deptCode,
        semester,
        batchYear,
        phone,
      };

      const dept = deptByCode.get(deptCode);
      if (!dept) {
        evaluated.push({
          rowNumber: i,
          raw: rawObj,
          error: `Unknown departmentCode "${deptCode}"`,
        });
        continue;
      }

      const check = studentFormSchema.safeParse({
        name,
        email,
        rollNo,
        departmentId: dept.id,
        semester,
        batchYear,
        phone,
      });

      if (!check.success) {
        evaluated.push({
          rowNumber: i,
          raw: rawObj,
          error: check.error.issues[0]?.message || 'Validation failed',
        });
        continue;
      }

      const normEmail = check.data.email.toLowerCase();
      const normRoll = check.data.rollNo.toUpperCase();

      if (seenEmails.has(normEmail)) {
        evaluated.push({
          rowNumber: i,
          raw: rawObj,
          error: `Duplicate email (${normEmail})`,
        });
        continue;
      }

      if (seenRolls.has(normRoll)) {
        evaluated.push({
          rowNumber: i,
          raw: rawObj,
          error: `Duplicate rollNo (${normRoll})`,
        });
        continue;
      }

      seenEmails.add(normEmail);
      seenRolls.add(normRoll);

      evaluated.push({
        rowNumber: i,
        raw: rawObj,
        input: {
          name: check.data.name,
          email: normEmail,
          rollNo: normRoll,
          departmentId: dept.id,
          semester: check.data.semester,
          batchYear: check.data.batchYear,
          phone: check.data.phone || undefined,
        },
      });
    }

    setParsedRows(evaluated);
    setStep(2);
  };

  const importMutation = useMutation({
    mutationFn: (inputs: CreateStudentInput[]) => api.importStudents(inputs),
    onSuccess: async (res) => {
      setResult(res);
      setStep(3);
      showToast({
        message: `Imported ${res.created} student(s)`,
        variant: 'success',
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: ['faculty'] }),
      ]);
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Import failed',
        variant: 'danger',
      });
    },
  });

  const validInputs = parsedRows
    .map((r) => r.input)
    .filter((item): item is CreateStudentInput => Boolean(item));
  const invalidCount = parsedRows.length - validInputs.length;

  const handleDownloadSkipped = () => {
    if (!result) return;
    const rows = result.skipped.map((s) => ({
      row: s.row,
      reason: s.reason,
    }));
    downloadCsv('skipped-students.csv', rows);
  };

  return (
    <Modal open={open} onClose={handleClose} title="Import Students (CSV)" className="max-w-3xl">
      {step === 1 && (
        <div className="space-y-5">
          <div className="rounded-xl border border-white/10 bg-panel-light/40 p-4 text-xs text-muted space-y-2">
            <p className="font-semibold text-text">CSV Requirements (max 500 rows, 1 MB)</p>
            <p>
              Columns:{' '}
              <code className="text-primary">
                name, email, rollNo, departmentCode, semester, batchYear, phone
              </code>
            </p>
            <p>
              Valid department codes:{' '}
              <strong className="text-text">
                {departments.map((d) => d.code).join(', ')}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadTemplate}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Download template
            </Button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary/45 bg-gradient-to-r from-primary to-accent px-4 py-2 text-sm font-medium text-text hover:shadow-glow-cyan">
              <Upload className="h-4 w-4" />
              <span>Choose CSV file</span>
              <input type="file" accept=".csv" onChange={handleFileChange} className="hidden" />
            </label>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex gap-2">
              <Badge variant="success">Valid: {validInputs.length}</Badge>
              <Badge variant="danger">Invalid: {invalidCount}</Badge>
            </div>
            <Button variant="ghost" size="sm" onClick={resetWizard}>
              Choose another file
            </Button>
          </div>

          <div className="max-h-72 overflow-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-panel text-muted">
                <tr className="border-b border-white/10">
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">Name</th>
                  <th className="p-2.5">Roll No</th>
                  <th className="p-2.5">Email</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {parsedRows.map((row) => (
                  <tr key={row.rowNumber}>
                    <td className="p-2.5 text-muted">{row.rowNumber}</td>
                    <td className="p-2.5 text-text">{row.raw.name || '—'}</td>
                    <td className="p-2.5 font-mono text-primary">{row.raw.rollNo || '—'}</td>
                    <td className="p-2.5 text-muted">{row.raw.email || '—'}</td>
                    <td className="p-2.5">
                      {row.error ? (
                        <span className="text-danger">{row.error}</span>
                      ) : (
                        <span className="text-success">Valid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={validInputs.length === 0}
              loading={importMutation.isPending}
              onClick={() => importMutation.mutate(validInputs)}
              leftIcon={<FileSpreadsheet className="h-4 w-4" />}
            >
              Confirm import ({validInputs.length})
            </Button>
          </div>
        </div>
      )}

      {step === 3 && result && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              Created <strong>{result.created}</strong> student accounts (default password:{' '}
              <code>Student@123</code>).
            </span>
          </div>

          {result.skipped.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-warning">
                  Skipped rows ({result.skipped.length})
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleDownloadSkipped}
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                >
                  Download skipped CSV
                </Button>
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-white/10 p-3 text-xs text-muted">
                {result.skipped.map((s) => (
                  <p key={`${s.row}-${s.reason}`}>
                    Row {s.row}: <span className="text-danger">{s.reason}</span>
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button variant="primary" size="sm" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default ImportStudentsModal;
