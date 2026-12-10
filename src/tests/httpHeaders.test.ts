import { describe, expect, test } from "vitest"
import { validateHeaderValue } from "node:http"
import { attachmentContentDisposition, ifNoneMatchMatches, ifRangeMatches, inlineContentDisposition, parseByteRange, strongEtag } from "../httpHeaders.js"

describe("inlineContentDisposition", () => {
    test("formats an ASCII filename", () => {
        expect(inlineContentDisposition("video.mp4"))
            .toBe("inline; filename=\"video.mp4\"; filename*=UTF-8''video.mp4")
    })

    test("keeps Unicode out of the raw header and encodes it as UTF-8", () => {
        expect(inlineContentDisposition("résumé 🎬.mp4"))
            .toBe("inline; filename=\"r_sum_ _.mp4\"; filename*=UTF-8''r%C3%A9sum%C3%A9%20%F0%9F%8E%AC.mp4")
    })

    test("neutralizes control characters and path separators", () => {
        const value = inlineContentDisposition("clips\\bad\r\nInjected: yes.mp4")

        expect(value).toBe("inline; filename=\"clips_bad__Injected: yes.mp4\"; filename*=UTF-8''clips_bad__Injected%3A%20yes.mp4")
        expect(value).not.toMatch(/[\r\n]/)
    })

    test("escapes quotes in the fallback filename", () => {
        expect(inlineContentDisposition('my "video".mp4'))
            .toBe("inline; filename=\"my \\\"video\\\".mp4\"; filename*=UTF-8''my%20%22video%22.mp4")
    })

    test("always produces a value accepted by Node's HTTP implementation", () => {
        const problematicNames = ["line\nbreak.mp4", "фильм.mp4", "emoji-🎬.mp4", "broken-\ud800.mp4"]

        for (const filename of problematicNames) {
            expect(() => validateHeaderValue("Content-Disposition", inlineContentDisposition(filename))).not.toThrow()
        }
    })
})

describe("attachmentContentDisposition", () => {
    test("formats an ASCII filename", () => {
        expect(attachmentContentDisposition("video.mp4"))
            .toBe("attachment; filename=\"video.mp4\"; filename*=UTF-8''video.mp4")
    })

    test("keeps Unicode out of the raw header and encodes it as UTF-8", () => {
        expect(attachmentContentDisposition("résumé 🎬.mp4"))
            .toBe("attachment; filename=\"r_sum_ _.mp4\"; filename*=UTF-8''r%C3%A9sum%C3%A9%20%F0%9F%8E%AC.mp4")
    })

    test("sanitizes exactly like the inline variant", () => {
        const filename = "clips\\bad\r\nInjected: yes.mp4"

        expect(attachmentContentDisposition(filename))
            .toBe(inlineContentDisposition(filename).replace(/^inline;/, "attachment;"))
    })

    test("always produces a value accepted by Node's HTTP implementation", () => {
        const problematicNames = ["line\nbreak.mp4", "фильм.mp4", "emoji-🎬.mp4", "broken-\ud800.mp4"]

        for (const filename of problematicNames) {
            expect(() => validateHeaderValue("Content-Disposition", attachmentContentDisposition(filename))).not.toThrow()
        }
    })
})

describe("parseByteRange", () => {
    test("returns no range when the header is absent", () => {
        expect(parseByteRange(undefined, 1000)).toBeUndefined()
    })

    test("parses closed, open-ended, and suffix ranges", () => {
        expect(parseByteRange("bytes=100-199", 1000)).toEqual({ start: 100, end: 199 })
        expect(parseByteRange("bytes=100-", 1000)).toEqual({ start: 100, end: 999 })
        expect(parseByteRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 })
    })

    test("clamps ranges to the file boundaries", () => {
        expect(parseByteRange("bytes=900-1200", 1000)).toEqual({ start: 900, end: 999 })
        expect(parseByteRange("bytes=-1200", 1000)).toEqual({ start: 0, end: 999 })
    })

    test.each([
        ["bytes=", 1000],
        ["bytes=-", 1000],
        ["bytes=-0", 1000],
        ["bytes=200-100", 1000],
        ["bytes=1000-", 1000],
        ["bytes=0-1,4-5", 1000],
        ["items=0-10", 1000],
        ["bytes=0-0", 0]
    ])("rejects invalid or unsatisfiable range %s", (header, size) => {
        expect(() => parseByteRange(header, size)).toThrow(RangeError)
    })
})

describe("ETag and conditional request helpers", () => {
    test("strongEtag returns a quoted, deterministic, opaque strong entity-tag", () => {
        const tag = strongEtag("file:123XABCD:0:secret-hash")
        expect(tag).toMatch(/^"[A-Za-z0-9_-]{27}"$/)
        expect(tag).toBe(strongEtag("file:123XABCD:0:secret-hash"))
        expect(tag).not.toContain("secret-hash")
        expect(tag).not.toBe(strongEtag("file:999XABCD:0:secret-hash"))
    })

    test("ifNoneMatchMatches supports exact, weak, comma-separated, and wildcard headers", () => {
        const etag = '"abc123"'
        expect(ifNoneMatchMatches(undefined, etag)).toBe(false)
        expect(ifNoneMatchMatches("", etag)).toBe(false)
        expect(ifNoneMatchMatches("*", etag)).toBe(true)
        expect(ifNoneMatchMatches('"abc123"', etag)).toBe(true)
        expect(ifNoneMatchMatches('W/"abc123"', etag)).toBe(true)
        expect(ifNoneMatchMatches('"other", W/"abc123", "third"', etag)).toBe(true)
        expect(ifNoneMatchMatches(['"first"', '"abc123"'], etag)).toBe(true)
        expect(ifNoneMatchMatches('"different"', etag)).toBe(false)
    })

    test("ifRangeMatches uses strong comparison and defaults to true when absent", () => {
        const etag = '"abc123"'
        expect(ifRangeMatches(undefined, etag)).toBe(true)
        expect(ifRangeMatches('"abc123"', etag)).toBe(true)
        expect(ifRangeMatches('W/"abc123"', etag)).toBe(false)
        expect(ifRangeMatches('"other"', etag)).toBe(false)
        expect(ifRangeMatches("Wed, 21 Oct 2015 07:28:00 GMT", etag)).toBe(false)
    })
})
