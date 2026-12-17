import { createModulePlaceholder } from "@/views/module-placeholder";

const route = createModulePlaceholder("attendance-management", "import-face-id");

export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
