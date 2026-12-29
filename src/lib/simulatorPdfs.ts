import { jsPDF } from 'jspdf';

function makeSafeName(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${clean || 'campusos-simulated'}.pdf`;
}

function pdfInr(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function createBrandedPdf(
  collegeName: string,
  subtitle: string,
  badgeText: string,
  bannerText = 'SIMULATED DOCUMENT  •  DEMO ONLY  •  NOT AN OFFICIAL LEGAL RECORD'
) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();
  const m = 48;

  pdf.setFillColor(124, 58, 237);
  pdf.rect(0, 0, w, 10, 'F');

  pdf.setFillColor(254, 243, 199);
  pdf.setDrawColor(245, 158, 11);
  pdf.roundedRect(m, 34, w - m * 2, 22, 4, 4, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(146, 64, 14);
  pdf.text(bannerText, w / 2, 48, { align: 'center' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(30, 27, 75);
  pdf.text(collegeName, m, 82);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(subtitle, m, 98);

  pdf.setFillColor(237, 233, 254);
  pdf.setDrawColor(124, 58, 237);
  pdf.roundedRect(w - m - 118, 70, 118, 24, 12, 12, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(91, 33, 182);
  pdf.text(badgeText, w - m - 59, 85, { align: 'center' });

  pdf.setDrawColor(203, 213, 225);
  pdf.line(m, 112, w - m, 112);

  // Subtle watermark
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(34);
  pdf.setTextColor(230, 234, 242);
  pdf.text('SIMULATED DEMO', w / 2, h - 180, { align: 'center', angle: 28 });

  // Footer
  pdf.setDrawColor(203, 213, 225);
  pdf.line(m, h - 58, w - m, h - 58);
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'Generated inside CampusOS Interactive Simulator Suite for demonstration purposes.',
    m,
    h - 42
  );
  pdf.text(new Date().toLocaleString('en-IN'), w - m, h - 42, { align: 'right' });

  return { pdf, w, h, m, y: 136 };
}

function drawKeyVal(pdf: jsPDF, label: string, val: string, x: number, y: number) {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(label.toUpperCase(), x, y);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(15, 23, 42);
  pdf.text(val, x, y + 13);
}

function drawMiniQr(pdf: jsPDF, x: number, y: number, size: number, seed: string) {
  const n = 9;
  const cell = size / n;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  pdf.setDrawColor(148, 163, 184);
  pdf.setFillColor(255, 255, 255);
  pdf.rect(x - 4, y - 4, size + 8, size + 8, 'FD');
  pdf.setFillColor(30, 27, 75);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const corner =
        (r < 3 && c < 3) || (r < 3 && c >= n - 3) || (r >= n - 3 && c < 3);
      const bit = ((hash >>> ((r * n + c) % 28)) ^ (r * 7 + c * 13)) & 1;
      if (corner || bit === 1) {
        pdf.rect(x + c * cell, y + r * cell, cell, cell, 'F');
      }
    }
  }
}

export function downloadHallTicketPdf(params: {
  collegeName: string;
  studentName: string;
  rollNo: string;
  department: string;
  semester: number;
  hallCode: string;
  subjects: { code: string; title: string; date: string; time: string }[];
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    params.collegeName,
    'Examination Cell  |  Autonomous Semester Hall Ticket',
    'HALL TICKET'
  );
  let y = startY;
  drawKeyVal(pdf, 'Candidate Name', params.studentName, m, y);
  drawKeyVal(pdf, 'Hall Ticket / Roll No', params.rollNo, w / 2 + 12, y);
  y += 36;
  drawKeyVal(pdf, 'Department & Semester', `${params.department} • Sem ${params.semester}`, m, y);
  drawKeyVal(pdf, 'Exam Center / Room', params.hallCode, w / 2 + 12, y);
  y += 42;

  pdf.setFillColor(241, 245, 249);
  pdf.rect(m, y, w - m * 2, 22, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text('CODE', m + 10, y + 14);
  pdf.text('SUBJECT', m + 85, y + 14);
  pdf.text('DATE', m + 315, y + 14);
  pdf.text('SESSION', w - m - 10, y + 14, { align: 'right' });
  y += 22;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  params.subjects.forEach((sub) => {
    y += 22;
    pdf.setTextColor(15, 23, 42);
    pdf.text(sub.code, m + 10, y);
    pdf.text(sub.title, m + 85, y);
    pdf.text(sub.date, m + 315, y);
    pdf.text(sub.time, w - m - 10, y, { align: 'right' });
    pdf.setDrawColor(226, 232, 240);
    pdf.line(m, y + 7, w - m, y + 7);
  });

  y += 34;
  drawMiniQr(pdf, m + 6, y, 54, params.rollNo + params.hallCode);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(30, 27, 75);
  pdf.text('Candidate Instructions', m + 80, y + 10);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text('1. Carry valid institutional ID card along with this hall ticket.', m + 80, y + 25);
  pdf.text('2. Report to the examination room 15 minutes prior to start.', m + 80, y + 38);
  pdf.text('3. Electronic gadgets are strictly prohibited inside the exam hall.', m + 80, y + 51);

  pdf.save(makeSafeName(`hall-ticket-${params.rollNo}`));
}

export function downloadGradeMemoPdf(params: {
  collegeName: string;
  studentName: string;
  rollNo: string;
  department: string;
  semester: number;
  quizTitle: string;
  score: number;
  total: number;
  percentage: number;
  grade: string;
  subjects: { title: string; marks: number; max: number; grade: string }[];
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    params.collegeName,
    'Examination Cell  |  Provisional Grade Memo & Quiz Transcript',
    `GRADE: ${params.grade}`
  );
  let y = startY;
  drawKeyVal(pdf, 'Student Name', params.studentName, m, y);
  drawKeyVal(pdf, 'Roll Number', params.rollNo, w / 2 + 12, y);
  y += 34;
  drawKeyVal(pdf, 'Department & Semester', `${params.department} • Sem ${params.semester}`, m, y);
  drawKeyVal(
    pdf,
    'Assessment',
    `${params.quizTitle} (${params.score}/${params.total} · ${params.percentage}%)`,
    w / 2 + 12,
    y
  );
  y += 42;

  pdf.setFillColor(241, 245, 249);
  pdf.rect(m, y, w - m * 2, 22, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text('SUBJECT / COURSE', m + 10, y + 14);
  pdf.text('MARKS', m + 310, y + 14);
  pdf.text('GRADE', w - m - 10, y + 14, { align: 'right' });
  y += 22;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  params.subjects.forEach((s) => {
    y += 22;
    pdf.setTextColor(15, 23, 42);
    pdf.text(s.title, m + 10, y);
    pdf.text(`${s.marks} / ${s.max}`, m + 310, y);
    pdf.text(s.grade, w - m - 10, y, { align: 'right' });
    pdf.setDrawColor(226, 232, 240);
    pdf.line(m, y + 7, w - m, y + 7);
  });

  pdf.save(makeSafeName(`grade-memo-${params.rollNo}`));
}

export function downloadCertificatePdf(params: {
  collegeName: string;
  certType: 'Bonafide' | 'Study' | 'Transfer';
  verifyCode: string;
  studentName: string;
  rollNo: string;
  department: string;
  semester: number;
  purpose: string;
  approvedBy: string;
  issuedAt: string;
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    params.collegeName,
    'Office of the Registrar  |  Digital Student Certificate',
    params.certType.toUpperCase()
  );
  let y = startY + 12;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.setTextColor(30, 27, 75);
  pdf.text(`${params.certType.toUpperCase()} CERTIFICATE`, w / 2, y, { align: 'center' });
  y += 30;

  const body =
    params.certType === 'Transfer'
      ? `This is to certify that ${params.studentName} (Roll No: ${params.rollNo}) was a bonafide student of this institution pursuing B.Tech in ${params.department}, currently completed up to Semester ${params.semester}. This simulated Transfer Certificate record is issued for demonstration purposes (${params.purpose}).`
      : params.certType === 'Study'
        ? `This is to certify that ${params.studentName} (Roll No: ${params.rollNo}) has been studying in the Department of ${params.department} at ${params.collegeName} (Semester ${params.semester}). During the period of study, conduct and academic record are satisfactory. Purpose: ${params.purpose}.`
        : `This is to certify that ${params.studentName} (Roll No: ${params.rollNo}) is a bonafide full-time student of ${params.collegeName}, currently enrolled in ${params.department}, Semester ${params.semester}. Issued upon request for: ${params.purpose}.`;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.setTextColor(30, 41, 59);
  const lines = pdf.splitTextToSize(body, w - m * 2);
  pdf.text(lines, m, y);
  y += lines.length * 18 + 34;

  drawMiniQr(pdf, m + 4, y, 60, params.verifyCode);
  drawKeyVal(pdf, 'Verification ID', params.verifyCode, m + 82, y + 6);
  drawKeyVal(pdf, 'Approved By', params.approvedBy, m + 82, y + 36);
  drawKeyVal(
    pdf,
    'Issued Date',
    new Date(params.issuedAt).toLocaleDateString('en-IN', { dateStyle: 'medium' }),
    w - m - 140,
    y + 6
  );

  pdf.save(makeSafeName(`${params.certType}-certificate-${params.rollNo}`));
}

export function downloadPayslipPdf(params: {
  collegeName: string;
  facultyName: string;
  designation: string;
  department: string;
  month: string;
  basic: number;
  hra: number;
  da: number;
  deductions: number;
  netPay: number;
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    params.collegeName,
    `Human Resources & Accounts  |  Monthly Payslip (${params.month})`,
    'PAYSLIP'
  );
  let y = startY;
  drawKeyVal(pdf, 'Employee Name', params.facultyName, m, y);
  drawKeyVal(pdf, 'Designation', params.designation, w / 2 + 12, y);
  y += 34;
  drawKeyVal(pdf, 'Department', params.department, m, y);
  drawKeyVal(pdf, 'Pay Period', params.month, w / 2 + 12, y);
  y += 42;

  const rows: [string, string][] = [
    ['Basic Salary', pdfInr(params.basic)],
    ['House Rent Allowance (HRA)', pdfInr(params.hra)],
    ['Dearness Allowance (DA)', pdfInr(params.da)],
    ['Total Deductions (PF / Tax Demo)', `- ${pdfInr(params.deductions)}`],
  ];
  rows.forEach(([label, val]) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(label, m + 8, y);
    pdf.text(val, w - m - 8, y, { align: 'right' });
    pdf.setDrawColor(226, 232, 240);
    pdf.line(m, y + 8, w - m, y + 8);
    y += 26;
  });

  y += 8;
  pdf.setFillColor(237, 233, 254);
  pdf.rect(m, y, w - m * 2, 30, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.setTextColor(30, 27, 75);
  pdf.text('NET PAYABLE (SIMULATED)', m + 12, y + 19);
  pdf.text(pdfInr(params.netPay), w - m - 12, y + 19, { align: 'right' });

  pdf.save(makeSafeName(`payslip-${params.facultyName}-${params.month}`));
}

export function downloadOfferLetterPdf(params: {
  collegeName: string;
  studentName: string;
  rollNo: string;
  company: string;
  roleTitle: string;
  packageLpa: string;
  driveDate: string;
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    params.collegeName,
    'Training & Placement Cell  |  Simulated Provisional Offer Letter',
    'OFFER LETTER'
  );
  let y = startY + 12;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(30, 27, 75);
  pdf.text(`Provisional Offer — ${params.company}`, m, y);
  y += 26;

  const text = `Dear ${params.studentName} (${params.rollNo}),\n\nCongratulations! Following the simulated Campus Placement Drive conducted on ${params.driveDate}, we are pleased to issue this provisional offer summary for the role of ${params.roleTitle} at ${params.company} with an illustrative compensation package of ${params.packageLpa}.\n\nThis letter is strictly a prototype generated by CampusOS Placement Simulator to demonstrate end-to-end hiring pipeline tracking from eligibility filtering to offer issuance.`;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(30, 41, 59);
  const lines = pdf.splitTextToSize(text, w - m * 2);
  pdf.text(lines, m, y);

  pdf.save(makeSafeName(`offer-${params.company}-${params.rollNo}`));
}

export function downloadSeatAllotmentPdf(params: {
  collegeName: string;
  applicantName: string;
  applicationId: string;
  rank: number;
  program: string;
  category: string;
  status: string;
  annualFee: number;
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    params.collegeName,
    'Admissions Office  |  Simulated Seat Allotment Memo',
    params.status.toUpperCase()
  );
  let y = startY;
  drawKeyVal(pdf, 'Applicant Name', params.applicantName, m, y);
  drawKeyVal(pdf, 'Application ID', params.applicationId, w / 2 + 12, y);
  y += 34;
  drawKeyVal(pdf, 'Entrance Rank', `#${params.rank.toLocaleString('en-IN')}`, m, y);
  drawKeyVal(pdf, 'Category / Quota', params.category, w / 2 + 12, y);
  y += 34;
  drawKeyVal(pdf, 'Allotted Program', params.program, m, y);
  drawKeyVal(pdf, 'Illustrative Annual Tuition', pdfInr(params.annualFee), w / 2 + 12, y);
  y += 44;

  const note =
    'Next Step (Simulated): Confirm seat acceptance inside the CampusOS Student Fee Payment Simulator and upload original verification documents at the Admissions Cell.';
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(51, 65, 85);
  pdf.text(pdf.splitTextToSize(note, w - m * 2), m, y);

  pdf.save(makeSafeName(`seat-allotment-${params.applicationId}`));
}

