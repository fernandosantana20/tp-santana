import { zipSync } from 'fflate';
import {
  extractTextFromDocxBytes,
  extractTextFromPdfBytes,
} from '@/core/importers/parsers';

describe('Local Document Importers (DOCX & PDF)', () => {
  test('extracts paragraphs and decodes XML entities from DOCX archive', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:r><w:t>Primeiro parágrafo do roteiro &amp; apresentação.</w:t></w:r></w:p>
          <w:p><w:r><w:t>Segundo parágrafo com acentuação: é, ç, ã.</w:t></w:r></w:p>
        </w:body>
      </w:document>`;

    const encoder = new TextEncoder();
    const docxBytes = zipSync({
      'word/document.xml': encoder.encode(xml),
    });

    const text = extractTextFromDocxBytes(docxBytes);
    expect(text).toContain('Primeiro parágrafo do roteiro & apresentação.');
    expect(text).toContain('Segundo parágrafo com acentuação: é, ç, ã.');
  });

  test('extracts text operators from uncompressed PDF streams', () => {
    const minimalPdf = `%PDF-1.4
1 0 obj << /Length 55 >> stream
BT /F1 12 Tf (Ola mundo do TP Santana) Tj ET
endstream endobj
%%EOF`;
    const bytes = new TextEncoder().encode(minimalPdf);
    const extracted = extractTextFromPdfBytes(bytes);
    expect(extracted).toBe('Ola mundo do TP Santana');
  });
});
