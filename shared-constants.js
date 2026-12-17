// @ts-check
(function () {
  "use strict";

  /**
   * Constants shared between the browser client and the Cloudflare Worker.
   * The Worker keeps its own copy (separate Wrangler deploy); drift between
   * the two copies is caught by tests/shared-constants.test.cjs.
   * Change a value here only together with worker/src/index.js.
   */

  /** Alphabet for 12-char sync codes. No ambiguous chars (0/O, 1/I). */
  const SYNC_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const SYNC_CODE_LENGTH = 12;
  const SYNC_CODE_REGEX = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/;

  /** Problem-report type ids. UI labels live in app.js PROBLEM_TYPES. */
  const PROBLEM_TYPE_IDS = Object.freeze([
    "question_issue",
    "distractor_issue",
    "out_of_material",
  ]);

  const api = {
    SYNC_ALPHABET,
    SYNC_CODE_LENGTH,
    SYNC_CODE_REGEX,
    PROBLEM_TYPE_IDS,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.ExamSharedConstants = api;
})();
