import type { NextConfig } from "next";
import { HOME_SHOP_SLUG } from "./src/lib/shops/home";

const home = `/${HOME_SHOP_SLUG}`;

const nextConfig: NextConfig = {
  // Links viejos con el slug → URL limpia (temporal, para no quedar cacheado en navegadores).
  async redirects() {
    return [
      { source: home, destination: "/", permanent: false },
      { source: `${home}/admin`, destination: "/admin", permanent: false },
    ];
  },
  // La raíz sirve el local principal sin cambiar la URL. Las demás rutas /[slug] siguen andando.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: home },
        { source: "/admin", destination: `${home}/admin` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
