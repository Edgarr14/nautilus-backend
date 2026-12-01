import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import type { TDocumentDefinitions, TFontDictionary, CustomTableLayout } from 'pdfmake/interfaces.js';

const require = createRequire(import.meta.url);
const pdfmake = require('pdfmake');

const STANDARD_FONTS: TFontDictionary = {
    Helvetica: {
      normal: 'Helvetica',
      bold: 'Helvetica-Bold',
      italics: 'Helvetica-Oblique',
      bolditalics: 'Helvetica-BoldOblique',
    },
};

pdfmake.addFonts(STANDARD_FONTS);

export async function buildPdfBuffer(docDefinition: TDocumentDefinitions): Promise<Buffer> {
    const pdf = pdfmake.createPdf({
      defaultStyle: { font: 'Helvetica', fontSize: 10 },
      ...docDefinition,
    });

    const buffer = await pdf.getBuffer();
    return Buffer.from(buffer);
}

const GRADE_WORDS: Record<number, string> = {
    0: 'Cero', 1: 'Uno', 2: 'Dos', 3: 'Tres', 4: 'Cuatro', 5: 'Cinco',
    6: 'Seis', 7: 'Siete', 8: 'Ocho', 9: 'Nueve', 10: 'Diez',
    11: 'Once', 12: 'Doce', 13: 'Trece', 14: 'Catorce', 15: 'Quince',
    16: 'Dieciséis', 17: 'Diecisiete', 18: 'Dieciocho', 19: 'Diecinueve', 20: 'Veinte',
};

export function gradeToWords(grade: number | null): string {
    if (grade === null || grade === undefined) return 'N/A';
    return GRADE_WORDS[Math.round(grade)] ?? String(grade);
}

const SEMESTER_LABELS: Record<number, string> = {
    1: 'PRIMER SEMESTRE', 2: 'SEGUNDO SEMESTRE', 3: 'TERCER SEMESTRE',
    4: 'CUARTO SEMESTRE', 5: 'QUINTO SEMESTRE', 6: 'SEXTO SEMESTRE',
    7: 'SÉPTIMO SEMESTRE', 8: 'OCTAVO SEMESTRE', 9: 'NOVENO SEMESTRE',
    10: 'DÉCIMO SEMESTRE',
};

export function semesterToLabel(semester: number): string {
    return SEMESTER_LABELS[semester] ?? `SEMESTRE ${semester}`;
}

export function formatShortDate(date: Date): string {
    return new Intl.DateTimeFormat('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(date);
}

export function formatLongDate(date: Date): { day: number; month: string; year: number } {
    const month = new Intl.DateTimeFormat('es-VE', { month: 'long' }).format(date);
    return { day: date.getDate(), month, year: date.getFullYear() };
}

export const UMC_COLORS = {
    navy: '#0F2557',
    navyLight: '#1E3A8A',
    gold: '#C59B27',
    slateDark: '#1E293B',
    slateMuted: '#64748B',
    bgCard: '#F8FAFC',
    bgZebra: '#F1F5F9',
    border: '#CBD5E1',
    success: '#166534',
    danger: '#991B1B',
};

// Layout profesional con padding real y bordes limpios
export const NAUTILUS_TABLE_LAYOUT: CustomTableLayout = {
    hLineWidth: (i, node) => (i === 0 || i === 1 || i === node.table.body.length ? 1 : 0.5),
    vLineWidth: () => 0,
    hLineColor: (i) => (i === 0 || i === 1 ? UMC_COLORS.navy : UMC_COLORS.border),
    paddingLeft: () => 8,
    paddingRight: () => 8,
    paddingTop: () => 6,
    paddingBottom: () => 6,
};

// Carga opcional del logo (coloca el archivo en src/assets/logo-umc.png)
let cachedLogo: string | null | undefined;
export function getUmcLogoBase64(): string | null {
    if (cachedLogo !== undefined) return cachedLogo;
    const logoPath = path.join(process.cwd(), 'src', 'assets', 'logo-umc.png');
    if (fs.existsSync(logoPath)) {
        const ext = path.extname(logoPath).slice(1) || 'png';
        cachedLogo = `data:image/${ext};base64,${fs.readFileSync(logoPath).toString('base64')}`;
    } else {
        cachedLogo = null;
    }
    return cachedLogo;
}