import FavoriteButton from "@/components/properties/favorite-button";
import ReviewPhotoGrid from "@/components/properties/review-photo-grid";
import SEO from "@/components/seo";
import SubmissionHistory from "@/components/submissions/submission-history";
import { useAccount } from "@/components/ui/account-provider";
import { useAuth } from "@/components/ui/auth-provider";
import FormSelect from "@/components/ui/form-select";
import PaginationControls from "@/components/ui/pagination-controls";
import ProfileCustomization from "@/components/ui/profile-customization";
import { notifyError, notifySuccess } from "@/components/ui/toaster";
import WelcomeGuide from "@/components/ui/welcome-guide";
import { accountRequest, type MyReview } from "@/utils/api/account";
import {
  Box,
  Button,
  ClientOnly,
  Container,
  Flex,
  Heading,
  Input,
  NativeSelect,
  Skeleton,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { useTheme } from "next-themes";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

const ACCOUNT_PAGE_SIZE = 5;

function AppearanceSetting() {
  const { theme, setTheme } = useTheme();

  return (
    <Box mt={5} maxW="14rem">
      <ClientOnly fallback={<Skeleton h="72px" />}>
        <FormSelect
          label="Appearance"
          value={theme ?? "system"}
          onValueChange={setTheme}
          options={[
            { value: "system", label: "System default" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </ClientOnly>
    </Box>
  );
}

function ReviewEditor({
  review,
  refresh,
  canEdit,
}: {
  review: MyReview;
  refresh: () => Promise<void>;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(review.body);
  const [rating, setRating] = useState(review.rating);
  const [deleting, setDeleting] = useState(false);
  const [pending, setPending] = useState(false);
  async function mutate(method: string) {
    setPending(true);
    try {
      await accountRequest(
        `/account/reviews/${review.id}`,
        method,
        method === "PATCH" ? { rating, body } : undefined,
      );
      notifySuccess(
        method === "DELETE" ? "Review deleted" : "Review updated",
        method === "PATCH"
          ? "Your edits have been sent to staff for approval."
          : undefined,
      );
      await refresh();
      setEditing(false);
    } catch (err) {
      notifyError("Could not update review", err);
    } finally {
      setPending(false);
    }
  }
  return (
    <Box
      borderWidth="1px"
      borderColor="var(--site-border)"
      p={5}
      borderRadius="lg"
    >
      <NextLink href={`/properties/${review.slug}`}>
        <Heading as="h3" size="md">
          {review.name}
        </Heading>
      </NextLink>
      <Text color="var(--site-muted)" my={2}>
        {review.rating}/5 · {review.status}
      </Text>
      {editing ? (
        <Stack gap={3}>
          <NativeSelect.Root>
            <NativeSelect.Field
              aria-label="Review rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  {value}/5
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator color="var(--site-muted)" />
          </NativeSelect.Root>
          <Textarea
            aria-label="Review text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={10000}
          />
          <Text fontSize="sm">
            Saving edits sends this review back to staff for approval.
          </Text>
          <Button loading={pending} onClick={() => mutate("PATCH")}>
            Save changes
          </Button>
          <Button variant="outline" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </Stack>
      ) : (
        <>
          <Text whiteSpace="pre-wrap">{review.body}</Text>
          <ReviewPhotoGrid photos={review.photos} />
          <Flex gap={3} mt={3}>
            {canEdit && (
              <Button
                variant="outline"
                onClick={() => {
                  setBody(review.body);
                  setRating(review.rating);
                  setEditing(true);
                }}
              >
                Edit
              </Button>
            )}
            <Button variant="outline" onClick={() => setDeleting(true)}>
              Delete
            </Button>
          </Flex>
        </>
      )}
      {deleting && (
        <Box mt={3}>
          <Text>Delete this review permanently?</Text>
          <Button
            loading={pending}
            colorPalette="red"
            onClick={() => mutate("DELETE")}
          >
            Confirm deletion
          </Button>
          <Button variant="ghost" onClick={() => setDeleting(false)}>
            Keep review
          </Button>
        </Box>
      )}
    </Box>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { session, loading, logout } = useAuth();
  const { favorites, profile, error: accountError } = useAccount();
  const [reviews, setReviews] = useState<MyReview[]>([]);
  const [managedProperties, setManagedProperties] = useState<
    { id: number; name: string; slug: string; status: string }[]
  >([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [favoritePage, setFavoritePage] = useState(1);
  const [managedPage, setManagedPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const refreshReviews = async () =>
    setReviews(await accountRequest<MyReview[]>("/account/reviews"));
  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      accountRequest<MyReview[]>("/account/reviews"),
      accountRequest<
        { id: number; name: string; slug: string; status: string }[]
      >("/account/managed-properties"),
    ])
      .then(([reviewData, propertyData]) => {
        if (active) {
          setReviews(reviewData);
          setManagedProperties(propertyData);
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);
  const currentFavoritePage = Math.min(
    favoritePage,
    Math.max(1, Math.ceil(favorites.length / ACCOUNT_PAGE_SIZE)),
  );
  const currentManagedPage = Math.min(
    managedPage,
    Math.max(1, Math.ceil(managedProperties.length / ACCOUNT_PAGE_SIZE)),
  );
  const currentReviewPage = Math.min(
    reviewPage,
    Math.max(1, Math.ceil(reviews.length / ACCOUNT_PAGE_SIZE)),
  );
  const paginatedFavorites = favorites.slice(
    (currentFavoritePage - 1) * ACCOUNT_PAGE_SIZE,
    currentFavoritePage * ACCOUNT_PAGE_SIZE,
  );
  const paginatedManagedProperties = managedProperties.slice(
    (currentManagedPage - 1) * ACCOUNT_PAGE_SIZE,
    currentManagedPage * ACCOUNT_PAGE_SIZE,
  );
  const paginatedReviews = reviews.slice(
    (currentReviewPage - 1) * ACCOUNT_PAGE_SIZE,
    currentReviewPage * ACCOUNT_PAGE_SIZE,
  );
  const panel = {
    bg: "var(--site-surface)",
    p: 6,
    borderRadius: "xl",
    borderWidth: "1px",
    borderColor: "var(--site-border)",
  };
  return (
    <>
      <SEO title="My Account" noIndex />
      <Box bg="var(--site-bg)" color="var(--site-fg)" flex="1">
        <Container maxW="950px" py={10}>
          <Heading as="h1" mb={6}>
            My Account
          </Heading>
          {loading ? (
            <Text role="status">Loading your account…</Text>
          ) : !session ? (
            <Text>
              <NextLink href="/auth/login">Sign in</NextLink> to view your saved
              apartments and reviews.
            </Text>
          ) : (
            <Stack gap={7}>
              <Text>
                Your favorites and account details are private. Published
                reviews display your public username.
              </Text>
              {(error || accountError) && (
                <Text role="alert" color="fg.error">
                  {error || accountError}
                </Text>
              )}

              <Box {...panel}>
                <Heading as="h2" size="lg" mb={4}>
                  Saved apartments
                </Heading>
                {favorites.length ? (
                  <Stack gap={4}>
                    {paginatedFavorites.map((favorite) => (
                      <Box key={favorite.slug}>
                        <NextLink href={`/properties/${favorite.slug}`}>
                          {favorite.name}
                        </NextLink>
                        {favorite.status !== "published" && (
                          <Text>Currently unavailable</Text>
                        )}
                        <FavoriteButton slug={favorite.slug} />
                      </Box>
                    ))}
                    <PaginationControls
                      page={currentFavoritePage}
                      total={favorites.length}
                      pageSize={ACCOUNT_PAGE_SIZE}
                      label="Saved apartments"
                      onPageChange={setFavoritePage}
                    />
                  </Stack>
                ) : (
                  <Text>
                    No saved apartments yet.{" "}
                    <NextLink href="/properties">Browse apartments</NextLink> to
                    save your favorites.
                  </Text>
                )}
              </Box>
              {(managedProperties.length > 0 || profile?.role === "staff") && (
                <Button asChild variant="outline" alignSelf="start">
                  <NextLink href="/account/analytics">
                    Listing analytics
                  </NextLink>
                </Button>
              )}
              {managedProperties.length > 0 && (
                <Box {...panel}>
                  <Heading as="h2" size="lg" mb={2}>
                    Properties I manage
                  </Heading>
                  <Text color="var(--site-muted)" mb={4}>
                    Staff granted you access to maintain these listings.
                  </Text>
                  <Stack gap={3}>
                    {paginatedManagedProperties.map((property) => (
                      <Box key={property.id}>
                        <NextLink href={`/account/properties/${property.id}`}>
                          {property.name} — Edit listing →
                        </NextLink>
                        <Text color="var(--site-muted)" fontSize="sm">
                          {property.status}
                        </Text>
                      </Box>
                    ))}
                    <PaginationControls
                      page={currentManagedPage}
                      total={managedProperties.length}
                      pageSize={ACCOUNT_PAGE_SIZE}
                      label="Managed properties"
                      onPageChange={setManagedPage}
                    />
                  </Stack>
                </Box>
              )}
              <Box {...panel}>
                <Heading as="h2" size="lg" mb={4}>
                  My reviews
                </Heading>
                {reviewsLoading ? (
                  <Text>Loading reviews…</Text>
                ) : reviews.length ? (
                  <Stack gap={4}>
                    {paginatedReviews.map((review) => (
                      <ReviewEditor
                        key={review.id}
                        review={review}
                        refresh={refreshReviews}
                        canEdit={profile?.role !== "property_manager"}
                      />
                    ))}
                    <PaginationControls
                      page={currentReviewPage}
                      total={reviews.length}
                      pageSize={ACCOUNT_PAGE_SIZE}
                      label="My reviews"
                      onPageChange={setReviewPage}
                    />
                  </Stack>
                ) : (
                  <Text>
                    No reviews yet.{" "}
                    <NextLink href="/submit">Share your experience</NextLink>.
                  </Text>
                )}
              </Box>
              <SubmissionHistory key={session.user.id} preview />
              <Box {...panel}>
                <Heading as="h2" size="lg" mb={4}>
                  Account settings
                </Heading>
                <Text mb={4}>Private email: {session.user.email}</Text>
                <Box id="profile" scrollMarginTop="24px">
                  <ProfileCustomization />
                </Box>
                <Box mt={5}>
                  <WelcomeGuide replay />
                </Box>
                <AppearanceSetting />
                <Box mt={7}>
                  <Heading as="h3" size="md">
                    Delete account
                  </Heading>
                  <Text my={3}>
                    Permanently deletes your account, favorites, and reviews.
                    Apartment suggestions may remain without your account
                    association. Type DELETE to confirm.
                  </Text>
                  <Input
                    aria-label="Account deletion confirmation"
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                  />
                  <Button
                    mt={3}
                    colorPalette="red"
                    disabled={confirmation !== "DELETE"}
                    loading={pending}
                    onClick={async () => {
                      setPending(true);
                      setError("");
                      try {
                        await accountRequest("/account", "DELETE", {
                          confirmation,
                        });
                        try {
                          await logout();
                        } catch {
                          router.reload();
                        }
                      } catch (err) {
                        notifyError("Could not delete account", err);
                      } finally {
                        setPending(false);
                      }
                    }}
                  >
                    Delete my account
                  </Button>
                </Box>
              </Box>
            </Stack>
          )}
        </Container>
      </Box>
    </>
  );
}
