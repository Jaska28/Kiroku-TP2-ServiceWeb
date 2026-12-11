"use server";

import {Role} from "@/generated/prisma/enums";
import prisma from "../lib/prisma";
import {getCurrentUser, syncUser} from "./user.actions";
import {revalidatePath} from "next/cache";
import {getMediaById} from "./media.actions";
import {
    createMediaListItem,
    deleteMediaListItem,
} from "./mediaListItem.actions";
import {MediaList} from "@/generated/prisma/client";
import {z} from "zod";
import {premierMessage, schemaPagination, schemaUuid} from "@/src/lib/validation/commun";
import {
    schemaCreerListe,
    schemaDonneesListe,
    schemaElementListe,
    schemaListe,
    schemaMajListe,
    schemaModifierListe,
    schemaParamsListe,
} from "@/src/lib/validation/mediaList";

export type CreateMediaListFormState = {
  success: boolean;
  message: string;
  errors?: {
    name?: string[];
    description?: string[];
    isPublic?: string[];
    mediaListId?: string[];
  };
};

export type DeleteMediaListState = {
  success: boolean;
  message: string;
};

export async function createMediaListFromForm(
    _previousState: CreateMediaListFormState,
    formData: FormData,
): Promise<CreateMediaListFormState> {
    const resultat = schemaCreerListe.safeParse(Object.fromEntries(formData));

    if (!resultat.success) {
        return {
            success: false,
            message: "Corrige les champs indiqués.",
            errors: z.flattenError(resultat.error).fieldErrors,
        };
    }

    const {name, description, isPublic} = resultat.data;

    try {
        const user = await syncUser();

        await prisma.mediaList.create({
            data: {
                userId: user.userId,
                name,
                desc: description || null,
                isPublic,
            },
        });

        revalidatePath("/my-lists");

        return {
            success: true,
            message: "La liste a été créée avec succès.",
        };
    } catch (error) {
        console.error("Impossible de créer la liste:", error);
        return {
            success: false,
            message: "Impossible de créer la liste. Vérifie que tu es connecté et que ce nom n’existe pas déjà.",
        };
    }
}

export async function updateMediaListFromForm(
    _previousState: CreateMediaListFormState,
    formData: FormData,
): Promise<CreateMediaListFormState> {
    const resultat = schemaModifierListe.safeParse(Object.fromEntries(formData));

    if (!resultat.success) {
        const errors = z.flattenError(resultat.error).fieldErrors;
        return {
            success: false,
            // mediaListId est un champ caché : son erreur va dans le message général.
            message: errors.mediaListId?.[0] ?? "Corrige les champs indiqués.",
            errors,
        };
    }

    const {mediaListId, name, description, isPublic} = resultat.data;

    try {
        await updateMediaList(mediaListId, name, description, isPublic);
        return {success: true, message: "La liste a été modifiée avec succès."};
    } catch (error) {
        console.error("Impossible de modifier la liste:", error);
        return {
            success: false,
            message: "Impossible de modifier la liste. Vérifie que tu en es propriétaire et que ce nom n’existe pas déjà.",
        };
    }
}

export async function getMediaListChoices() {
    const user = await getCurrentUser();

    if (!user) return [];

    return prisma.mediaList.findMany({
        where: {
            userId: user.userId,
        },
        select: {
            mediaListId: true,
            name: true,
        },
        orderBy: {
            name: "asc",
        },
    });
}

export async function createMediaList(
    name: string,
    desc: string | null,
    isPublic: boolean | true,
) {
    const resultat = schemaDonneesListe.safeParse({name, desc, isPublic});
    if (!resultat.success) throw new Error(premierMessage(resultat.error));
    const donnees = resultat.data;

    // only a user can create a list
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Connectez vous pour creer une liste");
    }

    const results = await prisma.$transaction(async (tx) => {
        const existingList = await tx.mediaList.findUnique({
            where: {
                userId_name: {
                    userId: user.userId,
                    name: donnees.name,
                },
            },
        });

        // cas 1 : review existe deja
        if (existingList) {
            throw new Error("This list already exists");
        }

        // cas 2 : review n'existe pas
        if (!existingList) {
            await tx.mediaList.create({
                data: {
                    userId: user.userId,
                    ...donnees,
                },
            });

            return {action: "Ajout Liste"};
        }
    });

    revalidatePath("/");
    revalidatePath("/medialist");

    return results;
}

