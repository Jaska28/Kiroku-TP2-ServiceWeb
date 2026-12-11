"use server";

import prisma from "../lib/prisma";
import { Role } from "@/generated/prisma/enums";
import { getCurrentUser } from "./user.actions";
import { getMediaListById } from "./mediaList.actions";
import { revalidatePath } from "next/cache";
import {
  getMediaFromAnilist,
  mediaAnilistToPrisma,
} from "@/src/lib/anilist";
import { premierMessage } from "@/src/lib/validation/commun";
import {
  schemaAjouterMedia,
  schemaElementListe,
} from "@/src/lib/validation/mediaList";

export type AddMediaToListState = {
  success: boolean;
  message: string;
};

export type DeleteListItemState = {
  success: boolean;
  message: string;
}

export async function addMediaToListFromForm(
  _previousState: AddMediaToListState,
  formData: FormData,
): Promise<AddMediaToListState> {
  const resultat = schemaAjouterMedia.safeParse(Object.fromEntries(formData));

  if (!resultat.success) {
    return {
      success: false,
      message: premierMessage(resultat.error),
    };
  }

  const { mediaListId, anilistId, mediaType } = resultat.data;

  const user = await getCurrentUser();

  if (!user) {
    return {
      success: false,
      message: "Connecte-toi pour ajouter un média à une liste.",
    };
  }

  const anilistMedia = await getMediaFromAnilist(anilistId, "id", mediaType);

  if (!anilistMedia) {
    return {
      success: false,
      message: "Impossible de récupérer ce média depuis AniList.",
    };
  }

  const mediaData = mediaAnilistToPrisma(anilistMedia);

  try {
    const wasCreated = await prisma.$transaction(async (tx) => {
      const mediaList = await tx.mediaList.findFirst({
        where: {
          mediaListId,
          userId: user.userId,
        },
        select: { mediaListId: true },
      });

      if (!mediaList) {
        throw new Error("MEDIA_LIST_NOT_FOUND");
      }

      const media = await tx.media.upsert({
        where: { anilistId },
        update: mediaData,
        create: mediaData,
      });

      const existingItem = await tx.mediaListItem.findUnique({
        where: {
          mediaListId_mediaId: {
            mediaListId,
            mediaId: media.mediaId,
          },
        },
        select: { mediaListItemId: true },
      });

      if (existingItem) {
        return false;
      }

      await tx.mediaListItem.create({
        data: {
          mediaListId,
          mediaId: media.mediaId,
        },
      });

      return true;
    });

    if (!wasCreated) {
      return {
        success: false,
        message: "Ce média est déjà dans cette liste.",
      };
    }

    revalidatePath("/my-lists");

    return {
      success: true,
      message: "Le média a été ajouté à la liste.",
    };
  } catch {
    return {
      success: false,
      message: "Impossible d’ajouter le média à cette liste.",
    };
  }
}

export async function deleteMediaListItemFromForm(
  _previousState: DeleteListItemState,
  formData: FormData,
): Promise<DeleteListItemState> {
  const resultat = schemaElementListe.safeParse(Object.fromEntries(formData));

  if (!resultat.success) {
    return {
      success: false,
      message: premierMessage(resultat.error),
    };
  }

  const { mediaListId, mediaId } = resultat.data;

  const user = await getCurrentUser();

  if (!user) {
    return {
      success: false,
      message: "Connecte-toi pour retirer un média.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const mediaList = await tx.mediaList.findFirst({
        where: {
          mediaListId: mediaListId,
          userId: user.userId,
        },
        select: {mediaListId: true},
      });

      if (!mediaList) {
        throw new Error("La liste est introuvable.");
      }

      await tx.mediaListItem.delete({
        where: {
          mediaListId_mediaId: {
            mediaListId,
            mediaId,
          },
        },
      });
    });
  } catch (error) {
    console.error("Impossible de retirer le média:", error);
    return {
      success: false,
      message: "Impossible de retirer ce média de la liste.",
    };
  }

  revalidatePath("/my-lists");
  revalidatePath(`/lists/${mediaListId}`);

  return {
    success: true,
    message: "Le média a été retiré de la liste.",
  };
}

export async function createMediaListItem(
  mediaListId: string,
  mediaId: string,
) {
  const resultat = schemaElementListe.safeParse({ mediaListId, mediaId });
  if (!resultat.success) throw new Error(premierMessage(resultat.error));

  // Only authentified user can create new medialistitems
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Connectez vous pour ajouter un media a votre liste");
  }

  const results = await prisma.$transaction(async (tx) => {
    const existingMediaListItem = await tx.mediaListItem.findUnique({
      where: {
        mediaListId_mediaId: {
          mediaListId,
          mediaId,
        },
      },
    });
    // checks if user has ownership of the list
    const mediaList = await getMediaListById(mediaListId);

    if (!mediaList) {
      throw new Error("List doesnt exist");
    }

    if (mediaList.userId !== user.userId && user.role !== Role.ADMIN) {
      throw new Error("You cant add media to a list you dont own");
    }

    if (existingMediaListItem) {
      // cas 1 : mli existe deja
      throw new Error("This media is already in this list");
    }

    // cas 2 : mli n'existe pas
    if (!existingMediaListItem) {
      await tx.mediaListItem.create({
        data: {
          mediaListId,
          mediaId,
        },
      });

      return { action: "Created MediaListItem" };
    }
  });

  revalidatePath("/");
  revalidatePath("/medialistitem");

  return results;
}

export async function deleteMediaListItem(
  mediaListId: string,
  mediaId: string,
) {
  const resultat = schemaElementListe.safeParse({ mediaListId, mediaId });
  if (!resultat.success) throw new Error(premierMessage(resultat.error));

  // Only authentified user can delete medialistitems
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Connectez vous pour enlever un media de votre liste");
  }

  const results = await prisma.$transaction(async (tx) => {
    const existingMediaListItem = await tx.mediaListItem.findUnique({
      where: {
        mediaListId_mediaId: {
          mediaListId,
          mediaId,
        },
      },
    });
    // checks if user has ownership of the list
    const mediaList = await getMediaListById(mediaListId);

    if (!mediaList) {
      throw new Error("List doesnt exist");
    }

    if (mediaList.userId !== user.userId && user.role !== Role.ADMIN) {
      throw new Error("You cant remove media to a list you dont own");
    }

    if (existingMediaListItem) {
      // cas 1 : mli existe
      await tx.mediaListItem.delete({
        where: {
          mediaListId_mediaId: {
            mediaListId,
            mediaId,
          },
        },
      });

      return { action: "Deleted MediaListItem" };
    }

    // cas 2 : mli n'existe pas
    if (!existingMediaListItem) {
      throw new Error("Cant delete non-existing medialistitems");
    }
  });
  revalidatePath("/");
  revalidatePath("/medialistitem");

  return results;
}