export function downloadSaasInvoicePdf(params: {
  invoiceNo: string;
  collegeName: string;
  planName: string;
  billingCycle: string;
  amount: number;
  paidAt: string;
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    'CampusOS Multi-Tenant SaaS',
    'Platform Billing & Subscriptions  |  Simulated Invoice',
    'INVOICE (DEMO)'
  );
  let y = startY;
  drawKeyVal(pdf, 'Invoice Number', params.invoiceNo, m, y);
  drawKeyVal(pdf, 'Institution', params.collegeName, w / 2 + 12, y);
  y += 34;
  drawKeyVal(pdf, 'Selected Plan', params.planName, m, y);
  drawKeyVal(pdf, 'Billing Cycle', params.billingCycle, w / 2 + 12, y);
  y += 34;
  drawKeyVal(
    pdf,
    'Invoice Date',
    new Date(params.paidAt).toLocaleDateString('en-IN', { dateStyle: 'medium' }),
    m,
    y
  );
  drawKeyVal(pdf, 'Amount (Simulated)', pdfInr(params.amount), w / 2 + 12, y);

  pdf.save(makeSafeName(`campusos-invoice-${params.invoiceNo}`));
}

export function downloadStudyMaterialPdf(params: {
  collegeName: string;
  title: string;
  subject: string;
  author: string;
  summary: string;
}): void {
  const { pdf, w, m, y: startY } = createBrandedPdf(
    params.collegeName,
    `Digital Library Vault  |  ${params.subject}`,
    'STUDY NOTE'
  );
  let y = startY + 6;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(30, 27, 75);
  pdf.text(params.title, m, y);
  y += 20;
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Uploaded & Scanned Clean (Simulated) · By ${params.author}`, m, y);
  y += 24;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(30, 41, 59);
  pdf.text(pdf.splitTextToSize(params.summary, w - m * 2), m, y);

  pdf.save(makeSafeName(`material-${params.title}`));
}
