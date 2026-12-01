const backend = process.env.HORARY_API_ORIGIN || "http://127.0.0.1:8181";

export default {
  poweredByHeader: false,
  async rewrites() {
    const legacy = ["/horary", "/birth-chart", "/compatibility", "/site.css", "/site.js", "/observatory.js", "/universe.js", "/chamber.js"];
    return {fallback: [
      {source: "/api/:path*", destination: backend + "/api/:path*"},
      {source: "/health", destination: backend + "/health"},
      ...legacy.map(source => ({source, destination: backend + source})),
    ]};
  },
};