export async function updateMediaList(
    mediaListId: string,
    name: string | null,
    desc: string | null,
    isPublic: boolean | null,
) {
    const resultat = schemaMajListe.safeParse({mediaListId, name, desc, isPublic});
    if (!resultat.success) throw new Error(premierMessage(resultat.error));

    // only a user can create a list
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Connectez vous pour update une liste");
    }

    // if nothing was provided just do nothing
    if ([name, desc, isPublic].every((val) => val === null)) {
        return null;
    }
    const results = await prisma.$transaction(async (tx) => {
        const existingList = await tx.mediaList.findUnique({
            where: {
                mediaListId,
            },
        });

        // cas 1 : list exists
        if (existingList) {
            // check if user owns list
            if (existingList.userId !== user.userId) {
                throw new Error("You do not have ownership of this list");
            }

            // if a null value is provided uses the current value instead of setting it to null blindly
            const nameVal = name === null ? existingList.name : name.trim();
            if (!nameVal) throw new Error("Le nom de la liste est obligatoire.");
            const descriptionVal = desc === null ? existingList.desc : desc.trim() || null;
            const isPublicVal = isPublic === null ? existingList.isPublic : isPublic;

            // updates the list
            await tx.mediaList.update({
                where: {
                    mediaListId,
                },
                data: {
                    name: nameVal,
                    desc: descriptionVal,
                    isPublic: isPublicVal,
                },
            });

            return {action: "Updated List"};
        }

        // cas 2 : list doesnt exist
        if (!existingList) {
            throw new Error("Non-existent list");
        }
    });

    revalidatePath("/");
    revalidatePath("/my-lists");
    revalidatePath("/catalog");
    revalidatePath(`/lists/${mediaListId}`);

    return results;
}

export async function deleteMediaList(mediaListId: string) {
    const resultat = schemaListe.safeParse({mediaListId});
    if (!resultat.success) throw new Error(premierMessage(resultat.error));

    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Connectez vous pour delete une liste");
    }

    const results = await prisma.$transaction(async (tx) => {
        const existingList = await tx.mediaList.findUnique({
            where: {
                mediaListId,
            },
        });

        // cas 1: liste exists
        if (existingList) {
            // check if user owns list or is admin
            if (existingList.userId === user.userId || user.role === Role.ADMIN) {
                // deletes the list
                await tx.mediaList.delete({
                    where: {
                        mediaListId,
                    },
                });

                return {action: "Supprimer List"};
            } else {
                throw new Error("You dont have permssions to delete this list");
            }
        }

        // cas 2: list doesnt exist
        if (!existingList) {
            throw new Error("Non-existent list");
        }
    });

    revalidatePath("/");
    revalidatePath("/mediaList");

    return results;
}

export async function deleteMediaListFromForm(
    _previousState: DeleteMediaListState,
    formData: FormData,
): Promise<DeleteMediaListState> {
    const resultat = schemaListe.safeParse(Object.fromEntries(formData));

    if (!resultat.success) {
        return {success: false, message: premierMessage(resultat.error)};
    }

    const {mediaListId} = resultat.data;

    const user = await getCurrentUser();

    if (!user) {
        return {
            success: false,
            message: "Connecte-toi pour supprimer une liste.",
        };
    }

    try {
        // The database cascades deletion to the list items.
        // Keep the permission check in the deletion query itself.
        const deleted = await prisma.mediaList.deleteMany({
            where: {
                mediaListId,
                ...(user.role === Role.ADMIN ? {} : {userId: user.userId}),
            },
        });
        if (deleted.count === 0) {
            return {success: false, message: "Liste introuvable ou suppression non autorisée."};
        }
    } catch (error) {
        console.error("Impossible de supprimer la liste:", error);
        return {success: false, message: "Impossible de supprimer la liste."};
    }

    revalidatePath("/my-lists");
    revalidatePath("/catalog");

    return {success: true, message: "La liste a été supprimée."};
}

export async function getMediaListById(mediaListId: string) {
    if (!schemaUuid.safeParse(mediaListId).success) return null;

    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Connectez vous pour delete une liste");
    }

    const mediaList = await prisma.mediaList.findUnique({
        where: {
            mediaListId,
        },
    });

    if (!mediaList) {
        return null;
    }

    // if user owns the list, is admin or the list is public, user can see the list
    if (
        mediaList?.userId === user.userId ||
        user.role === Role.ADMIN ||
        mediaList.isPublic
    ) {
        return mediaList as MediaList;
    }

    return null;
}

// returns a paginated list of all users mediaList
// any user can see mediaLists; therefore, no auth needed,
// however, only public lists are returned
export async function getAllMediaList(pageDemandee: number = 1, limiteDemandee: number = 5) {
    const {page, limit} = schemaPagination.parse({page: pageDemandee, limit: limiteDemandee});
    const skip = (page - 1) * limit;

    const [mediaLists, total] = await Promise.all([
        prisma.mediaList.findMany({
            where: {
                isPublic: true,
            },
            select: {
                mediaListId: true,
                userId: true,
                name: true,
                desc: true,
                isPublic: true,
            },
            orderBy: {createdAt: "asc"},
            skip,
            take: limit,
        }),
        prisma.mediaList.count({
            where: {
                isPublic: true,
            },
        }),
    ]);

    return {
        mediaLists,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
    };
}

