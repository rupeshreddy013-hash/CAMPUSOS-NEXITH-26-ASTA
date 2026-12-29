import { jsPDF } from 'jspdf';
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { FeePaymentReceipt, GeneratedDocumentRecord } from '../types/campus';

function safeFilename(title: string, ext: 'pdf' | 'docx' | 'md'): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'campusos-document'}.${ext}`;
}

function stripInlineMarkdown(line: string): string {
  return line
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/^>\s?/, '');
}

/**
 * Generates and downloads a real binary PDF file using jsPDF.
 */
export function downloadDocumentAsPdf(docRec: GeneratedDocumentRecord, collegeName: string): void {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 22) => {
    if (y + needed > pageHeight - 54) {
      pdf.addPage();
      y = 52;
    }
  };

  // Branded Header Band
  pdf.setFillColor(124, 58, 237);
  pdf.rect(0, 0, pageWidth, 8, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(30, 27, 75);
  pdf.text(collegeName, margin, y);
  y += 18;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    `${docRec.type.replace(/_/g, ' ').toUpperCase()}  |  Dept: ${docRec.department}  |  Status: ${docRec.status.replace(/_/g, ' ').toUpperCase()}`,
    margin,
    y
  );
  y += 14;

  pdf.setDrawColor(203, 213, 225);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 22;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(15, 23, 42);
  const titleLines = pdf.splitTextToSize(docRec.title, maxWidth);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 20 + 8;

  // Body Content (Markdown-aware clean text formatting)
  const rawLines = docRec.content.split(/\r?\n/);
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      y += 8;
      continue;
    }
    if (trimmed === '---') {
      ensureSpace(16);
      pdf.setDrawColor(226, 232, 240);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 14;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      ensureSpace(22);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(51, 65, 85);
      const lines = pdf.splitTextToSize(stripInlineMarkdown(trimmed.slice(4)), maxWidth);
      pdf.text(lines, margin, y);
      y += lines.length * 15 + 4;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      ensureSpace(26);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12.5);
      pdf.setTextColor(76, 29, 149);
      const lines = pdf.splitTextToSize(stripInlineMarkdown(trimmed.slice(3)), maxWidth);
      pdf.text(lines, margin, y);
      y += lines.length * 17 + 5;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      ensureSpace(28);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.setTextColor(15, 23, 42);
      const lines = pdf.splitTextToSize(stripInlineMarkdown(trimmed.slice(2)), maxWidth);
      pdf.text(lines, margin, y);
      y += lines.length * 18 + 6;
      continue;
    }

    ensureSpace(16);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(30, 41, 59);
    const cleaned = trimmed.replace(/^\|/, '').replace(/\|$/, '').replace(/\|/g, '  ·  ');
    const finalText = stripInlineMarkdown(cleaned);
    const lines = pdf.splitTextToSize(finalText, maxWidth);
    for (const line of lines) {
      ensureSpace(14);
      pdf.text(line, margin, y);
      y += 14;
    }
  }

  // Footer
  ensureSpace(40);
  y = pageHeight - 34;
  pdf.setDrawColor(226, 232, 240);
  pdf.line(margin, y - 10, pageWidth - margin, y - 10);
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    `Generated via CampusOS Document Studio · Author: ${docRec.createdByName}${docRec.approvedByName ? ` · Approved by: ${docRec.approvedByName}` : ''} · Verify before official distribution.`,
    margin,
    y
  );

  pdf.save(safeFilename(docRec.title, 'pdf'));
}

/**
 * Generates and downloads a real binary DOCX file using docx library.
 */
export async function downloadDocumentAsDocx(
  docRec: GeneratedDocumentRecord,
  collegeName: string
): Promise<void> {
  const paragraphs: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({ text: collegeName, bold: true, size: 28, color: '4C1D95' }),
      ],
      spacing: { after: 80 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `${docRec.type.replace(/_/g, ' ').toUpperCase()}  |  Department: ${docRec.department}  |  Status: ${docRec.status.replace(/_/g, ' ').toUpperCase()}`,
          size: 18,
          color: '64748B',
        }),
      ],
      spacing: { after: 180 },
    }),
    new Paragraph({
      text: docRec.title,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 160 },
    }),
  ];

  const rawLines = docRec.content.split(/\r?\n/);
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      paragraphs.push(new Paragraph({ text: '' }));
      continue;
    }
    if (trimmed === '---') {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: '________________________________________', color: 'CBD5E1' })],
        })
      );
      continue;
    }
    if (trimmed.startsWith('### ')) {
      paragraphs.push(
        new Paragraph({
          text: stripInlineMarkdown(trimmed.slice(4)),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 140, after: 60 },
        })
      );
      continue;
    }
    if (trimmed.startsWith('## ')) {
      paragraphs.push(
        new Paragraph({
          text: stripInlineMarkdown(trimmed.slice(3)),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 180, after: 80 },
        })
      );
      continue;
    }
    if (trimmed.startsWith('# ')) {
      paragraphs.push(
        new Paragraph({
          text: stripInlineMarkdown(trimmed.slice(2)),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 100 },
        })
      );
      continue;
    }
    const cleanLine = stripInlineMarkdown(
      trimmed.replace(/^\|/, '').replace(/\|$/, '').replace(/\|/g, '  |  ')
    );
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: cleanLine, size: 22 })],
        spacing: { after: 80 },
      })
    );
  }

  paragraphs.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Prepared by: ${docRec.createdByName}${docRec.approvedByName ? `  |  Approved by: ${docRec.approvedByName}` : ''}  |  CampusOS Document Studio (Review before official circulation.)`,
          italics: true,
          size: 16,
          color: '64748B',
        }),
      ],
      spacing: { before: 280 },
    })
  );

  const wordDoc = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });
  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFilename(docRec.title, 'docx');
  a.click();
  URL.revokeObjectURL(url);
}

