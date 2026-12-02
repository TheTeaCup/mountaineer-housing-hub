import type { Property } from "@/types/properties";
import {
  Box,
  Combobox,
  Portal,
  Text,
  createListCollection,
} from "@chakra-ui/react";
import { useMemo, useState } from "react";
import { FiChevronDown } from "react-icons/fi";

export default function CompareSelect({
  index,
  value,
  properties,
  selectedSlugs,
  onChange,
}: {
  index: number;
  value: string;
  properties: Property[];
  selectedSlugs: string[];
  onChange: (slug: string) => void;
}) {
  const [search, setSearch] = useState("");
  const collection = useMemo(
    () =>
      createListCollection({
        items: properties
          .filter((property) =>
            [property.name, property.address, property.agency?.name].some(
              (text) =>
                text?.toLowerCase().includes(search.trim().toLowerCase()),
            ),
          )
          .map((property) => ({
            label: property.name,
            value: property.slug,
            address: property.address,
            disabled:
              property.slug !== value && selectedSlugs.includes(property.slug),
          })),
      }),
    [properties, search, value, selectedSlugs],
  );

  return (
    <Combobox.Root
      collection={collection}
      value={value ? [value] : []}
      onValueChange={(details) => {
        onChange(details.value[0] || "");
        setSearch("");
      }}
      onInputValueChange={(details) => setSearch(details.inputValue)}
      onOpenChange={() => setSearch("")}
      openOnClick
      selectionBehavior="replace"
      positioning={{ sameWidth: true }}
    >
      <Combobox.Label fontSize="sm" fontWeight="semibold" mb={2}>
        Apartment {index + 1}
      </Combobox.Label>
      <Combobox.Control>
        <Combobox.Input
          placeholder="Search properties"
          autoComplete="off"
          minH="52px"
          px={4}
          pe={10}
          borderRadius="xl"
          borderColor="var(--site-border)"
          bg="var(--site-control)"
          color="var(--site-heading)"
          cursor="text"
          textAlign="start"
          transition="background 0.15s, border-color 0.15s"
          _hover={{
            bg: "var(--site-control-hover)",
            borderColor: "var(--site-accent-fg)",
          }}
          _open={{ borderColor: "var(--site-accent-fg)" }}
          _focusVisible={{
            outline: "2px solid var(--site-accent-fg)",
            outlineOffset: "2px",
          }}
        />
        <Combobox.IndicatorGroup pe={4} color="var(--site-accent-fg)">
          <Combobox.Trigger
            aria-label={`Show properties for apartment ${index + 1}`}
            cursor="pointer"
          >
            <FiChevronDown aria-hidden="true" />
          </Combobox.Trigger>
        </Combobox.IndicatorGroup>
      </Combobox.Control>
      <Portal>
        <Combobox.Positioner zIndex={1500}>
          <Combobox.Content
            p={1.5}
            maxH="340px"
            overflowY="auto"
            borderRadius="xl"
            borderWidth="1px"
            borderColor="var(--site-border)"
            bg="var(--site-surface)"
            color="var(--site-fg)"
            boxShadow="0 16px 40px rgb(0 0 0 / 24%)"
          >
            <Combobox.Empty p={3} fontSize="sm" color="var(--site-muted)">
              No properties match your search.
            </Combobox.Empty>
            {collection.items.map((item) => (
              <Combobox.Item
                key={item.value}
                item={item}
                px={3}
                py={3}
                borderRadius="lg"
                cursor="pointer"
                alignItems="center"
                _highlighted={{ bg: "var(--site-control-hover)" }}
                _selected={{
                  bg: "var(--site-accent-soft)",
                  color: "var(--site-accent-fg)",
                }}
                _disabled={{ opacity: 0.45, cursor: "not-allowed" }}
              >
                <Box flex="1" minW={0}>
                  <Combobox.ItemText fontWeight="semibold">
                    {item.label}
                  </Combobox.ItemText>
                  <Text
                    fontSize="xs"
                    color="var(--site-muted)"
                    mt={0.5}
                    lineClamp={1}
                  >
                    {item.disabled
                      ? "Already in your comparison"
                      : item.address}
                  </Text>
                </Box>
                <Combobox.ItemIndicator color="var(--site-accent-fg)" />
              </Combobox.Item>
            ))}
          </Combobox.Content>
        </Combobox.Positioner>
      </Portal>
    </Combobox.Root>
  );
}
