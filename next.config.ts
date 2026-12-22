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
        source: "/master-data/unit-kerja",
        destination: "/master-data/periode",
        permanent: true,
      },
      {
        source: "/modul/unit-kerja",
        destination: "/master-data/periode",
        permanent: true,
      },
      {
        source: "/modul/shift-kerja",
        destination: "/master-data/shift-kerja",
        permanent: true,
      },
      ...["/modul", "/manajemen-absensi", "/attendance-management"].flatMap((path) => [
        {
          source: `${path}/koreksi-absensi`,
          destination: "/attendance-management/attendance-correction",
          permanent: true,
        },
        {
          source: `${path}/izin-lembur`,
          destination: "/attendance-management/leave-and-overtime",
          permanent: true,
        },
      ]),
      {
        source: "/modul/import-face-id",
        destination: "/attendance-management/import-face-id",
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
