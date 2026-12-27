import { Shell } from "@/components/shell/shell"
type Props = Omit<React.ComponentProps<typeof Shell>, "area">
export const AdminShell = (p: Props) => <Shell area="admin" {...p} />
