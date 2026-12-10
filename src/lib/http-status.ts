export const HttpStatus = {
    OK: 200, // The request succeeded.
    CREATED: 201, // A resource was created.
    NO_CONTENT: 204, // The request succeeded with no response body.

    FOUND: 302, // Temporarily redirect to another URL.
    SEE_OTHER: 303, // Follow the redirect with GET after a POST.
    TEMPORARY_REDIRECT: 307, // Temporarily redirect and preserve the HTTP method.
    PERMANENT_REDIRECT: 308, // Permanently redirect and preserve the HTTP method.

    BAD_REQUEST: 400, // The request is invalid or incomplete.
    UNAUTHORIZED: 401, // Authentication is missing or invalid.
    FORBIDDEN: 403, // Access is denied.
    NOT_FOUND: 404, // The resource could not be found.
    METHOD_NOT_ALLOWED: 405, // The route does not support this HTTP method.
    CONFLICT: 409, // The request conflicts with the current state.
    UNSUPPORTED_MEDIA_TYPE: 415, // The request body format is unsupported.
    UNPROCESSABLE_CONTENT: 422, // The body was understood but failed validation.
    TOO_MANY_REQUESTS: 429, // The client exceeded the request rate limit.

    INTERNAL_SERVER_ERROR: 500, // An unexpected server error occurred.
    BAD_GATEWAY: 502, // An upstream server returned an invalid response.
    SERVICE_UNAVAILABLE: 503, // The service is temporarily unavailable.
    GATEWAY_TIMEOUT: 504, // An upstream server did not respond in time.
} as const;
