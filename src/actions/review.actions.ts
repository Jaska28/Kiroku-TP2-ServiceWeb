"use server";

import prisma from "../lib/prisma";
import { Role } from "@/generated/prisma/enums";
import { getCurrentUser } from "./user.actions";
import { revalidatePath } from "next/cache";
import { createMediaFromAnilist, getMediaById } from "./media.actions";
import {
  premierMessage,
  schemaPagination,
  schemaUuid,
} from "@/src/lib/validation/commun";
import {
  schemaAnilistIds,
  schemaCreerEvaluation,
  schemaEnregistrerNote,
  schemaModifierEvaluation,
  schemaRetirerNote,
} from "@/src/lib/validation/review";

export type SaveRatingResult = {
  success: boolean;
  message: string;
};

export async function getCurrentUserRatings(
  anilistIds: number[],
): Promise<Record<number, number>> {
  const resultat = schemaAnilistIds.safeParse(anilistIds);
  if (!resultat.success) return {};

  const user = await getCurrentUser();

  if (!user || anilistIds.length === 0) {
    return {};
  }

  const reviews = await prisma.review.findMany({
    where: {
      userId: user.userId,
      media: {
        anilistId: { in: resultat.data },
      },
    },
    select: {
      rating: true,
      media: {
        select: { anilistId: true },
      },
    },
  });

  return Object.fromEntries(
    reviews.map((review) => [review.media.anilistId, review.rating]),
  );
}

export async function saveRatingFromCard(
  anilistIdRecu: unknown,
  typeRecu: unknown,
  noteRecue: unknown,
): Promise<SaveRatingResult> {
  const resultat = schemaEnregistrerNote.safeParse({
    anilistId: anilistIdRecu,
    type: typeRecu,
    rating: noteRecue,
  });

  if (!resultat.success) {
    return { success: false, message: premierMessage(resultat.error) };
  }

  const { anilistId, type, rating } = resultat.data;

  const user = await getCurrentUser();

  if (!user) {
    return { success: false, message: "Connecte-toi pour noter ce média." };
  }

  const media = await createMediaFromAnilist(anilistId, "id", type);

  if (!media) {
    return { success: false, message: "Impossible de récupérer ce média." };
  }

  try {
    const existingReview = await prisma.review.findUnique({
      where: {
        userId_mediaId: {
          userId: user.userId,
          mediaId: media.mediaId,
        },
      },
    });

    if (existingReview) {
      await updateReview(existingReview.reviewId, rating, null);
    } else {
      await createReview(media.mediaId, rating, null);
    }

    return { success: true, message: `Note enregistrée : ${rating}/10.` };
  } catch (error) {
    console.error("Impossible d’enregistrer la note:", error);
    return { success: false, message: "Impossible d’enregistrer la note." };
  }
}

export async function deleteRatingFromCard(
  anilistIdRecu: unknown,
): Promise<SaveRatingResult> {
  const resultat = schemaRetirerNote.safeParse({ anilistId: anilistIdRecu });

  if (!resultat.success) {
    return { success: false, message: premierMessage(resultat.error) };
  }

  const { anilistId } = resultat.data;

  try {
    const user = await getCurrentUser();

    if (!user) {
      return { success: false, message: "Connecte-toi pour supprimer ta note." };
    }

    const review = await prisma.review.findFirst({
      where: {
        userId: user.userId,
        media: { anilistId },
      },
      select: { reviewId: true },
    });

    if (review) {
      await deleteReview(review.reviewId);
    }

    revalidatePath("/catalog");
    revalidatePath("/my-lists");
    revalidatePath("/lists/[id]", "page");
    revalidatePath("/media/[id]", "page");

    return { success: true, message: "Ta note a été supprimée." };
  } catch (error) {
    console.error("Impossible de supprimer la note:", error);
    return { success: false, message: "Impossible de supprimer ta note." };
  }
}

export async function createReview(
  mediaId: string,
  rating: number,
  comments: string | null,
) {
  const resultat = schemaCreerEvaluation.safeParse({ mediaId, rating, comments });
  if (!resultat.success) throw new Error(premierMessage(resultat.error));

  // Only authentified user can leave reviews
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Connectez vous pour creer un review!");
  }

  if (rating < 0 || rating > 10) {
    throw new Error("rating not in between 0 and 10!");
  }

  const results = await prisma.$transaction(async (tx) => {
    const existingReview = await tx.review.findUnique({
      where: {
        userId_mediaId: {
          userId: user.userId,
          mediaId,
        },
      },
    });

    // cas 1: review existe deja
    if (existingReview) {
      throw new Error("A review for this media already exists!");
    }

    // cas 2: review n'existe pas
    if (!existingReview) {
      await tx.review.create({
        data: {
          userId: user.userId,
          ...resultat.data,
        },
      });

      return { action: "Ajout Review" };
    }
  });

  revalidatePath("/");
  revalidatePath("/reviews");

  return results;
}

