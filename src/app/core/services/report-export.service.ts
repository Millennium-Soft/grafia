import { Injectable } from '@angular/core';
import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toCsv } from '../../shared/utils/csv.utils';

export interface ReportExportPayload {
  institutionName: string;
  generatedAt: string;
  contestSummaryRows: (string | number)[][];
  participantRows: (string | number)[][];
  difficultWordRows: (string | number)[][];
}

@Injectable({ providedIn: 'root' })
export class ReportExportService {
  async exportPdf(payload: ReportExportPayload): Promise<void> {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Grafía — Reporte de Concursos de Ortografía', 14, 18);
    doc.setFontSize(10);
    doc.text(`Institución: ${payload.institutionName}`, 14, 26);
    doc.text(`Generado: ${payload.generatedAt}`, 14, 32);

    doc.setFontSize(12);
    doc.text('1. Concursos realizados y resultados', 14, 42);
    autoTable(doc, {
      startY: 46,
      head: [['Concurso', 'Categoría', 'Modalidad', 'Intentos', 'Aciertos', 'Errores', 'Ganador(es)']],
      body: payload.contestSummaryRows,
      styles: { fontSize: 8.5 },
    });

    const afterFirst = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80;
    doc.setFontSize(12);
    doc.text('2. Rendimiento por participante', 14, afterFirst + 12);
    autoTable(doc, {
      startY: afterFirst + 16,
      head: [['Participante', 'Grupo', 'Puntos', 'Aciertos', 'Errores', 'Precisión %']],
      body: payload.participantRows,
      styles: { fontSize: 8.5 },
    });

    const afterSecond = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
    doc.setFontSize(12);
    doc.text('3. Palabras con mayor dificultad', 14, afterSecond + 12);
    autoTable(doc, {
      startY: afterSecond + 16,
      head: [['Palabra', 'Categoría', 'Intentos', 'Errores', 'Tasa error %']],
      body: payload.difficultWordRows,
      styles: { fontSize: 8.5 },
    });

    const bytes = doc.output('arraybuffer');
    await saveBinaryOrDownload(
      `grafia-reporte-${new Date().toISOString().slice(0, 10)}.pdf`,
      new Uint8Array(bytes),
      'application/pdf',
      [{ name: 'Documento PDF', extensions: ['pdf'] }],
    );
  }

  async exportExcel(payload: ReportExportPayload): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Grafía';
    workbook.created = new Date();

    const s1 = workbook.addWorksheet('Concursos');
    s1.addRow(['Concurso', 'Categoría', 'Modalidad', 'Intentos', 'Aciertos', 'Errores', 'Ganador(es)']);
    s1.getRow(1).font = { bold: true };
    payload.contestSummaryRows.forEach((r) => s1.addRow(r));

    const s2 = workbook.addWorksheet('Participantes');
    s2.addRow(['Participante', 'Grupo', 'Puntos', 'Aciertos', 'Errores', 'Precisión %']);
    s2.getRow(1).font = { bold: true };
    payload.participantRows.forEach((r) => s2.addRow(r));

    const s3 = workbook.addWorksheet('Palabras difíciles');
    s3.addRow(['Palabra', 'Categoría', 'Intentos', 'Errores', 'Tasa error %']);
    s3.getRow(1).font = { bold: true };
    payload.difficultWordRows.forEach((r) => s3.addRow(r));

    const buffer = await workbook.xlsx.writeBuffer();
    await saveBinaryOrDownload(
      `grafia-reporte-${new Date().toISOString().slice(0, 10)}.xlsx`,
      new Uint8Array(buffer),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      [{ name: 'Libro Excel', extensions: ['xlsx'] }],
    );
  }

  exportCsv(payload: ReportExportPayload): void {
    const csv = toCsv(
      ['Sección', 'Col1', 'Col2', 'Col3', 'Col4', 'Col5', 'Col6', 'Col7'],
      [
        ...payload.contestSummaryRows.map((r) => ['Concurso', ...r]),
        ...payload.participantRows.map((r) => ['Participante', ...r]),
        ...payload.difficultWordRows.map((r) => ['Palabra difícil', ...r]),
      ],
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `grafia-reporte-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}

async function saveBinaryOrDownload(
  fileName: string,
  bytes: Uint8Array,
  mimeType: string,
  filters: { name: string; extensions: string[] }[],
): Promise<void> {
  if (typeof window !== 'undefined' && window.grafiaApi?.isDesktop) {
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);
    await window.grafiaApi.exportBinaryFile(fileName, filters, base64);
    return;
  }

  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
