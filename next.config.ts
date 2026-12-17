import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  redirects() {
    return [
      {
        source: "/modul/karyawan",
        destination: "/master-data/employees",
        permanent: true,
      },
      {
        source: "/master-data/karyawan",
        destination: "/master-data/employees",
        permanent: true,
      },
      {
        source: "/modul/:slug(unit-kerja|shift-kerja)",
        destination: "/master-data/:slug",
        permanent: true,
      },
      {
        source: "/modul/:slug(import-face-id|koreksi-absensi|izin-lembur)",
        destination: "/attendance-management/:slug",
        permanent: true,
      },
      {
        source: "/manajemen-absensi/:slug",
        destination: "/attendance-management/:slug",
        permanent: true,
      },
      {
        source: "/modul/:slug(penggajian|proses-penggajian|riwayat-penggajian|slip-gaji)",
        destination: "/payroll-management/:slug",
        permanent: true,
      },
      {
        source: "/manajemen-penggajian/:slug",
        destination: "/payroll-management/:slug",
        permanent: true,
      },
      {
        source: "/modul/:slug(laporan|pengaturan)",
        destination: "/other/:slug",
        permanent: true,
      },
      {
        source: "/lainnya/:slug",
        destination: "/other/:slug",
        permanent: true,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
