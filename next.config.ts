import type {NextConfig} from "next";

const enDeveloppement = process.env.NODE_ENV !== "production";

const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${enDeveloppement ? " 'unsafe-eval" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    `connect-src 'self' ${enDeveloppement ? "ws:" : ""}`,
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
    turbopack: {
        rules: {
            "*.css": {
                loaders: ["@tailwindcss/turbopack"],
                as: "*.css",
            },
        },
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