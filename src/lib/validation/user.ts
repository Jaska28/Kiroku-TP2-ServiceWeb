import {z} from "zod";
import "./commun";
import {Role} from "@/generated/prisma/enums";

export const schemaChangerRole = z.object({role: z.enum(Role, "Rôle invalide.")});
