import { useMemo, useState } from 'react';
import {
  BadgePercent,
  CalendarDays,
  Download,
  FileText,
  Landmark,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  WalletCards,
} from 'lucide-react';
import { useEmployees } from '@hr/hooks/api/useEmployees';

type Allowance = {
  id: string;
  name: string;
  amount: number;
  taxable: boolean;
};

type EmployeeAllowance = {
  id: string;
  employeeId: string;
  employeeName: string;
  allowanceId: string;
  allowanceName: string;
  amount: number;
  effectiveDate: string;
};

const allowanceStorageKey = 'restpoint_hr_allowances';
const employeeAllowanceStorageKey = 'restpoint_hr_employee_allowances';

const readStored = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
};

const csvDownload = (filename: string, rows: Array<Array<string | number>>) => {
  const csv = rows
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
    .join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export default function PayrollServicesPage({
  section = 'allowances',
}: {
  section?: 'allowances' | 'benefits' | 'payroll' | 'reports';
}) {
  const { data: employeeResponse } = useEmployees({ page: 1, pageSize: 500 });
  const employees = employeeResponse?.data ?? [];

  const [allowances, setAllowances] = useState<Allowance[]>(() =>
    readStored<Allowance[]>(allowanceStorageKey, [
      { id: 'housing', name: 'Housing allowance', amount: 20000, taxable: true },
      { id: 'transport', name: 'Transport allowance', amount: 8000, taxable: false },
    ])
  );
  const [employeeAllowances, setEmployeeAllowances] = useState<EmployeeAllowance[]>(() =>
    readStored<EmployeeAllowance[]>(employeeAllowanceStorageKey, [])
  );
  const [allowanceName, setAllowanceName] = useState('');
  const [allowanceAmount, setAllowanceAmount] = useState('');
  const [allowanceTaxable, setAllowanceTaxable] = useState(true);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedAllowanceId, setSelectedAllowanceId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const persistAllowances = (next: Allowance[]) => {
    setAllowances(next);
    localStorage.setItem(allowanceStorageKey, JSON.stringify(next));
  };

  const persistEmployeeAllowances = (next: EmployeeAllowance[]) => {
    setEmployeeAllowances(next);
    localStorage.setItem(employeeAllowanceStorageKey, JSON.stringify(next));
  };

  const activeEmployeeAllowances = useMemo(
    () => employeeAllowances.filter((item) => item.employeeId),
    [employeeAllowances]
  );

  const downloadReport = (type: 'kra-p9' | 'nssf' | 'nhif') => {
    const headers =
      type === 'kra-p9'
        ? ['Employee', 'National ID', 'Month', 'Gross Pay', 'PAYE', 'Employer']
        : type === 'nssf'
          ? ['Employee', 'National ID', 'Member Number', 'Gross Pay', 'Employee Contribution', 'Employer Contribution']
          : ['Employee', 'National ID', 'Member Number', 'Gross Pay', 'SHIF Contribution'];
    const rows = employees.map((employee: any) => {
      const gross = Number(employee.basic_salary ?? employee.salary ?? 0);
      return type === 'kra-p9'
        ? [employee.fullname ?? employee.name ?? 'Staff', employee.national_id ?? '', new Date().toISOString().slice(0, 7), gross, gross * 0.1, 'RestPoint']
        : type === 'nssf'
          ? [employee.fullname ?? employee.name ?? 'Staff', employee.national_id ?? '', employee.nssf_number ?? '', gross, gross * 0.06, gross * 0.06]
          : [employee.fullname ?? employee.name ?? 'Staff', employee.national_id ?? '', employee.shif_number ?? employee.nhif_number ?? '', gross, Math.max(300, gross * 0.0275)];
    });
    csvDownload(`${type}-report.csv`, [headers, ...rows]);
  };

  const generatePayslip = () => {
    csvDownload('payslip-preview.csv', [
      ['Payslip', 'Period', 'Employee', 'Gross Pay', 'Deductions', 'Net Pay'],
      ['Payroll Preview', new Date().toISOString().slice(0, 7), 'Selected payroll employees', 0, 0, 0],
    ]);
  };

  return (
    <main className="mx-auto w-full max-w-[1320px] space-y-5">
      {section === 'allowances' && (
        <section className="payroll-service-grid">
          <article className="payroll-service-card">
            <div className="payroll-service-card-head">
              <span className="payroll-service-icon green"><BadgePercent size={20} /></span>
              <div><h2>Add allowance to system</h2><p>Create an allowance definition.</p></div>
            </div>
            <form className="payroll-service-form" onSubmit={(event) => {
              event.preventDefault();
              const amount = Number(allowanceAmount);
              if (!allowanceName.trim() || !Number.isFinite(amount) || amount < 0) return;
              persistAllowances([
                ...allowances,
                {
                  id: `${Date.now()}`,
                  name: allowanceName.trim(),
                  amount,
                  taxable: allowanceTaxable,
                },
              ]);
              setAllowanceName('');
              setAllowanceAmount('');
            }}>
              <label>Name<input value={allowanceName} onChange={(event) => setAllowanceName(event.target.value)} placeholder="e.g. Housing allowance" required /></label>
              <label>Monthly amount<input type="number" min="0" step="0.01" value={allowanceAmount} onChange={(event) => setAllowanceAmount(event.target.value)} placeholder="KES 0.00" required /></label>
              <label className="payroll-check"><input type="checkbox" checked={allowanceTaxable} onChange={(event) => setAllowanceTaxable(event.target.checked)} /> Taxable allowance</label>
              <button type="submit" className="payroll-primary"><Plus size={16} /> Add allowance</button>
            </form>
            <div className="payroll-list">
              {allowances.map((allowance) => (
                <div key={allowance.id}>
                  <span><strong>{allowance.name}</strong><small>{allowance.taxable ? 'Taxable' : 'Non-taxable'} · KES {allowance.amount.toLocaleString('en-KE')}</small></span>
                  <button type="button" aria-label={`Cancel ${allowance.name}`} onClick={() => persistAllowances(allowances.filter((item) => item.id !== allowance.id))}><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          </article>

          <article className="payroll-service-card">
            <div className="payroll-service-card-head">
              <span className="payroll-service-icon blue"><Users size={20} /></span>
              <div><h2>Add allowance for employee</h2><p>Assign an allowance to an employee.</p></div>
            </div>
            <form className="payroll-service-form" onSubmit={(event) => {
              event.preventDefault();
              const employee = employees.find((item: any) => String(item.id) === selectedEmployeeId);
              const allowance = allowances.find((item) => item.id === selectedAllowanceId);
              if (!employee || !allowance) return;
              persistEmployeeAllowances([
                ...employeeAllowances,
                {
                  id: `${Date.now()}`,
                  employeeId: String(employee.id),
                  employeeName: employee.fullname ?? employee.name ?? 'Employee',
                  allowanceId: allowance.id,
                  allowanceName: allowance.name,
                  amount: allowance.amount,
                  effectiveDate,
                },
              ]);
              setSelectedEmployeeId('');
              setSelectedAllowanceId('');
            }}>
              <label>Employee<select value={selectedEmployeeId} onChange={(event) => setSelectedEmployeeId(event.target.value)} required><option value="">Select employee</option>{employees.map((employee: any) => <option key={employee.id} value={employee.id}>{employee.fullname ?? employee.name}</option>)}</select></label>
              <label>Allowance<select value={selectedAllowanceId} onChange={(event) => setSelectedAllowanceId(event.target.value)} required><option value="">Select allowance</option>{allowances.map((allowance) => <option key={allowance.id} value={allowance.id}>{allowance.name}</option>)}</select></label>
              <label>Effective date<input type="date" value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} required /></label>
              <button type="submit" className="payroll-primary"><Plus size={16} /> Assign allowance</button>
            </form>
            <div className="payroll-list">
              {activeEmployeeAllowances.map((item) => (
                <div key={item.id}>
                  <span><strong>{item.employeeName}</strong><small>{item.allowanceName} · KES {item.amount.toLocaleString('en-KE')} · {item.effectiveDate}</small></span>
                  <button type="button" aria-label={`Cancel allowance for ${item.employeeName}`} onClick={() => persistEmployeeAllowances(employeeAllowances.filter((assigned) => assigned.id !== item.id))}><Trash2 size={15} /></button>
                </div>
              ))}
              {!activeEmployeeAllowances.length && <p className="payroll-empty">No employee allowances assigned.</p>}
            </div>
          </article>
        </section>
      )}

      {section === 'benefits' && (
        <section className="payroll-benefit-grid">
          {[
            { title: 'PAYE relief', detail: 'Income tax relief and personal relief rates.', icon: ReceiptText, tone: 'green' },
            { title: 'NSSF benefits', detail: 'Employee and employer pension contributions.', icon: ShieldCheck, tone: 'blue' },
            { title: 'SHIF benefits', detail: 'Monthly health insurance contribution and relief.', icon: Landmark, tone: 'amber' },
            { title: 'Housing levy', detail: 'Affordable Housing Levy contribution details.', icon: WalletCards, tone: 'plum' },
          ].map((benefit) => (
            (() => {
              const Icon = benefit.icon;
              return (
                <article key={benefit.title} className="payroll-benefit-card">
                  <span className={`payroll-service-icon ${benefit.tone}`}><Icon size={20} /></span>
                  <div><h2>{benefit.title}</h2><p>{benefit.detail}</p></div>
                </article>
              );
            })()
          ))}
        </section>
      )}

      {section === 'payroll' && (
        <section className="payroll-service-grid payroll-payroll-grid">
          <article className="payroll-service-card">
            <div className="payroll-service-card-head"><span className="payroll-service-icon green"><CalendarDays size={20} /></span><div><h2>Generate payroll</h2><p>Create payroll for the selected period.</p></div></div>
            <button type="button" className="payroll-primary" onClick={generatePayslip}><RefreshCw size={16} /> Generate payroll preview</button>
          </article>
          <article className="payroll-service-card">
            <div className="payroll-service-card-head"><span className="payroll-service-icon blue"><Download size={20} /></span><div><h2>Download payslips</h2><p>Export a payroll or payslip package.</p></div></div>
            <button type="button" className="payroll-secondary" onClick={() => generatePayslip()}><FileText size={16} /> Download payslip preview</button>
          </article>
        </section>
      )}

      {section === 'reports' && (
        <section className="payroll-report-grid">
          {[
            { title: 'KRA P9 form', detail: 'Generate yearly employee P9 data.', type: 'kra-p9' as const, icon: FileText },
            { title: 'NSSF report', detail: 'Generate pension contribution report.', type: 'nssf' as const, icon: ShieldCheck },
            { title: 'NHIF / SHIF report', detail: 'Generate health insurance report.', type: 'nhif' as const, icon: Landmark },
          ].map((report) => (
            (() => {
              const Icon = report.icon;
              return (
                <article key={report.type} className="payroll-report-card">
                  <span className="payroll-service-icon blue"><Icon size={20} /></span>
                  <div><h2>{report.title}</h2><p>{report.detail}</p></div>
                  <button type="button" className="payroll-secondary" onClick={() => downloadReport(report.type)}><Download size={16} /> Generate report</button>
                </article>
              );
            })()
          ))}
        </section>
      )}
    </main>
  );
}
