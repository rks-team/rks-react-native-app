import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

/**
 * Build an .xlsx from rows and open the share sheet (T4.6, T4.7; flows §12.5, §12.6).
 * Column order follows the keys of the first row.
 */
export async function shareExcel(
  fileName: string,
  sheetName: string,
  rows: Record<string, string | number>[],
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(new Uint8Array(bytes));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: fileName,
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });
}
