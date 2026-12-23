import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Vulnerability, RiskLevel } from '../types';

export interface PdfReportPayload {
  title: string;
  targetEnvironment: string;
  scope: string;
  executiveSummary: string;
  authorName: string;
  organization: string;
  overallRisk: RiskLevel;
  generatedDate: string;
  findings: Vulnerability[];
}

export function exportVaptPdf(payload: PdfReportPayload): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;

  // Cover Header Band
  doc.setFillColor(11, 17, 30);
  doc.rect(0, 0, pageWidth, 160, 'F');

  doc.setFillColor(6, 182, 212);
  doc.rect(0, 158, pageWidth, 3, 'F');

  doc.setTextColor(6, 182, 212);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TRACELAB · VULNERABILITY ASSESSMENT & PENETRATION TESTING REPORT', margin, 48);

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  const titleLines = doc.splitTextToSize(payload.title, pageWidth - margin * 2);
  doc.text(titleLines, margin, 82);

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Target: ${payload.targetEnvironment}   |   Prepared by: ${payload.authorName}   |   Date: ${payload.generatedDate}`,
    margin,
    134,
  );

  let y = 195;

  // Summary Counts
  const critical = payload.findings.filter((f) => f.severity === 'Critical').length;
  const high = payload.findings.filter((f) => f.severity === 'High').length;
  const medium = payload.findings.filter((f) => f.severity === 'Medium').length;
  const low = payload.findings.filter((f) => f.severity === 'Low').length;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Overall Risk', 'Total Findings', 'Critical', 'High', 'Medium', 'Low']],
    body: [[payload.overallRisk, String(payload.findings.length), String(critical), String(high), String(medium), String(low)]],
    theme: 'grid',
    headStyles: { fillColor: [15, 22, 35], textColor: [241, 245, 249], fontSize: 9 },
    bodyStyles: { fontSize: 10, fontStyle: 'bold', textColor: [15, 23, 42] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 26;

  // Executive Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('1. Executive Summary', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const execLines = doc.splitTextToSize(payload.executiveSummary, pageWidth - margin * 2);
  doc.text(execLines, margin, y);
  y += execLines.length * 14 + 22;

  // Assessment Scope
  if (y > pageHeight - 140) {
    doc.addPage();
    y = 56;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('2. Scope & Organization', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Organization: ${payload.organization}`, margin, y);
  y += 16;
  const scopeLines = doc.splitTextToSize(payload.scope, pageWidth - margin * 2);
  doc.text(scopeLines, margin, y);
  y += scopeLines.length * 14 + 24;

  // Findings Register Table
  if (y > pageHeight - 160) {
    doc.addPage();
    y = 56;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('3. Vulnerability Findings Register', margin, y);
  y += 12;

  if (payload.findings.length === 0) {
    y += 12;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No findings were included in this report.', margin, y);
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['ID', 'Finding', 'Severity', 'CVSS', 'Status', 'Asset']],
      body: payload.findings.map((f, i) => [
        `TL-${String(i + 1).padStart(3, '0')}`,
        f.title,
        f.severity,
        f.cvssScore.toFixed(1),
        f.status,
        f.asset,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [15, 22, 35], textColor: [241, 245, 249], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        0: { cellWidth: 50 },
        2: { cellWidth: 56 },
        3: { cellWidth: 38, halign: 'right' },
        4: { cellWidth: 66 },
      },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 26;

    // Detailed Findings
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    if (y > pageHeight - 120) {
      doc.addPage();
      y = 56;
    }
    doc.text('4. Detailed Observations & Remediation', margin, y);
    y += 20;

    payload.findings.forEach((f, idx) => {
      if (y > pageHeight - 160) {
        doc.addPage();
        y = 56;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      const heading = doc.splitTextToSize(
        `TL-${String(idx + 1).padStart(3, '0')} · ${f.title} (${f.severity}, CVSS ${f.cvssScore.toFixed(1)})`,
        pageWidth - margin * 2,
      );
      doc.text(heading, margin, y);
      y += heading.length * 14 + 2;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`Asset: ${f.asset}${f.cwe ? `  |  ${f.cwe}` : ''}  |  Status: ${f.status}`, margin, y);
      y += 14;

      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      const desc = doc.splitTextToSize(`Description: ${f.description}`, pageWidth - margin * 2);
      doc.text(desc, margin, y);
      y += desc.length * 12 + 6;

      doc.setTextColor(14, 116, 144);
      const rem = doc.splitTextToSize(`Remediation: ${f.remediation}`, pageWidth - margin * 2);
      doc.text(rem, margin, y);
      y += rem.length * 12 + 18;
    });
  }

  // Page footer numbering
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `TraceLab Security Report · Confidential`,
      margin,
      pageHeight - 24,
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 24,
      { align: 'right' },
    );
  }

  const safeSlug = payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'tracelab-vapt';
  doc.save(`${safeSlug}.pdf`);
}
