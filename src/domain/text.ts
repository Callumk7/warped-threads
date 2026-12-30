import { z } from "zod";

/** Plain text with at least one visible character. The value is kept exactly as written. */
export const nonBlankTextSchema = z.string().regex(/\S/, "Expected non-blank text");
