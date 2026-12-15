import type {NextConfig} from "next";

const enDeveloppement = process.env.NODE_ENV !== "production";
const clerkKeyPayload = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.split("_")[2] ?? "";
const clerkFrontendHost = Buffer.from(clerkKeyPayload, "base64").toString("utf8").replace(/\$$/, "");
const clerkOrigin = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(clerkFrontendHost)
    ? `https://${clerkFrontendHost}`
    : "";

const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${enDeveloppement ? "'unsafe-eval' " : ""}${clerkOrigin} https://challenges.cloudflare.com https://*.protect.clerk.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://img.clerk.com https://s4.anilist.co",
    "font-src 'self'",
    `connect-src 'self' ${enDeveloppement ? "ws: " : ""}${clerkOrigin} https://*.protect.clerk.com:*`,
    "frame-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "form-action 'self' https://checkout.stripe.com",
    "base-uri 'self'",
    "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
    /* config options here */
    cacheComponents: true,
    partialPrefetching: true,
    poweredByHeader: false,
    async redirects() {
        return [
            {source: "/paiement/succes", destination: "/payment/success", permanent: true},
            {source: "/paiement/cancel", destination: "/payment/cancel", permanent: true},
            {source: "/panier", destination: "/cart", permanent: true},
            {source: "/mes-achats", destination: "/purchases", permanent: true},
            {source: "/mes-achats/remboursements", destination: "/admin/refunds", permanent: true},
            {source: "/purchases/refunds", destination: "/admin/refunds", permanent: true},
            {source: "/purchases/refunds/result", destination: "/admin/refunds/result", permanent: true},
        ];
    },
    async headers() {
        const enTetes = [
            // CSP
            {key: "Content-Security-Policy", value: csp},
            //X-Content-Type
            {key: "X-Content-Type-Options", value: "nosniff"},
            //Referrer-Policy
            {key: "Referrer-Policy", value: "strict-origin-when-cross-origin"},
            //Permissions-Policy
            {key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()"},
            //X-Frame-Options
            {key: "X-Frame-Options", value: "DENY"},
        ];

        if (!enDeveloppement) {
            enTetes.push({key: "Strict-Transport-Security", value: "max-age=63070000; includeSubDomains"})
        }

        return [{source: "/:path*", headers: enTetes}]
    }

};

export default nextConfig;
