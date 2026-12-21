import type { Metadata } from "next";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { navigationItems } from "@/components/workspace/navigation";
import styles from "@/components/workspace/workspace.module.css";

type ModulePageProps = { params: Promise<{ slug: string }> };

export function ModulePlaceholder({ item }: { item: { label: string; icon: LucideIcon } }) {
  const Icon = item.icon;
  return (
    <section className={styles.modulePreview}>
      <span className={styles.moduleIcon}><Icon aria-hidden="true" /></span>
      <h1>{item.label}</h1>
      <p>Modul ini masih dalam tahap pengembangan.</p>
      <Link href="/dashboard"><ArrowLeft aria-hidden="true" /> Kembali ke Dashboard</Link>
    </section>
  );
}

export function createModulePlaceholder(section: string, ...implementedSlugs: string[]) {
  const items = navigationItems.filter(
    ({ href, slug }) => href.startsWith(`/${section}/`) && !implementedSlugs.includes(slug),
  );

  return {
    generateStaticParams() {
      return items.map(({ slug }) => ({ slug }));
    },
    async generateMetadata({ params }: ModulePageProps): Promise<Metadata> {
      const { slug } = await params;
      const item = items.find((module) => module.slug === slug);
      return { title: item ? `${item.label} | Avelis` : "Avelis" };
    },
    async Page({ params }: ModulePageProps) {
      const { slug } = await params;
      const item = items.find((module) => module.slug === slug);
      if (!item) notFound();
      return <ModulePlaceholder item={item} />;
    },
  };
}
