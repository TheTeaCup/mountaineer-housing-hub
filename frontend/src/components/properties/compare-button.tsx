import { Button } from "@chakra-ui/react";
import { FiCheck, FiColumns } from "react-icons/fi";
import { useComparison } from "./comparison-provider";

export default function CompareButton({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) {
  const { slugs, setSlugs, ready } = useComparison();
  const selected = slugs.includes(slug);
  const full = slugs.filter(Boolean).length === 3;
  return (
    <Button
      type="button"
      variant="outline"
      position="relative"
      zIndex={1}
      w="100%"
      aria-label={`${selected ? "Remove" : "Add"} ${name} ${selected ? "from" : "to"} comparison`}
      aria-pressed={selected}
      disabled={!ready || (!selected && full)}
      onClick={() => {
        if (selected)
          setSlugs(slugs.map((value) => (value === slug ? "" : value)));
        else if (!full) {
          const next = [...slugs];
          next[next.indexOf("")] = slug;
          setSlugs(next);
        }
      }}
    >
      {selected ? (
        <FiCheck aria-hidden="true" />
      ) : (
        <FiColumns aria-hidden="true" />
      )}
      {selected
        ? "Added to comparison"
        : full
          ? "Comparison full (3/3)"
          : "Add to comparison"}
    </Button>
  );
}
