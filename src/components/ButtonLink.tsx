import { Link, type LinkProps } from "react-router-dom"
import type { VariantProps } from "class-variance-authority"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Enlace con apariencia de botón: conserva el rol de enlace para lectores de pantalla. */
export function ButtonLink({ className, variant, size, ...props }: LinkProps & VariantProps<typeof buttonVariants>) {
  return <Link className={cn(buttonVariants({ variant, size }), "no-underline", className)} {...props} />
}
