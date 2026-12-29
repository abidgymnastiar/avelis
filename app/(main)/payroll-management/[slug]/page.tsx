import { createModulePlaceholder } from "@/views/module-placeholder";

const route = createModulePlaceholder("payroll-management", "penggajian");

export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