function formatPdfInr(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Generates and downloads a real binary PDF fee payment receipt clearly marked as simulated.
 */
export function downloadFeeReceiptPdf(receipt: FeePaymentReceipt): void {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 44;

  // Top accent bar
  pdf.setFillColor(124, 58, 237);
  pdf.rect(0, 0, pageWidth, 10, 'F');

  // Simulated Demo Warning Strip
  pdf.setFillColor(254, 243, 199);
  pdf.setDrawColor(245, 158, 11);
  pdf.roundedRect(margin, y, contentWidth, 24, 4, 4, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(146, 64, 14);
  pdf.text(
    'SIMULATED PAYMENT RECEIPT  •  DEMO ONLY  •  NO REAL MONEY CHARGED',
    pageWidth / 2,
    y + 15,
    { align: 'center' }
  );
  y += 46;

  // College Header
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(30, 27, 75);
  pdf.text(receipt.collegeName, margin, y);
  y += 16;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('CampusOS Accounts & Fee Management Cell  |  Official E-Receipt (Prototype)', margin, y);
  y += 18;

  // Status Pill
  const isSuccess = receipt.status === 'success';
  pdf.setFillColor(isSuccess ? 209 : 254, isSuccess ? 250 : 226, isSuccess ? 229 : 226);
  pdf.setDrawColor(isSuccess ? 16 : 239, isSuccess ? 185 : 68, isSuccess ? 129 : 68);
  pdf.roundedRect(pageWidth - margin - 108, 92, 108, 24, 12, 12, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(isSuccess ? 6 : 153, isSuccess ? 95 : 27, isSuccess ? 70 : 27);
  pdf.text(isSuccess ? 'PAID (DEMO)' : 'FAILED', pageWidth - margin - 54, 107, { align: 'center' });

  pdf.setDrawColor(203, 213, 225);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Receipt & Student Meta Grid
  const leftCol = margin;
  const rightCol = pageWidth / 2 + 12;
  const drawPair = (label: string, value: string, x: number, rowY: number) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(label.toUpperCase(), x, rowY);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(value, x, rowY + 13);
  };

  drawPair('Receipt Number', receipt.receiptNo, leftCol, y);
  drawPair('Transaction Reference', receipt.transactionRef, rightCol, y);
  y += 34;

  drawPair('Student Name', receipt.studentName, leftCol, y);
  drawPair('Roll Number', receipt.rollNo, rightCol, y);
  y += 34;

  drawPair('Department & Semester', `${receipt.department}  •  Semester ${receipt.semester}`, leftCol, y);
  drawPair(
    'Payment Date & Time',
    new Date(receipt.paidAt).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    rightCol,
    y
  );
  y += 34;

  drawPair('Payment Method', receipt.method.toUpperCase(), leftCol, y);
  drawPair('Instrument / Account Detail', receipt.methodDetail, rightCol, y);
  y += 36;

  // Fee Breakdown Table Header
  pdf.setFillColor(241, 245, 249);
  pdf.rect(margin, y, contentWidth, 24, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text('#', margin + 10, y + 15);
  pdf.text('FEE DESCRIPTION', margin + 32, y + 15);
  pdf.text('CATEGORY', margin + 290, y + 15);
  pdf.text('AMOUNT', pageWidth - margin - 10, y + 15, { align: 'right' });
  y += 24;

  // Line Items
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  receipt.items.forEach((item, idx) => {
    y += 22;
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(idx + 1), margin + 10, y);
    const wrapped = pdf.splitTextToSize(item.title, 245);
    pdf.text(wrapped[0], margin + 32, y);
    pdf.setTextColor(100, 116, 139);
    pdf.text(item.category.toUpperCase(), margin + 290, y);
    pdf.setTextColor(15, 23, 42);
    pdf.text(formatPdfInr(item.amountPaid), pageWidth - margin - 10, y, { align: 'right' });
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y + 8, pageWidth - margin, y + 8);
  });

  y += 28;
  // Totals
  const summaryX = pageWidth - margin - 220;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Subtotal', summaryX, y);
  pdf.text(formatPdfInr(receipt.subtotal), pageWidth - margin - 10, y, { align: 'right' });
  y += 18;
  pdf.text('Platform Convenience Fee', summaryX, y);
  pdf.text(formatPdfInr(receipt.convenienceFee), pageWidth - margin - 10, y, { align: 'right' });
  y += 14;

  pdf.setDrawColor(124, 58, 237);
  pdf.setLineWidth(1.2);
  pdf.line(summaryX, y, pageWidth - margin, y);
  y += 20;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.setTextColor(30, 27, 75);
  pdf.text('TOTAL PAID', summaryX, y);
  pdf.text(formatPdfInr(receipt.totalPaid), pageWidth - margin - 10, y, { align: 'right' });

  if (!isSuccess && receipt.failureReason) {
    y += 30;
    pdf.setFillColor(254, 242, 242);
    pdf.roundedRect(margin, y, contentWidth, 32, 4, 4, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(153, 27, 27);
    pdf.text(`Failure Reason: ${receipt.failureReason}`, margin + 12, y + 20);
  }

  // Subtle Diagonal Watermark
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(34);
  pdf.setTextColor(226, 232, 240);
  pdf.text('SIMULATED DEMO', pageWidth / 2, pageHeight - 190, {
    align: 'center',
    angle: 28,
  });

  // Footer
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.6);
  pdf.line(margin, pageHeight - 72, pageWidth - margin, pageHeight - 72);
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'This is a computer-generated simulated fee receipt created inside CampusOS for demonstration purposes.',
    margin,
    pageHeight - 54
  );
  pdf.text(
    'No live banking transaction occurred. Do not use for official financial audits or tax claims.',
    margin,
    pageHeight - 41
  );

  pdf.save(safeFilename(receipt.receiptNo, 'pdf'));
}

