# MIME Types — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
```
type / subtype + suffix ; parameter
application / problem + json ; charset=utf-8
```

## Evidence, weakest to strongest
extension → declared `Content-Type` → signature → decoding it successfully → re-encoding it yourself

## Signatures worth knowing
| Format | First bytes |
|---|---|
| PNG | `89 50 4E 47` |
| JPEG | `FF D8 FF` |
| GIF | `GIF8` |
| PDF | `%PDF-` |
| ZIP, DOCX, XLSX, JAR | `PK 03 04` |
| WebP | `RIFF` …, then `WEBP` at byte 8 |

## What trips people up
- JavaScript is `text/javascript`, not `application/javascript`.
- `.docx` is a ZIP file.
- Text formats cannot be detected by signature.
- A missing charset on HTML causes `cafÃ©`.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
