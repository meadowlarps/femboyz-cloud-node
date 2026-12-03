# Direct Upload Protocol

`POST /api/v2/direct` takes one file as `multipart/form-data`. It's meant for ShareX and other screenshot tools, scripts and `curl`, which can't compute the per-file SHA-256 that `POST /api/v2/udstream` needs up front ([frontend_file_upload.md](./frontend_file_upload.md)). The server hashes and sizes the file while streaming it.

## Request

```bash
curl -F "file=@shot.png" https://femboyz.cloud/api/v2/direct
```

| Part | Value |
| :--- | :--- |
| `Content-Type` | `multipart/form-data; boundary=…` |
| `Content-Length` | Required. Reserved against free storage while the upload runs |
| Body | The **first** file part is stored, whatever its field name. Up to 20 text fields before it are allowed and ignored; any further file parts are ignored |

No authentication, like the web uploader. `X-Upload-Token` is **ignored**: the route is for screenshots, so it has its own fixed size cap that no token raises, and it spends no token uses.

The part's `filename` is kept without directories or control characters, cut to 255 characters, and `file` when empty.

### Query

| Param | Default | Meaning |
| :--- | :--- | :--- |
| `public` | `0` | `1`/`true` adds the upload to the public feed. Screenshots are private (unlisted) by default |
| `title` | `""` | Upload title, max `MAX_TITLE_LENGTH_PER_UPLOAD` |

## Size limit

`DIRECT_MAX_FILE_SIZE` bytes (default `20000000`, 20 MB), capped by free storage. It's separate from `MAX_FILE_SIZE`, which only applies to `udstream`.

## Response

`200`:

```json
{
  "id": "123XABCD",
  "type": "album",
  "url": "https://femboyz.cloud/123XABCD",
  "raw_url": "https://femboyz.cloud/123XABCD/0"
}
```

`url` is the upload page (OG tags, so chat apps show a preview); `raw_url` is the file itself. `type` is classified as for `udstream`: images/video → `album`, audio → `playlist`, otherwise `files`.

## Errors

`{ "error": "<readable sentence>" }` ([frontend_errors.md](./frontend_errors.md)):

| Status | `error` | Cause |
| :--- | :--- | :--- |
| 400 | `Missing Content-Length.` | No `Content-Length` (e.g. a chunked body) |
| 400 | `Invalid query. Use public=0\|1 and title=…` / `Title too long (max N).` | Bad query |
| 400 | `No file in the upload.` | Form without a file part |
| 400 | `Upload is below the minimum size.` | File smaller than `MIN_FILE_SIZE` |
| 400 | `Upload was cut off.` | Connection closed mid-upload |
| 413 | `File too large (max X).` | `Content-Length` alone already exceeds the limit (+64 KiB for multipart framing). Sent before the body is read, so a client that writes the whole body before reading may see a reset connection instead (curl reads it) |
| 413 | `"<name>" is too large (max X).` | The file passed the early check but exceeded the limit while streaming |
| 415 | `Send the file as multipart/form-data.` | Any other body type |
| 507 | `Server storage is full.` | |

## ShareX

`GET /api/v2/direct/sharex.sxcu` downloads the uploader config (`src/sharex.ts`), built from `BASE_URL` and `SITE_NAME`. Opening it in ShareX 15+ adds the uploader:

```json
{
  "Version": "15.0.0",
  "Name": "femboyz.cloud",
  "DestinationType": "ImageUploader, FileUploader",
  "RequestMethod": "POST",
  "RequestURL": "https://femboyz.cloud/api/v2/direct",
  "Body": "MultipartFormData",
  "FileFormName": "file",
  "URL": "{json:url}",
  "ThumbnailURL": "{json:raw_url}",
  "ErrorMessage": "{json:error}"
}
```