export async function updateReview(
  reviewId: string,
  rating: number,
  comments: string | null,
) {
  const resultat = schemaModifierEvaluation.safeParse({ reviewId, rating, comments });
  if (!resultat.success) throw new Error(premierMessage(resultat.error));

  // Only authentified user update a review
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Connectez vous pour reagir!");
  }

  if (rating < 0 || rating > 10) {
    throw new Error("rating not in between 0 and 10!");
  }

  const results = await prisma.$transaction(async (tx) => {
    const existingReview = await tx.review.findUnique({
      where: {
        reviewId,
      },
    });

    // cas 1: review existe
    if (existingReview) {
      // check if user owns review
      if (existingReview.userId !== user.userId) {
        throw new Error("You do not have ownership of this review");
      }

      // updates the review
      await tx.review.update({
        where: {
          reviewId,
        },
        data: {
          rating: resultat.data.rating,
          comments: resultat.data.comments,
        },
      });

      return { action: "Updated Reviews" };
    }

    // cas 2: review n'existe pas
    if (!existingReview) {
      throw new Error("Non-existent review cannot be updated!");
    }
  });

  revalidatePath("/");
  revalidatePath("/reviews");

  return results;
}

export async function deleteReview(reviewId: string) {
  const resultat = schemaUuid.safeParse(reviewId);
  if (!resultat.success) throw new Error(premierMessage(resultat.error));

  // Only authentified user can delete a review
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Connectez vous pour delete une review!");
  }

  const results = await prisma.$transaction(async (tx) => {
    const existingReview = await tx.review.findUnique({
      where: {
        reviewId,
      },
    });

    // cas 1: review existe
    if (existingReview) {
      // check if user owns review or if admnin user is the one makinf the request
      if (existingReview.userId === user.userId || user.role === Role.ADMIN) {
        // deletes the review
        await tx.review.delete({
          where: {
            reviewId,
          },
        });

        return { action: "Supprimer Review" };
      } else {
        throw new Error("You dont have permssions to delete this review");
      }
    }

    // cas 2: review n'existe pas
    if (!existingReview) {
      throw new Error("Non-existent review cannot be deleted!");
    }
  });

  revalidatePath("/");
  revalidatePath("/reviews");

  return results;
}

// returns a paginated list of all users review
// any user can see reviews; therefore no auth needed
export async function getReviews(
  pageDemandee: number = 1,
  limiteDemandee: number = 5,
) {
  const { page, limit } = schemaPagination.parse({
    page: pageDemandee,
    limit: limiteDemandee,
  });
  const skip = (page - 1) * limit;

  const [reviews, total] = await Promise.all([
    prisma.review.findMany({
      select: {
        userId: true,
        mediaId: true,
        rating: true,
        comments: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
      skip,
      take: limit,
    }),
    prisma.review.count(),
  ]);

  revalidatePath("/");
  revalidatePath("/reviews");

  return {
    reviews,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
  };
}

export async function getReviewById(reviewId: string) {
  const resultat = schemaUuid.safeParse(reviewId);
  if (!resultat.success) throw new Error(premierMessage(resultat.error));

  const review = await prisma.review.findUnique({
    where: {
      reviewId,
    },
  });

  if (!review) {
    throw new Error("Review does not exist");
  }

  revalidatePath("/");
  revalidatePath("/reviews");

  return review;
}

export async function getReviewsByUserId(userId: string) {
  if (!schemaUuid.safeParse(userId).success) return [];

  const reviews = await prisma.review.findMany({
    where: {
      userId: userId,
    },
  });

  return reviews;
}

// returns a paginated list of all users review for a specific given media
// any user can see reviews; therefore no auth needed
export async function getReviewsByMedia(
  pageDemandee: number = 1,
  limiteDemandee: number = 5,
  mediaId: string,
) {
  const { page, limit } = schemaPagination.parse({
    page: pageDemandee,
    limit: limiteDemandee,
  });
  const resultat = schemaUuid.safeParse(mediaId);
  if (!resultat.success) throw new Error(premierMessage(resultat.error));

  const media = getMediaById(mediaId);

  if (!media) {
    throw new Error("Media does not exist");
  }

  const skip = (page - 1) * limit;

  const [reviews, total] = await Promise.all([
    prisma.review.findMany({
      where: {
        mediaId,
      },
      orderBy: { createdAt: "asc" },
      skip,
      take: limit,
    }),
    prisma.review.count({
      where: {
        mediaId,
      },
    }),
  ]);

  return {
    reviews,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
  };
}
