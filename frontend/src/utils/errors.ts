/**
 * Helper to extract user-friendly error messages including field validation details.
 */
export const getErrorMessage = (err: any, fallback = 'An unexpected error occurred.'): string => {
  const errorObj = err?.response?.data?.error;
  if (!errorObj) return err?.message || fallback;

  if (Array.isArray(errorObj.details) && errorObj.details.length > 0) {
    const detailMsgs = errorObj.details
      .map((d: any) => d.message || `${d.field}: invalid`)
      .join(' • ');
    return `${errorObj.message} (${detailMsgs})`;
  }

  return errorObj.message || fallback;
};
