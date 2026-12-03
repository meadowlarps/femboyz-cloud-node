// ShareX custom uploader config for POST /api/v2/direct (schema/frontend_direct_upload.md),
// served at GET /api/v2/direct/sharex.sxcu. {json:…} syntax needs ShareX 15 or newer.

export function sharexConfig(base_url: string, site_name: string) {
    return {
        Version: "15.0.0",
        Name: site_name,
        DestinationType: "ImageUploader, FileUploader",
        RequestMethod: "POST",
        RequestURL: new URL("/api/v2/direct", base_url).toString(),
        Body: "MultipartFormData",
        FileFormName: "file",
        URL: "{json:url}",
        ThumbnailURL: "{json:raw_url}",
        ErrorMessage: "{json:error}"
    }
}

/** A download name from the site name: "femboyz.cloud" → "femboyz.cloud.sxcu". */
export function sharexFilename(site_name: string): string {
    const slug = site_name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^[-.]+|[-.]+$/g, "")
    return `${slug || "uploader"}.sxcu`
}
