import "server-only";
import {auth} from "@clerk/nextjs/server";
import {cookies} from "next/headers";
import prisma from "@/src/lib/prisma";

const CART_COOKIE_PREFIX = "kiroku-cart-";
const PRODUCT_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getCookieProductIds() {
    const store = await cookies();
    return store.getAll()
        .filter(({name, value}) => name.startsWith(CART_COOKIE_PREFIX) && value === "1")
        .map(({name}) => name.slice(CART_COOKIE_PREFIX.length).toLowerCase())
        .filter((id) => PRODUCT_ID_PATTERN.test(id));
}

async function setCookieProduct(productId: string, included: boolean) {
    const store = await cookies();

    // Store each item separately so updates to different products do not overwrite each other.
    store.set(CART_COOKIE_PREFIX + productId, included ? "1" : "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: included ? 60 * 60 * 24 * 30 : 0,
    });
}

// Resolves the signed-in user's database id without creating the user.
async function getCartUserId() {
    const {userId: clerkId} = await auth();
    if (!clerkId) {
        return null;
    }
    const user = await prisma.user.findUnique({where: {clerkId}, select: {userId: true}});
    return user?.userId ?? null;
}

async function getOrCreateCartId(userId: string) {
    const cart = await prisma.cart.upsert({
        where: {userId},
        create: {userId},
        update: {},
        select: {cartId: true},
    });
    return cart.cartId;
}

/** Signed-in users read the database cart; anonymous visitors read the cookie. */
export async function getCartProductIds() {
    const cookieIds = await getCookieProductIds();
    const userId = await getCartUserId();
    if (!userId) {
        return cookieIds;
    }

    const items = await prisma.cartItem.findMany({
        where: {cart: {userId}},
        select: {productId: true},
    });
    // Cookie items not yet merged are shown too; they are saved on the next action.
    return [...new Set([...items.map(({productId}) => productId), ...cookieIds])];
}

/** Moves the anonymous cookie cart into the user's database cart. Server actions only. */
export async function mergeCookieCartIntoDb(userId: string) {
    const cookieIds = await getCookieProductIds();
    if (cookieIds.length === 0) {
        return;
    }

    const existing = await prisma.product.findMany({
        where: {productId: {in: cookieIds}},
        select: {productId: true},
    });
    if (existing.length > 0) {
        const cartId = await getOrCreateCartId(userId);
        await prisma.cartItem.createMany({
            data: existing.map(({productId}) => ({cartId, productId})),
            skipDuplicates: true,
        });
    }
    await Promise.all(cookieIds.map((id) => setCookieProduct(id, false)));
}

export async function setCartProduct(productId: string, included: boolean) {
    if (!PRODUCT_ID_PATTERN.test(productId)) {
        throw new Error("L’identifiant du produit est invalide.");
    }
    productId = productId.toLowerCase();

    const userId = await getCartUserId();
    if (!userId) {
        await setCookieProduct(productId, included);
        return;
    }

    await mergeCookieCartIntoDb(userId);
    if (included) {
        const cartId = await getOrCreateCartId(userId);
        await prisma.cartItem.createMany({
            data: [{cartId, productId}],
            skipDuplicates: true,
        });
    } else {
        await prisma.cartItem.deleteMany({where: {productId, cart: {userId}}});
    }
}

/** Server-side cart contents for checkout; merges any cookie cart first. */
export async function getCartProductIdsForCheckout(userId: string) {
    await mergeCookieCartIntoDb(userId);
    const items = await prisma.cartItem.findMany({
        where: {cart: {userId}},
        select: {productId: true},
    });
    return items.map(({productId}) => productId);
}

export async function clearCart(userId: string) {
    await prisma.cartItem.deleteMany({where: {cart: {userId}}});
}
