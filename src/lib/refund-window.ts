export const REFUND_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export function getRefundWindow() {
    const now = new Date();
    return {now, cutoff: new Date(now.getTime() - REFUND_WINDOW_MS)};
}
