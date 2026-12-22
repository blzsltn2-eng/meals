import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import readerUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { cleanBarcode } from '../lib/barcode'

// This file is only loaded when you scan. By default the library downloads its
// reader from another server; we serve our own copy instead.
prepareZXingModule({ overrides: { locateFile: () => readerUrl } })

/** The product barcode in a picture, or null. */
export async function readBarcode(picture: ImageData): Promise<string | null> {
  // Four matching lines instead of the usual two, for fewer misreads. A scratched code
  // can still give a wrong digit now and then, so the camera also compares pictures.
  const found = await readBarcodes(picture, { formats: ['EAN13', 'EAN8', 'UPCA'], maxNumberOfSymbols: 1, minLineCount: 4 })
  return found[0]?.isValid ? cleanBarcode(found[0].text) : null
}
