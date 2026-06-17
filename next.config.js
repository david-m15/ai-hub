/** @type {import('next').NextConfig} */
const nextConfig = {
    output: "standalone",

    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "**",
            },
        ],
    },

    experimental: {
        optimizePackageImports: [
            "react-markdown",
            "remark-gfm",
        ],
    },
};

module.exports = nextConfig;