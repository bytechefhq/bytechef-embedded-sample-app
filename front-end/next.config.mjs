/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@bytechef/embedded'],
  turbopack: {},

  // The code playgrounds became the Code tab of the Automation and Integration Playgrounds.
  async redirects() {
    return [
      {
        source: '/automation-code-playground',
        destination: '/automation?tab=code',
        permanent: true,
      },
      {
        source: '/integration-code-playground',
        destination: '/integration?tab=code',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
