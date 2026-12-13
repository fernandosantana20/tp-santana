import { NativeModules, Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import {
  decodeBase64ToBytes,
  extractTextFromDocxBytes,
  extractTextFromPdfBytes,
} from './parsers';

const NativePdfExtractor = NativeModules.PdfTextExtractor as
  | { extractText: (uri: string) => Promise<string> }
  | undefined;

export { extractTextFromDocxBytes, extractTextFromPdfBytes } from './parsers';

export interface ImportedDocument {
  title: string;
  content: string;
  format: 'txt' | 'docx' | 'pdf';
}

function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').trim() || 'Roteiro Importado';
}

const MAX_NATIVE_FILE_BYTES = 60 * 1024 * 1024; // 60 MB
const MAX_JS_PARSE_BYTES = 25 * 1024 * 1024; // 25 MB

export async function pickAndImportDocument(): Promise<ImportedDocument | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: [
      'text/plain',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'public.plain-text',
      'com.adobe.pdf',
      'org.openxmlformats.wordprocessingml.document',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets?.[0]) {
    return null;
  }

  // Yield one frame so the iOS document picker dismisses cleanly before parsing
  await new Promise((r) => setTimeout(r, 80));

  const asset = picked.assets[0];
  const name = asset.name || 'roteiro.txt';
  const lower = name.toLowerCase();
  const title = stripFileExtension(name);

  try {
    const fileInfo = await FileSystem.getInfoAsync(asset.uri);
    const fileSize =
      fileInfo.exists && 'size' in fileInfo && typeof fileInfo.size === 'number'
        ? fileInfo.size
        : asset.size ?? 0;

    if (fileSize > MAX_NATIVE_FILE_BYTES) {
      throw new Error(
        'Arquivo muito grande (limite de 60 MB). Divida o documento ou exporte em tamanho menor.'
      );
    }

    if (lower.endsWith('.txt') || asset.mimeType === 'text/plain') {
      if (fileSize > MAX_JS_PARSE_BYTES) {
        throw new Error('Arquivo de texto muito grande (limite de 25 MB).');
      }
      const content = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      return { title, content: content.trim(), format: 'txt' };
    }

    if (lower.endsWith('.pdf')) {
      // On iOS, use Apple PDFKit natively on a background thread (instant even for large Canva PDFs)
      if (Platform.OS === 'ios' && NativePdfExtractor?.extractText) {
        const nativeText = await NativePdfExtractor.extractText(asset.uri);
        if (nativeText && nativeText.trim()) {
          return { title, content: nativeText.trim(), format: 'pdf' };
        }
        throw new Error(
          'Este PDF não contém texto selecionável (pode ser apenas imagens). Tente exportar como DOCX ou copiar e colar o texto.'
        );
      }

      if (fileSize > MAX_JS_PARSE_BYTES) {
        throw new Error('Arquivo PDF muito grande para leitura em memória (limite de 25 MB).');
      }
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const bytes = decodeBase64ToBytes(base64);
      const content = extractTextFromPdfBytes(bytes);
      return { title, content, format: 'pdf' };
    }

    if (fileSize > MAX_JS_PARSE_BYTES) {
      throw new Error('Arquivo muito grande para importação (limite de 25 MB).');
    }

    const base64 = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const bytes = decodeBase64ToBytes(base64);

    if (lower.endsWith('.docx')) {
      const content = extractTextFromDocxBytes(bytes);
      return { title, content, format: 'docx' };
    }

    // Fallback: attempt UTF-8 read for unknown text-like extensions
    const fallbackText = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    if (fallbackText.trim()) {
      return { title, content: fallbackText.trim(), format: 'txt' };
    }

    throw new Error('Formato não suportado. Use arquivos TXT, PDF ou DOCX.');
  } finally {
    // Clean up temporary cache copy created by copyToCacheDirectory
    if (
      FileSystem.cacheDirectory &&
      asset.uri.startsWith(FileSystem.cacheDirectory)
    ) {
      void FileSystem.deleteAsync(asset.uri, { idempotent: true }).catch(() => {});
    }
  }
}
