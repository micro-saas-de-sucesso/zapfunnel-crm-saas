import { Shell } from "@/components/shell/shell"
type Props = Omit<React.ComponentProps<typeof Shell>, "area">
export const AppShell = (p: Props) => <Shell area="painel" {...p} />
