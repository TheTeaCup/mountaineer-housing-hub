import SEO from "@/components/seo";
import { useAccount } from "@/components/ui/account-provider";
import { useAuth } from "@/components/ui/auth-provider";
import BackLink from "@/components/ui/back-link";
import FormInput from "@/components/ui/form-input";
import FormSelect from "@/components/ui/form-select";
import PaginationControls from "@/components/ui/pagination-controls";
import SignInRequired from "@/components/ui/sign-in-required";
import { accountRequest } from "@/utils/api/account";
import {
  Box,
  Button,
  Container,
  Flex,
  Heading,
  SimpleGrid,
  Stack,
  Table,
  Text,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { useEffect, useState } from "react";

interface ListingAnalytics {
  id: number;
  name: string;
  slug: string;
  status: string;
  views: number;
  property_website_clicks?: number;
  agency_website_clicks?: number;
  phone_taps?: number;
}

const PAGE_SIZE = 10;
const number = new Intl.NumberFormat("en-US");
const actions = [
  { key: "property_website_clicks", label: "Property website clicks" },
  { key: "agency_website_clicks", label: "Agency website clicks" },
  { key: "phone_taps", label: "Phone taps" },
] as const;

function AnalyticsReport({ days }: { days: string }) {
  const [rows, setRows] = useState<ListingAnalytics[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    accountRequest<ListingAnalytics[]>(`/account/analytics?days=${days}`)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [days, attempt]);

  if (error) {
    return (
      <Stack align="start">
        <Text role="alert">Listing analytics are temporarily unavailable.</Text>
        <Button
          variant="outline"
          onClick={() => {
            setError(false);
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </Button>
      </Stack>
    );
  }
  if (!rows) return <Text role="status">Loading listing analytics…</Text>;
  if (rows.length === 0)
    return <Text>There are no listings available to your account.</Text>;

  const query = search.trim().toLowerCase();
  const matchingRows = rows.filter((row) =>
    row.name.toLowerCase().includes(query),
  );
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(matchingRows.length / PAGE_SIZE)),
  );
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageRows = matchingRows.slice(start, start + PAGE_SIZE);
  const totalViews = rows.reduce((sum, row) => sum + row.views, 0);
  const maxViews = Math.max(1, rows[0].views);
  const panel = {
    borderWidth: "1px",
    borderColor: "var(--site-border)",
    borderRadius: "xl",
    bg: "var(--site-surface)",
  };

  return (
    <Stack gap={6}>
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
        {[
          ["Listing views", totalViews],
          ...actions.map(({ key, label }) => [
            label,
            rows.reduce((sum, row) => sum + (row[key] ?? 0), 0),
          ]),
        ].map(([label, value]) => (
          <Box key={label} {...panel} p={5}>
            <Text color="var(--site-muted)">{label}</Text>
            <Text fontSize="3xl" fontWeight="bold">
              {number.format(Number(value))}
            </Text>
          </Box>
        ))}
      </SimpleGrid>
      <Box {...panel} overflow="hidden">
        <Heading as="h2" size="md" px={5} pt={5} pb={2}>
          Activity by listing
        </Heading>
        <Text px={5} pb={3} fontSize="sm" color="var(--site-muted)">
          {number.format(rows.filter((row) => row.views > 0).length)} of{" "}
          {number.format(rows.length)} listings had views in this period.
        </Text>
        <Stack px={5} pb={4} gap={2}>
          <FormInput
            type="search"
            aria-label="Search by listing name"
            placeholder="Search by listing name"
            maxW="sm"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <Text role="status" fontSize="sm" color="var(--site-muted)">
            {pageRows.length
              ? `Showing ${number.format(start + 1)}–${number.format(start + pageRows.length)} of ${number.format(matchingRows.length)} listings`
              : "No listings match your search."}
          </Text>
        </Stack>
        {pageRows.length > 0 && (
          <Table.ScrollArea>
            <Table.Root minW="760px">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader scope="col">Listing</Table.ColumnHeader>
                  <Table.ColumnHeader scope="col">Status</Table.ColumnHeader>
                  <Table.ColumnHeader scope="col" textAlign="end">
                    Views
                  </Table.ColumnHeader>
                  {actions.map(({ key, label }) => (
                    <Table.ColumnHeader key={key} scope="col" textAlign="end">
                      {label}
                    </Table.ColumnHeader>
                  ))}
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {pageRows.map((row) => (
                  <Table.Row key={row.id}>
                    <Table.Cell>
                      {row.status === "published" ? (
                        <NextLink
                          href={`/properties/${encodeURIComponent(row.slug)}`}
                        >
                          {row.name}
                        </NextLink>
                      ) : (
                        row.name
                      )}
                    </Table.Cell>
                    <Table.Cell textTransform="capitalize">
                      {row.status}
                    </Table.Cell>
                    <Table.Cell
                      textAlign="end"
                      fontVariantNumeric="tabular-nums"
                    >
                      {number.format(row.views)}
                      <Box aria-hidden="true" mt={1} ml="auto" maxW="120px">
                        <Box
                          h="3px"
                          borderRadius="full"
                          bg="#ffc72c"
                          w={`${(row.views / maxViews) * 100}%`}
                        />
                      </Box>
                    </Table.Cell>
                    {actions.map(({ key }) => (
                      <Table.Cell
                        key={key}
                        textAlign="end"
                        fontVariantNumeric="tabular-nums"
                      >
                        {number.format(row[key] ?? 0)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Table.ScrollArea>
        )}
        <PaginationControls
          page={currentPage}
          total={matchingRows.length}
          pageSize={PAGE_SIZE}
          label="Listing analytics"
          onPageChange={setPage}
        />
      </Box>
    </Stack>
  );
}

export default function AnalyticsPage() {
  const { session, loading } = useAuth();
  const { profile } = useAccount();
  const [days, setDays] = useState("30");
  const isStaff = profile?.role === "staff";

  return (
    <Box flex="1" bg="var(--site-bg)" color="var(--site-fg)">
      <SEO title="Listing analytics" noIndex />
      <Container maxW="1100px" py={10}>
        {loading ? (
          <Text role="status">Checking your session…</Text>
        ) : !session ? (
          <SignInRequired
            title="Sign in to view listing analytics"
            description="Use your staff or property manager account to see listing activity."
          />
        ) : (
          <Stack gap={6}>
            <BackLink href={isStaff ? "/staff" : "/account"}>
              {isStaff ? "Staff Dashboard" : "My Account"}
            </BackLink>
            <Flex
              justify="space-between"
              align={{ base: "start", md: "end" }}
              direction={{ base: "column", md: "row" }}
              gap={4}
            >
              <Box>
                <Heading as="h1" size="2xl" mb={2}>
                  Listing analytics
                </Heading>
                <Text color="var(--site-muted)">
                  Views, website clicks, and phone taps come from listing detail
                  pages and include repeat activity. Phone taps count clicks on
                  the contact number. Date ranges include today in UTC.
                </Text>
              </Box>
              <Box w={{ base: "100%", md: "190px" }} flexShrink={0}>
                <FormSelect
                  label="Date range"
                  value={days}
                  onValueChange={setDays}
                  options={[
                    { value: "7", label: "Last 7 days" },
                    { value: "30", label: "Last 30 days" },
                    { value: "90", label: "Last 90 days" },
                  ]}
                />
              </Box>
            </Flex>
            <AnalyticsReport key={`${session.user.id}-${days}`} days={days} />
          </Stack>
        )}
      </Container>
    </Box>
  );
}
