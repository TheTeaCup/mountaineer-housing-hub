import { Button } from "@chakra-ui/react";
import NextLink from "next/link";
import type { ReactNode } from "react";
import { FiArrowLeft } from "react-icons/fi";

export default function BackLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
      borderRadius="full"
      px={4}
      minH="36px"
      borderColor="var(--site-border)"
      bg="var(--site-surface)"
      _hover={{
        borderColor: "var(--site-accent-fg)",
        bg: "var(--site-control-hover)",
      }}
    >
      <NextLink href={href}>
        <FiArrowLeft aria-hidden="true" />
        {children}
      </NextLink>
    </Button>
  );
}
