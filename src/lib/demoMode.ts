import "server-only";
import {env} from "./env";

export function canSwitchDemoRole(clerkId: string) {
    return process.env.NODE_ENV === "development"
        && env.DEMO_MODE === "true"
        && clerkId === env.ADMIN_USR_ID;
}