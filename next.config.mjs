/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Product photos are loaded from the main ATYR store.
    remotePatterns: [{ protocol: 'https', hostname: 'www.atyr.ma', pathname: '/assets/**' }],
  },
};

export default nextConfig;