// return all of a users lists
// only the public ones unless the user making the request is the owner
export async function getAllUserMediaList(
    pageDemandee: number = 1,
    limiteDemandee: number = 5,
    userId: string,
) {
    const {page, limit} = schemaPagination.parse({page: pageDemandee, limit: limiteDemandee});
    if (!schemaUuid.safeParse(userId).success) {
        return {userMediaLists: [], totalPages: 0, currentPage: page};
    }

    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Connectez vous pour delete une liste");
    }
    // if user making the request is the owner set to true, else false
    const owner = true ? user.userId === userId : false;
    // if user doesnt own a list only show the public lists
    const where = owner ? {userId} : {userId, isPublic: true};

    const skip = (page - 1) * limit;

    const [userMediaLists, total] = await Promise.all([
        prisma.mediaList.findMany({
            where,
            orderBy: {createdAt: "asc"},
            skip,
            take: limit,
        }),
        prisma.mediaList.count({
            where,
        }),
    ]);

    return {
        userMediaLists,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
    };
}

export async function addMediaToMediaList(
    mediaId: string,
    mediaListId: string,
) {
    const resultat = schemaElementListe.safeParse({mediaListId, mediaId});
    if (!resultat.success) throw new Error(premierMessage(resultat.error));

    // only a user can add media to a list
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Connectez vous pour ajouter a votre liste");
    }

    const results = await prisma.$transaction(async (tx) => {
        const existingList = await tx.mediaList.findUnique({
            where: {
                mediaListId,
            },
        });

        // cas 1 : liste existe
        if (existingList) {
            // check if the user owns the list
            if (existingList.userId !== user.userId) {
                throw new Error("You dont own this list");
            }

            // checks if the media exists
            const media = await getMediaById(mediaId);

            if (!media) {
                throw new Error("Media doesnt exist");
            }

            // adds the media to the list through the junction table
            await createMediaListItem(mediaListId, mediaId);

            return {action: "Added Media to List"};
        }

        // cas 2 : liste n'existe pas
        if (!existingList) {
            throw new Error("List doesnt exist");
        }
    });

    revalidatePath("/");
    revalidatePath("/medialist");

    return results;
}

export async function removeMediaFromMediaList(
    mediaId: string,
    mediaListId: string,
) {
    const resultat = schemaElementListe.safeParse({mediaListId, mediaId});
    if (!resultat.success) throw new Error(premierMessage(resultat.error));

    // only a user can create a list
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Connectez vous pour ajouter a votre liste");
    }

    const results = await prisma.$transaction(async (tx) => {
        const existingList = await tx.mediaList.findUnique({
            where: {
                mediaListId,
            },
        });

        // cas 1 : liste existe
        if (existingList) {
            // check if the user owns the list
            if (existingList.userId !== user.userId) {
                throw new Error("You dont own this list");
            }

            // checks if the media exists
            const media = await getMediaById(mediaId);

            if (!media) {
                throw new Error("Media doesnt exist");
            }

            // remove the media from the list through the junction table
            await deleteMediaListItem(mediaListId, mediaId);

            return {action: "Deleted Media from List"};
        }

        // cas 2 : liste n'existe pas
        if (!existingList) {
            throw new Error("List doesnt exist");
        }
    });

    revalidatePath("/");
    revalidatePath("/medialist");

    return results;
}

export async function getCurrentUserMediaLists() {
    const user = await getCurrentUser();

    if (!user) {
        const publicLists = await prisma.mediaList.findMany({
            where: {
                isPublic: true,
            },
            include: {
                mediaListItems: {
                    include: {
                        media: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        return publicLists.map((list) => ({...list, canEdit: false, canDelete: false}));
    }

    const userLists = await prisma.mediaList.findMany({
        where: user.role === Role.ADMIN ? {} : {userId: user.userId},
        include: {
            mediaListItems: {
                include: {
                    media: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    return userLists.map((list) => ({
        ...list,
        canEdit: list.userId === user.userId,
        canDelete: list.userId === user.userId || user.role === Role.ADMIN,
    }));
}

export async function getMediaListDetails(mediaListId: string) {
    if (!schemaParamsListe.safeParse({id: mediaListId}).success) return null;

    const user = await getCurrentUser();

    const mediaList = await prisma.mediaList.findUnique({
        where: {
            mediaListId: mediaListId,
        },
        include: {
            mediaListItems: {
                include: {
                    media: true,
                },
                orderBy: {
                    createdAt: "desc",
                },
            },
        },
    });

    if (!mediaList) return null;

    const canEdit = Boolean(
        user && (mediaList.userId === user.userId || user.role === Role.ADMIN),
    );

    if (!mediaList.isPublic && !canEdit) return null;

    return {
        ...mediaList,
        canEdit,
    };
}
