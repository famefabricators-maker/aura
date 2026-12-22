// Aura — ikony programów na macOS (JXA). Uruchamiane: osascript -l JavaScript icons-mac.js <ścieżka.app> [...]
// Dla każdej ścieżki jeden wiersz: PNG 96×96 w base64 albo pusty wiersz, gdy się nie udało.
ObjC.import('AppKit');
function run(argv) {
  const N = 96, ws = $.NSWorkspace.sharedWorkspace, out = [];
  for (const p of argv) {
    try {
      const img = ws.iconForFile($(p));
      const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null, N, N, 8, 4, true, false, $('NSDeviceRGBColorSpace'), 0, 0);
      $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
      img.drawInRectFromRectOperationFraction($.NSMakeRect(0, 0, N, N), $.NSMakeRect(0, 0, 0, 0), 2, 1);
      $.NSGraphicsContext.currentContext.flushGraphics;
      out.push(ObjC.unwrap(rep.representationUsingTypeProperties(4, $.NSDictionary.dictionary).base64EncodedStringWithOptions(0)) || '');
    } catch (e) { out.push(''); }
  }
  return out.join('\n');
}
