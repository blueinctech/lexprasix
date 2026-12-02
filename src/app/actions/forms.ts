"use server";

import { submitForm as submit, type SubmitPayload, type SubmitResult } from "@/forms/server";
import { submitComment, type CommentPayload, type CommentResult } from "@/lib/comments";
import { logger } from "@/lib/security/logger";
import { getRequestContext } from "@/lib/security/request";
import { TURNSTILE_FAILED, verifyTurnstile } from "@/lib/security/turnstile";

// Public form submission. Server Actions check the Origin header against the
// host (CSRF protection); all validation happens in submitForm. Unexpected
// failures (e.g. missing configuration) still give the visitor a clear way to reach us.
export async function submitFormAction(payload: SubmitPayload & { turnstileToken?: string }): Promise<SubmitResult> {
  try {
    const ctx = await getRequestContext();
    if (!(await verifyTurnstile(payload?.turnstileToken, ctx.ip))) return { status: "error", message: TURNSTILE_FAILED };
    return await submit(payload, ctx);
  } catch (err) {
    logger.error("Form submission crashed", { formId: payload?.formId, err });
    return { status: "error", message: "We couldn't send your request just now. Please try again, call us, or email info@lexpraxisng.com." };
  }
}

/** Public comment on a blog post (held for approval). */
export async function submitCommentAction(payload: CommentPayload & { turnstileToken?: string }): Promise<CommentResult> {
  try {
    const ctx = await getRequestContext();
    if (!(await verifyTurnstile(payload?.turnstileToken, ctx.ip))) return { ok: false, error: TURNSTILE_FAILED };
    return await submitComment(payload, ctx);
  } catch (err) {
    logger.error("Comment submission crashed", { err });
    return { ok: false, error: "We couldn't post your comment just now. Please try again later." };
  }
}
